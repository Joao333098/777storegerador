const axios = require('axios');
const fs = require('fs');

const API_BASE_URL = 'https://api.sms24h.org';

function getConfig() {
    return JSON.parse(fs.readFileSync('./config.json', 'utf8'));
}

async function getNumber(apiKey) {
    const { country, service } = getConfig();
    try {
        const response = await axios.get(`${API_BASE_URL}/getNumber`, {
            params: {
                token: apiKey,
                country: country,
                service: service,
            }
        });
        // Assuming the API returns the number and an ID for the number
        return { number: response.data.number, numberId: response.data.id };
    } catch (error) {
        console.error('Error getting number:', error.response ? error.response.data : error.message);
        return null;
    }
}

async function getSms(apiKey, numberId) {
     try {
        const response = await axios.get(`${API_BASE_URL}/getSms`, {
            params: {
                token: apiKey,
                id: numberId,
            }
        });
         // Assuming the API returns a list of messages
        return response.data.messages;
    } catch (error) {
        console.error('Error getting sms:', error.response ? error.response.data : error.message);
        return null;
    }
}

module.exports = {
    getNumber,
    getSms
};
