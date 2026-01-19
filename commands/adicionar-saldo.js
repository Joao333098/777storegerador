const { SlashCommandBuilder } = require('discord.js');
const mercadopago = require('mercadopago');
const { number_price } = require('../config.json');

// Configure Mercado Pago
mercadopago.configure({
    access_token: process.env.MERCADOPAGO_ACCESS_TOKEN
});

module.exports = {
    data: new SlashCommandBuilder()
        .setName('adicionar-saldo')
        .setDescription('Adiciona saldo à sua conta para comprar números.')
        .addIntegerOption(option =>
            option.setName('quantidade')
                .setDescription('A quantidade de números que você deseja comprar.')
                .setRequired(true)),

    async execute(interaction) {
        const quantity = interaction.options.getInteger('quantidade');
        const amount = quantity * number_price;

        const preference = {
            items: [
                {
                    title: `${quantity} Número(s) de SMS`,
                    quantity: 1,
                    unit_price: amount
                }
            ],
            external_reference: interaction.user.id,
            notification_url: process.env.WEBHOOK_URL,
        };

        try {
            const response = await mercadopago.preferences.create(preference);
            await interaction.reply({
                content: `Para adicionar R$${amount.toFixed(2)} à sua conta, use o seguinte link de pagamento: ${response.body.init_point}`,
                ephemeral: true
            });
        } catch (error) {
            console.error('Error creating payment preference:', error);
            await interaction.reply({
                content: 'Ocorreu um erro ao gerar o link de pagamento. Por favor, tente novamente mais tarde.',
                ephemeral: true
            });
        }
    },
};
