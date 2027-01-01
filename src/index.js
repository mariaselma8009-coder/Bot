import 'dotenv/config';
import { Client, GatewayIntentBits, Partials, REST, Routes } from 'discord.js';
import { commands } from './commands.js';
import { db } from './db.js';
import {
  handleButton, handleCommand, handleMemberJoin, handleMemberLeave,
  handleMessage, handleMessageDelete, handleMessageUpdate, startGiveawayScheduler,
} from './handlers.js';

const { DISCORD_TOKEN: token, DISCORD_CLIENT_ID: clientId, DISCORD_GUILD_ID: guildId } = process.env;
if (!token || !clientId) {
  console.error('Configure DISCORD_TOKEN e DISCORD_CLIENT_ID. Copie .env.example para .env.');
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel, Partials.Message],
});

client.once('ready', async (readyClient) => {
  console.log(`Conectado como ${readyClient.user.tag}`);
  try {
    const rest = new REST({ version: '10' }).setToken(token);
    const route = guildId
      ? Routes.applicationGuildCommands(clientId, guildId)
      : Routes.applicationCommands(clientId);
    await rest.put(route, { body: commands.map(command => command.toJSON()) });
    console.log(`${commands.length} comandos slash publicados ${guildId ? `no servidor ${guildId}` : 'globalmente'}.`);
  } catch (error) {
    console.error('Falha ao registrar os comandos slash:', error);
  }
  startGiveawayScheduler(client);
});

client.on('interactionCreate', async interaction => {
  if (interaction.isChatInputCommand()) await handleCommand(interaction, client);
  else if (interaction.isButton()) await handleButton(interaction, client);
});
client.on('messageCreate', handleMessage);
client.on('messageDelete', handleMessageDelete);
client.on('messageUpdate', handleMessageUpdate);
client.on('guildMemberAdd', handleMemberJoin);
client.on('guildMemberRemove', handleMemberLeave);
client.on('error', error => console.error('Discord client error:', error));
process.on('unhandledRejection', error => console.error('Promise rejeitada:', error));

async function shutdown(signal) {
  console.log(`Recebido ${signal}; encerrando...`);
  client.destroy();
  db.close();
  process.exit(0);
}
process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

await client.login(token);
