const TelegramBot = require('node-telegram-bot-api');
const express = require('express');
const bodyParser = require('body-parser');
const mercadopago = require('mercadopago');
const Enmap = require('enmap');
const crypto = require('crypto');
const config = require('./config.json');
const smsApi = require('./sms_api.js');

const bot = new TelegramBot(config.token, { polling: true });
const app = express();
const balances = new Enmap({ name: 'balances' });
const activeNumbers = new Map();

mercadopago.configure({
  access_token: config.mp_acess_token,
});

app.use(bodyParser.json());

function verifySignature(req, res, next) {
  const signature = req.headers['x-signature'];
  const requestId = req.headers['x-request-id'];
  const requestBody = JSON.stringify(req.body);

  if (!signature || !requestId) {
    return res.sendStatus(400);
  }

  const parts = signature.split(',').reduce((acc, part) => {
    const [key, value] = part.split('=');
    acc[key.trim()] = value.trim();
    return acc;
  }, {});

  if (!parts.ts || !parts.v1) {
    return res.sendStatus(400);
  }

  const secret = config.webhook_secret;
  const manifest = `id:${req.body.data.id};request-id:${requestId};ts:${parts.ts};body:${requestBody};`;
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(manifest);
  const calculatedHash = hmac.digest('hex');

  if (calculatedHash !== parts.v1) {
    return res.sendStatus(403);
  }

  next();
}

bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  const welcomeMessage = `
Bem-vindo ao bot de verificação de SMS!
Comandos disponíveis:
/puxar - Pede um novo número para receber SMS. Custo: R$${config.custo_numero.toFixed(2)}
/saldo - Verifica seu saldo atual.
/addsaldo - Adiciona saldo à sua conta. Valor: R$${config.valor_pagamento.toFixed(2)}
/cancelar - Cancela um pedido de número ativo.
  `;
  bot.sendMessage(chatId, welcomeMessage);
});

bot.onText(/\/addsaldo/, async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id.toString();

  const preference = {
    items: [
      {
        title: 'Recarga de Saldo',
        unit_price: config.valor_pagamento,
        quantity: 1,
      },
    ],
    payer: {
      email: 'payer@email.com',
    },
    back_urls: {
      success: '',
      failure: '',
      pending: '',
    },
    notification_url: `${config.webhook_url}/webhook?user_id=${userId}`,
  };

  try {
    const response = await mercadopago.preferences.create(preference);
    const paymentLink = response.body.init_point;
    bot.sendMessage(chatId, `Para adicionar saldo, pague através deste link: ${paymentLink}`);
  } catch (error) {
    console.error('Erro ao criar preferência de pagamento:', error);
    bot.sendMessage(chatId, 'Ocorreu um erro ao gerar o link de pagamento. Tente novamente mais tarde.');
  }
});

bot.onText(/\/saldo/, (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id.toString();

  const currentUserBalance = balances.get(userId) || 0;
  bot.sendMessage(chatId, `Seu saldo atual é de R$${currentUserBalance.toFixed(2)}`);
});

bot.onText(/\/puxar/, async (msg) => {
  const chatId = msg.chat.id;
  const userId = msg.from.id.toString();
  const userBalance = balances.get(userId) || 0;
  const numberCost = config.custo_numero;

  if (userBalance < numberCost) {
    bot.sendMessage(chatId, `Saldo insuficiente. Seu saldo é R$${userBalance.toFixed(2)}, o custo para puxar um número é R$${numberCost.toFixed(2)}.`);
    return;
  }

  if (activeNumbers.has(userId)) {
    bot.sendMessage(chatId, 'Você já tem um número ativo. Use /cancelar para obter um novo.');
    return;
  }

  bot.sendMessage(chatId, 'Puxando um novo número, aguarde...');

  const numberData = await smsApi.getNumber();

  if (!numberData || !numberData.number) {
    bot.sendMessage(chatId, 'Não foi possível obter um número no momento. Tente novamente mais tarde.');
    return;
  }

  const newNumber = numberData.number;
  balances.set(userId, userBalance - numberCost);

  bot.sendMessage(chatId, `Seu novo número é: ${newNumber}\n\nAguardando SMS... O número irá expirar em 5 minutos.`);

  const checkInterval = 15000;
  const timeout = 5 * 60 * 1000;
  let smsReceived = false;

  const intervalId = setInterval(async () => {
    if (smsReceived) return;
    const smsData = await smsApi.getSms(newNumber);
    if (smsData && smsData.sms && smsData.sms.length > 0) {
      smsReceived = true;
      const message = smsData.sms[0];
      const smsText = `De: ${message.sender}\nMensagem: ${message.text}`;
      bot.sendMessage(chatId, `Nova mensagem recebida no número ${newNumber}:\n\n${smsText}`);
      clearInterval(intervalId);
      activeNumbers.delete(userId);
    }
  }, checkInterval);

  activeNumbers.set(userId, { number: newNumber, chatId: chatId, intervalId: intervalId });

  setTimeout(() => {
    if (activeNumbers.has(userId) && !smsReceived) {
      clearInterval(activeNumbers.get(userId).intervalId);
      activeNumbers.delete(userId);
      bot.sendMessage(chatId, `O tempo para o número ${newNumber} expirou.`);
    }
  }, timeout);
});

bot.onText(/\/cancelar/, (msg) => {
    const chatId = msg.chat.id;
    const userId = msg.from.id.toString();

    if (activeNumbers.has(userId)) {
        const { number, intervalId } = activeNumbers.get(userId);
        clearInterval(intervalId);
        activeNumbers.delete(userId);
        bot.sendMessage(chatId, `Pedido para o número ${number} cancelado.`);
    } else {
        bot.sendMessage(chatId, 'Você não tem nenhum pedido de número ativo.');
    }
});

app.post('/webhook', verifySignature, (req, res) => {
  const { query } = req;
  const userId = query.user_id;
  const topic = req.body.topic || req.body.type;

  if (topic === 'payment') {
    const paymentId = req.body.data.id;
    mercadopago.payment.findById(paymentId).then((payment) => {
      if (payment.body.status === 'approved') {
        const currentUserBalance = balances.get(userId) || 0;
        balances.set(userId, currentUserBalance + config.valor_pagamento);
        bot.sendMessage(userId, `Pagamento aprovado! Seu novo saldo é de R$${balances.get(userId).toFixed(2)}`);
      }
    }).catch((error) => {
      console.error('Erro ao buscar pagamento:', error);
    });
  }

  res.sendStatus(200);
});

app.listen(config.port, () => {
  console.log(`Servidor rodando na porta ${config.port}`);
});

console.log('Bot iniciado...');
