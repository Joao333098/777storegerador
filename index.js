const TelegramBot = require('node-telegram-bot-api');
const config = require('./config.json');
const Enmap = require('enmap');
const sms = require('./sms_api.js');
const express = require('express');
const bodyParser = require('body-parser');
const mercadopago = require('mercadopago');

const bot = new TelegramBot(config.telegram_token, { polling: true });
const db = new Enmap({ name: 'db' });

mercadopago.configure({
    access_token: config.mercadopago_access_token,
});

const app = express();
app.use(bodyParser.json());

app.post('/webhook', (req, res) => {
    const payment = req.body;
    if (payment.type === 'payment' && payment.action === 'payment.created') {
        mercadopago.payment.get(payment.data.id).then((paymentDetails) => {
            if (paymentDetails.body.status === 'approved') {
                const userId = paymentDetails.body.external_reference;
                db.ensure(userId, { balance: 0 });
                db.math(userId, '+', paymentDetails.body.transaction_amount, 'balance');
                bot.sendMessage(userId, `Your payment of R$${paymentDetails.body.transaction_amount.toFixed(2)} has been approved!`);
            }
        });
    }
    res.sendStatus(200);
});

app.listen(config.port, () => {
    console.log(`Webhook server is listening on port ${config.port}`);
});

bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id;
    bot.sendMessage(chatId, 'Welcome to the SMS Bot!');
});

bot.onText(/\/balance/, (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;

  db.ensure(userId, { balance: 0 });

  const balance = db.get(userId, 'balance');
  bot.sendMessage(chatId, `Your balance is: R$${balance.toFixed(2)}`);
});

bot.onText(/\/pay/, (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;

    const preference = {
        items: [
            {
                title: 'Balance',
                unit_price: config.payment_amount,
                quantity: 1,
            },
        ],
        external_reference: userId.toString(),
        notification_url: 'YOUR_WEBHOOK_URL/webhook',
    };

    mercadopago.preferences.create(preference).then((response) => {
        bot.sendMessage(chatId, `Click here to add R$${config.payment_amount.toFixed(2)} to your balance: ${response.body.init_point}`);
    }).catch((error) => {
        console.error('Error creating payment preference:', error);
        bot.sendMessage(chatId, 'An error occurred while creating the payment link. Please try again later.');
    });
});

bot.onText(/\/buy_number/, async (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id;

    db.ensure(userId, { balance: 0 });
    const balance = db.get(userId, 'balance');

    if (balance >= config.number_cost) {
        db.decr(userId, 'balance', config.number_cost);
        bot.sendMessage(chatId, 'Purchasing a new number for you...');
        const number = await sms.requestNumber();
        bot.sendMessage(chatId, `Your new number is: ${number}`);
        db.push('purchased_numbers', { userId, number, chatId });
    } else {
        bot.sendMessage(chatId, 'You do not have enough balance to purchase a number.');
    }
});

setInterval(async () => {
  const numbers = db.get('purchased_numbers') || [];
  for (const { userId, number, chatId } of numbers) {
    const messages = await sms.fetchSMS(number);
    if (messages && messages.length > 0) {
      bot.sendMessage(chatId, `You have a new message for ${number}:`);
      messages.forEach((message) => {
        bot.sendMessage(chatId, message);
      });
    }
  }
}, 30000); // Check for new messages every 30 seconds

console.log('Bot is running...');
