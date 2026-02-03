const { SlashCommandBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('saldo')
        .setDescription('Verifica seu saldo atual.'),

    async execute(interaction) {
        const userId = interaction.user.id;
        const balance = interaction.client.userBalances.get(userId) || 0;

        await interaction.reply({
            content: `Seu saldo atual é: **R$${balance.toFixed(2)}**`,
            ephemeral: true
        });
    },
};
