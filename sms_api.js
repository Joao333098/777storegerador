const axios = require('axios');
const config = require('./config.json');

const API_KEY = config.sms_api_key;
const BASE_URL = 'https://sms24h.org/api';

async function getNumber() {
  try {
    const response = await axios.get(`${BASE_URL}/getNumber?apiKey=${API_KEY}`);
    return response.data;
  } catch (error) {
    console.error('Erro ao obter número:', error);
    return null;
  }
}

async function getSms(number) {
  try {
    const response = await axios.get(`${BASE_URL}/getSms?apiKey=${API_KEY}&number=${number}`);
    return response.data;
  } catch (error) {
    console.error('Erro ao obter SMS:', error);
    return null;
  }
}

module.exports = {
  getNumber,
  getSms,
};
