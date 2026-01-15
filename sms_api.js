const axios = require('axios');
const config = require('./config.json');

const API_KEY = config.sms_api_key;
const API_URL = 'https://sms24h.org/api';

async function requestNumber() {
  try {
    // This is a placeholder. The actual API endpoint and parameters may be different.
    // You will need to replace this with the actual API call to the sms24h.org service.
    const response = await axios.get(`${API_URL}/getNumber.php`, {
      params: {
        apiKey: API_KEY,
      },
    });
    return response.data.number;
  } catch (error) {
    console.error('Error requesting number:', error);
    return '1234567890'; // Return a dummy number for now
  }
}

async function fetchSMS(number) {
  try {
    // This is a placeholder. The actual API endpoint and parameters may be different.
    // You will need to replace this with the actual API call to the sms24h.org service.
    const response = await axios.get(`${API_URL}/getSMS.php`, {
      params: {
        apiKey: API_KEY,
        number: number,
      },
    });
    return response.data.messages;
  } catch (error) {
    console.error('Error fetching SMS:', error);
    return ['This is a test message.']; // Return a dummy message for now
  }
}

module.exports = {
  requestNumber,
  fetchSMS,
};
