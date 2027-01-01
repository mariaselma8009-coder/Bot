import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const dbPath = process.env.DATABASE_PATH || './data/community.sqlite';
if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS guild_settings (
    guild_id TEXT PRIMARY KEY,
    verified_role_id TEXT,
    autorole_id TEXT,
    moderator_role_id TEXT,
    ticket_category_id TEXT,
    log_channel_id TEXT,
    welcome_channel_id TEXT,
    automod_enabled INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS warnings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    moderator_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS warnings_lookup ON warnings(guild_id, user_id);
  CREATE TABLE IF NOT EXISTS tickets (
    channel_id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    opener_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS tickets_user ON tickets(guild_id, opener_id, status);
  CREATE TABLE IF NOT EXISTS giveaways (
    message_id TEXT PRIMARY KEY,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    host_id TEXT NOT NULL,
    prize TEXT NOT NULL,
    winners INTEGER NOT NULL,
    ends_at INTEGER NOT NULL,
    ended INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS giveaway_entries (
    message_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    PRIMARY KEY(message_id, user_id),
    FOREIGN KEY(message_id) REFERENCES giveaways(message_id) ON DELETE CASCADE
  );
`);

const settingColumns = ['verified_role_id', 'autorole_id', 'moderator_role_id', 'ticket_category_id', 'log_channel_id', 'welcome_channel_id', 'automod_enabled'];
export function getSettings(guildId) {
  const row = db.prepare('SELECT * FROM guild_settings WHERE guild_id = ?').get(guildId);
  return row ?? { guild_id: guildId, verified_role_id: null, autorole_id: null, moderator_role_id: null, ticket_category_id: null, log_channel_id: null, welcome_channel_id: null, automod_enabled: 1 };
}
export function updateSettings(guildId, values) {
  const current = getSettings(guildId);
  const next = { ...current };
  for (const key of settingColumns) if (Object.hasOwn(values, key) && values[key] !== undefined) next[key] = values[key];
  db.prepare(`INSERT INTO guild_settings (${['guild_id', ...settingColumns].join(',')}) VALUES (${['?'.repeat(1), ...settingColumns.map(() => '?')].join(',')})
    ON CONFLICT(guild_id) DO UPDATE SET ${settingColumns.map((key) => `${key}=excluded.${key}`).join(',')}`)
    .run(guildId, ...settingColumns.map((key) => next[key] ?? null));
  return getSettings(guildId);
}
