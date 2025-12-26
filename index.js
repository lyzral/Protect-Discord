const { Client, GatewayIntentBits, Partials, Collection } = require("discord.js");
const config = require("./config");
const { loadCommands } = require("./handlers/commandHandler");
const { loadEvents } = require("./handlers/eventHandler");

if (!config.token || !config.clientId || !config.sysId) {
  console.error("Missing env. Please set DISCORD_TOKEN, CLIENT_ID, SYS_ID in .env");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildWebhooks
  ],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember]
});

client.commands = loadCommands();
client.cooldowns = new Collection();

loadEvents(client);

client.login(config.token);
