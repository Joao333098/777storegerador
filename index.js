require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client, GatewayIntentBits, Collection } = require('discord.js');
const express = require('express');
const Enmap = require('enmap');
const { getSms } = require('./sms_api');
const mercadopago = require('mercadopago');

// --- Mercado Pago Setup ---
mercadopago.configure({
    access_token: process.env.MERCADOPAGO_ACCESS_TOKEN
});

// --- Discord Client Setup ---
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
    ],
});

client.commands = new Collection();
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
    } else {
        console.log(`[WARNING] The command at ${filePath} is missing a required "data" or "execute" property.`);
    }
}

client.once('ready', () => {
    console.log(`Logged in as ${client.user.tag}!`);
    // This should deploy the commands globally. For testing, you might want to use a specific guild.
    const commands = client.commands.map(({ data }) => data);
    client.application.commands.set(commands);
});

client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const command = interaction.client.commands.get(interaction.commandName);

    if (!command) {
        console.error(`No command matching ${interaction.commandName} was found.`);
        return;
    }

    try {
        await command.execute(interaction);
    } catch (error) {
        console.error(error);
        if (interaction.replied || interaction.deferred) {
            await interaction.followUp({ content: 'There was an error while executing this command!', ephemeral: true });
        } else {
            await interaction.reply({ content: 'There was an error while executing this command!', ephemeral: true });
        }
    }
});


// --- Database Setup ---
const userBalances = new Enmap({ name: 'userBalances', fetchAll: false, autoFetch: true, cloneLevel: 'deep' });
const activeNumbers = new Enmap({ name: 'activeNumbers', fetchAll: false, autoFetch: true, cloneLevel: 'deep' });
client.userBalances = userBalances;
client.activeNumbers = activeNumbers;


// --- Express Server Setup ---
const app = express();
app.set('userBalances', userBalances);
app.set('discordClient', client);
const { port } = require('./config.json');

// Middleware to parse JSON bodies
app.use(express.json());

// Routes
const paymentRoute = require('./routes/payment');
app.use('/payment', paymentRoute);


app.listen(port, () => {
    console.log(`Express server listening on port ${port}`);
});


// --- SMS Checking Interval ---
setInterval(async () => {
    const now = Date.now();
    for (const [userId, numberData] of activeNumbers.entries()) {
        // Stop monitoring after 20 minutes
        if (now - numberData.createdAt > 20 * 60 * 1000) {
            activeNumbers.delete(userId);
            continue;
        }

        try {
            const messages = await getSms(process.env.SMS_API_KEY, numberData.numberId);
            if (messages && messages.length > 0) {
                const user = await client.users.fetch(userId);
                if (user) {
                    let updated = false;
                    for (const message of messages) {
                        // Avoid sending duplicate messages
                        if (!numberData.processedMessages || !numberData.processedMessages.includes(message.id)) {
                             await user.send(`📩 **Novo SMS recebido!**\nNúmero: \`${numberData.number}\`\n\n\`\`\`\n${message.text}\n\`\`\``);
                             if(!numberData.processedMessages) numberData.processedMessages = [];
                             numberData.processedMessages.push(message.id);
                             updated = true;
                        }
                    }
                    if (updated) {
                        activeNumbers.set(userId, numberData);
                    }
                }
            }
        } catch (error) {
            console.error(`Failed to fetch SMS for user ${userId}:`, error.message);
        }
    }
}, 20000); // Check every 20 seconds


// --- Bot Login ---
client.login(process.env.DISCORD_TOKEN);
