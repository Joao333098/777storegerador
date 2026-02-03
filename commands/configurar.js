const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('configurar')
        .setDescription('Configurações do bot (apenas para o dono).')
        .addSubcommand(subcommand =>
            subcommand
                .setName('preco')
                .setDescription('Define o preço de cada número.')
                .addNumberOption(option =>
                    option.setName('valor')
                        .setDescription('O novo preço em Reais (ex: 5.50)')
                        .setRequired(true)))
        .addSubcommand(subcommand =>
            subcommand
                .setName('saldo')
                .setDescription('Define o saldo de um usuário.')
                .addUserOption(option =>
                    option.setName('usuario')
                        .setDescription('O usuário para alterar o saldo')
                        .setRequired(true))
                .addNumberOption(option =>
                    option.setName('valor')
                        .setDescription('A nova quantidade de saldo')
                        .setRequired(true))),

    async execute(interaction) {
        const config = JSON.parse(fs.readFileSync('./config.json', 'utf8'));

        // Check if the user is the owner
        if (interaction.user.id !== config.owner_id) {
            return interaction.reply({ content: 'Você não tem permissão para usar este comando.', ephemeral: true });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'preco') {
            const nuevoPreco = interaction.options.getNumber('valor');
            config.number_price = nuevoPreco;
            fs.writeFileSync('./config.json', JSON.stringify(config, null, 2));
            await interaction.reply({ content: `Preço atualizado para **R$${nuevoPreco.toFixed(2)}**`, ephemeral: true });
        }
        else if (subcommand === 'saldo') {
            const targetUser = interaction.options.getUser('usuario');
            const nuevoSaldo = interaction.options.getNumber('valor');
            interaction.client.userBalances.set(targetUser.id, nuevoSaldo);
            await interaction.reply({ content: `Saldo de ${targetUser.tag} atualizado para **R$${nuevoSaldo.toFixed(2)}**`, ephemeral: true });
        }
    },
};
