const axios = require('axios');
const fs = require('fs');

const API_BASE_URL = 'https://api.sms24h.org/stubs/handler_api';

function getConfig() {
    return JSON.parse(fs.readFileSync('./config.json', 'utf8'));
}

async function getNumber(apiKey) {
    const { country, service } = getConfig();
    try {
        const response = await axios.get(API_BASE_URL, {
            params: {
                api_key: apiKey,
                action: 'getNumber',
                country: country,
                service: service,
            }
        });

        // Response format: ACCESS_NUMBER:$id:$number
        if (typeof response.data === 'string' && response.data.startsWith('ACCESS_NUMBER')) {
            const parts = response.data.split(':');
            return { numberId: parts[1], number: parts[2] };
        } else {
            console.error('Unexpected response from getNumber:', response.data);
            return null;
        }
    } catch (error) {
        console.error('Error getting number:', error.response ? error.response.data : error.message);
        return null;
    }
}

async function getStatus(apiKey, numberId) {
     try {
        const response = await axios.get(API_BASE_URL, {
            params: {
                api_key: apiKey,
                action: 'getStatus',
                id: numberId,
            }
        });

        // Response format: STATUS_WAIT_CODE or STATUS_OK:$code
        if (typeof response.data === 'string') {
            if (response.data.startsWith('STATUS_OK')) {
                const parts = response.data.split(':');
                return { status: 'OK', code: parts[1] };
            } else if (response.data === 'STATUS_WAIT_CODE') {
                return { status: 'WAIT' };
            } else {
                return { status: response.data };
            }
        }
        return null;
    } catch (error) {
        console.error('Error getting status:', error.response ? error.response.data : error.message);
        return null;
    }
}

module.exports = {
    getNumber,
    getStatus
};
