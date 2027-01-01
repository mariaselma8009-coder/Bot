import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { commands } from './commands.js';

const { DISCORD_TOKEN, DISCORD_CLIENT_ID, DISCORD_GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !DISCORD_CLIENT_ID) throw new Error('Configure DISCORD_TOKEN e DISCORD_CLIENT_ID no arquivo .env.');
const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);
const route = DISCORD_GUILD_ID
  ? Routes.applicationGuildCommands(DISCORD_CLIENT_ID, DISCORD_GUILD_ID)
  : Routes.applicationCommands(DISCORD_CLIENT_ID);
await rest.put(route, { body: commands.map((command) => command.toJSON()) });
console.log(`Registrados ${commands.length} comandos ${DISCORD_GUILD_ID ? `no servidor ${DISCORD_GUILD_ID}` : 'globalmente'}.`);
