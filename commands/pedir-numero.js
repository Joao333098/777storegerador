const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getNumber } = require('../sms_api');
const mercadopago = require('mercadopago');
const fs = require('fs');

// We read from config.json dynamically to allow updates without restart
function getConfig() {
    return JSON.parse(fs.readFileSync('./config.json', 'utf8'));
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pedir-numero')
        .setDescription('Pede um número de telefone para verificação de SMS.'),

    async execute(interaction) {
        const { number_price } = getConfig();
        const userId = interaction.user.id;
        const userBalance = interaction.client.userBalances.get(userId) || 0;

        if (userBalance >= number_price) {
            await interaction.deferReply({ ephemeral: true });

            try {
                const numberData = await getNumber(process.env.SMS_API_KEY);

                if (numberData && numberData.number && numberData.numberId) {
                    // Deduct balance and store the active number
                    interaction.client.userBalances.set(userId, userBalance - number_price);
                    interaction.client.activeNumbers.set(userId, {
                        number: numberData.number,
                        numberId: numberData.numberId,
                        createdAt: Date.now(),
                        lastCode: null
                    });

                    await interaction.followUp(`✅ **Número obtido com sucesso!**\n\n📞 Número: \`${numberData.number}\`\n💬 Os SMS recebidos serão enviados diretamente no seu privado.\n\n🌐 Você também pode acompanhar pelo site: https://sms24h.org`);
                } else {
                    await interaction.followUp('❌ Não foi possível obter um número no momento. Verifique se o serviço está disponível no site: https://sms24h.org');
                }
            } catch (error) {
                 console.error("Error while getting a number:", error);
                 await interaction.followUp('Ocorreu um erro interno ao pedir o número.');
            }
        } else {
            // Insufficient balance: provide payment link
            const amountNeeded = number_price - userBalance;

            const preference = {
                items: [
                    {
                        title: `Recarga de Saldo - SMS Bot`,
                        quantity: 1,
                        unit_price: amountNeeded
                    }
                ],
                external_reference: userId,
                notification_url: process.env.WEBHOOK_URL,
            };

            try {
                const response = await mercadopago.preferences.create(preference);
                const paymentLink = response.body.init_point;

                const row = new ActionRowBuilder()
                    .addComponents(
                        new ButtonBuilder()
                            .setLabel('Pagar com Mercado Pago')
                            .setURL(paymentLink)
                            .setStyle(ButtonStyle.Link),
                    );

                await interaction.reply({
                    content: `Saldo insuficiente. Você tem R$${userBalance.toFixed(2)} e o número custa R$${number_price.toFixed(2)}.\nFaltam **R$${amountNeeded.toFixed(2)}**. Clique no botão abaixo para pagar e adicionar saldo.`,
                    components: [row],
                    ephemeral: true
                });
            } catch (error) {
                console.error('Error creating payment preference:', error);
                await interaction.reply({
                    content: `Saldo insuficiente (R$${userBalance.toFixed(2)} / R$${number_price.toFixed(2)}). Ocorreu um erro ao gerar o link de pagamento.`,
                    ephemeral: true
                });
            }
        }
    },
};
