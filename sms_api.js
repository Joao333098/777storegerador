const axios = require('axios');
const { api_key } = require('./config.json');

const api = axios.create({
  baseURL: 'https://sms24h.org/api',
  params: {
    token: api_key,
  },
});

async function getBalance() {
  try {
    const response = await api.get('getBalance');
    return response.data;
  } catch (error) {
    console.error('Error getting balance:', error.response ? error.response.data : error.message);
    return null;
  }
}

async function getNumber(country = 'br') {
  try {
    const response = await api.get('getNumber', { params: { country } });
    return response.data;
  } catch (error) {
    console.error('Error getting number:', error.response ? error.response.data : error.message);
    return null;
  }
}

async function getSms(number) {
  try {
    const response = await api.get('getSms', { params: { number } });
    return response.data;
  } catch (error) {
    console.error('Error getting SMS:', error.response ? error.response.data : error.message);
    return null;
  }
}

module.exports = {
  getBalance,
  getNumber,
  getSms,
};
