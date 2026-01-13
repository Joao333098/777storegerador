const TelegramBot = require('node-telegram-bot-api');
const { telegram_token, payment_token, number_cost, payment_amount } = require('./config.json');
const Enmap = require('enmap');
const { getNumber, getSms } = require('./sms_api.js');

const db = new Enmap({ name: 'user_balances' });
const bot = new TelegramBot(telegram_token, { polling: true });

bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendMessage(chatId, 'Olá! Bem-vindo ao bot de Vendas de SMS. Use /pay para adicionar créditos, /balance para ver seu saldo, e /buy para comprar um número.');
});

bot.onText(/\/balance/, (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  db.ensure(userId, 0);
  const userBalance = db.get(userId);
  bot.sendMessage(chatId, `Seu saldo é: R$${userBalance}`);
});

bot.onText(/\/buy/, async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id;
  db.ensure(userId, 0);
  const userBalance = db.get(userId);

  if (userBalance < number_cost) {
    bot.sendMessage(chatId, `Saldo insuficiente. Você precisa de R$${number_cost} para comprar um número.`);
    return;
  }

  const numberData = await getNumber();
  if (numberData && numberData.number) {
    db.math(userId, '-', number_cost);
    bot.sendMessage(chatId, `Número comprado com sucesso: ${numberData.number}\nAguarde o recebimento do SMS.`);
    waitForSms(chatId, numberData.number, userId);
  } else {
    bot.sendMessage(chatId, 'Não foi possível comprar um número. Tente novamente mais tarde.');
  }
});

bot.onText(/\/pay/, (msg) => {
  const chatId = msg.chat.id;
  bot.sendInvoice(
    chatId,
    'Crédito para SMS',
    'Adicione créditos para comprar números de SMS.',
    'payload',
    payment_token,
    'start_parameter',
    'BRL',
    [{ label: `Crédito R$${payment_amount / 100}`, amount: payment_amount }],
  );
});

bot.on('pre_checkout_query', (query) => {
  bot.answerPreCheckoutQuery(query.id, true);
});

bot.on('successful_payment', (msg) => {
  const userId = msg.from.id;
  const amount = msg.successful_payment.total_amount / 100;
  db.ensure(userId, 0);
  db.math(userId, '+', amount);
  bot.sendMessage(msg.chat.id, `Pagamento recebido! Seu novo saldo é R$${db.get(userId)}.`);
});

bot.on('message', (msg) => {
  const chatId = msg.chat.id;
  if (msg.text.toString().toLowerCase().startsWith('/')) return;
  bot.sendMessage(chatId, 'Comando não reconhecido. Use /start para ver a lista de comandos.');
});

async function waitForSms(chatId, number, userId) {
  const maxAttempts = 12; // 12 attempts * 15 seconds = 3 minutes
  let attempts = 0;

  const interval = setInterval(async () => {
    attempts++;
    if (attempts > maxAttempts) {
      clearInterval(interval);
      db.math(userId, '+', number_cost);
      bot.sendMessage(chatId, `Tempo de espera esgotado para o número ${number}. Seu saldo foi estornado.`);
      return;
    }

    const smsData = await getSms(number);
    if (smsData && smsData.sms) {
      clearInterval(interval);
      bot.sendMessage(chatId, `SMS recebido para ${number}:\n\n${smsData.sms}`);
    }
  }, 15000); // Poll every 15 seconds
}
