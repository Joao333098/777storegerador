const { SlashCommandBuilder } = require('discord.js');
const { getNumber } = require('../sms_api');
const { number_price } = require('../config.json');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pedir-numero')
        .setDescription('Pede um número de telefone para verificação de SMS.'),

    async execute(interaction) {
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
                    });

                    await interaction.followUp(`Seu número é: \`${numberData.number}\`. As mensagens SMS serão enviadas para seu privado.`);
                } else {
                    await interaction.followUp('Não foi possível obter um número. Tente novamente mais tarde.');
                }
            } catch (error) {
                 console.error("Error while getting a number:", error);
                 await interaction.followUp('Ocorreu um erro interno ao pedir o número.');
            }
        } else {
            await interaction.reply({
                content: `Saldo insuficiente. Você precisa de R$${number_price.toFixed(2)} para pedir um número. Use o comando \`/adicionar-saldo\` para recarregar.`,
                ephemeral: true
            });
        }
    },
};
