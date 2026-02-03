# SMS Bot

This is a Discord bot for SMS verification.

## Configuration

### 1. Environment Variables

Create a `.env` file by copying the `.env.example` file:

```bash
cp .env.example .env
```

Fill in the required values in the `.env` file:

*   `DISCORD_TOKEN`: Your Discord bot token.
*   `MERCADOPAGO_ACCESS_TOKEN`: Your Mercado Pago access token.
*   `SMS_API_KEY`: Your sms24h.org API key.
*   `WEBHOOK_URL`: The public-facing URL for your payment webhook. This is the URL that Mercado Pago will use to send payment notifications. For local testing, you can use a tool like ngrok to expose your local server to the internet.
*   `MERCADOPAGO_WEBHOOK_SECRET`: The secret used to verify the signature of incoming webhooks from Mercado Pago. You can set this to any random string.

### 2. Configuration File

Create a `config.json` file by copying the `config.json.example` file:

```bash
cp config.json.example config.json
```

Fill in the required values in the `config.json` file:

*   `port`: The port for the web server to run on.
*   `number_price`: The price of a single number.
*   `owner_id`: Your Discord user ID.
*   `country`: The country code for the numbers you want to request (e.g., "br" for Brazil).
*   `service`: The service you want to request numbers for (e.g., "discord").

## Installation

```bash
npm install
```

## Running the bot

```bash
npm start
```
