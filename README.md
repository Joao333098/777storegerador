# Bot de Venda de Números de SMS

Este é um bot para Telegram que vende números de SMS temporários, utilizando a API do `sms24h.org` e o Mercado Pago para pagamentos.

## Configuração

1.  **Instale as dependências:**
    ```bash
    npm install
    ```

2.  **Configure o bot:**
    -   Abra o arquivo `config.json` e preencha os seguintes campos:
        -   `token`: O token do seu bot do Telegram, que você pode obter com o [@BotFather](https://t.me/BotFather).
        -   `owner`: O seu ID de usuário do Telegram.
        -   `port`: A porta em que o servidor webhook irá rodar.
        -   `logsauth`: O ID de um canal do Telegram para enviar logs (opcional).
        -   `sms_api_key`: Sua chave de API do `sms24h.org`.
        -   `mp_acess_token`: Seu access token do Mercado Pago.
        -   `webhook_secret`: Um segredo para verificar os webhooks do Mercado Pago.
        -   `valor_pagamento`: O valor a ser cobrado por recarga de saldo.
        -   `custo_numero`: O custo de cada número de SMS.

3.  **Configure o Webhook:**
    -   Você precisará de um domínio acessível publicamente para o webhook do Mercado Pago. Um serviço como o [ngrok](https://ngrok.com/) pode ser usado para testes locais.
    -   No arquivo `config.json`, adicione a sua URL de webhook no campo `webhook_url`.
    -   Configure o webhook no painel do Mercado Pago para apontar para a sua URL.

## Iniciando o Bot

Para iniciar o bot, execute o seguinte comando no terminal:

```bash
node index.js
```

O bot irá iniciar e o servidor de webhook estará escutando na porta que você configurou.
