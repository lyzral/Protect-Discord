const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'protect.sqlite');

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

let db;
function getSqlite() {
  if (db) return db;
  ensureDir();
  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS guild_state (
      guild_id TEXT PRIMARY KEY,
      json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bot_state (
      key TEXT PRIMARY KEY,
      json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS derank_backup (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      roles_json TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (guild_id, user_id)
    );
  `);

  const hasOwners = db.prepare('SELECT 1 FROM bot_state WHERE key=?').get('owners');
  if (!hasOwners) {
    db.prepare('INSERT INTO bot_state (key, json) VALUES (?, ?)').run('owners', JSON.stringify([]));
  }

  return db;
}

function defaultGuildState() {
  return {

    whitelist: { roles: [], members: [] },
    logs: {
      enabled: true,
      mode: 'single',
      channelId: null,
      perModule: {}
    },

    antispam: {
      enabled: false,
      base: { limit: 3, windowSec: 5 },
      perRole: {},
      perMember: {},
      allowedRoles: [],
      allowedMembers: [],

      bypassRoles: [],
      bypassMembers: [],
      sanctions: { timeout: { enabled: true, durationSec: 30 }, derank: false, kick: false, ban: false }
    },

    antilink: {
      enabled: false,
      allowedChannels: [],
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: true, durationSec: 30 }, derank: false, kick: false, ban: false }
    },

    antiping: {
      enabled: false,
      base: { limit: 2, windowSec: 60 },
      perRole: {},
      perMember: {},
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: true, durationSec: 60 }, derank: false, kick: false, ban: false }
    },

    antibot: {
      enabled: false,
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: true, durationSec: 600 }, derank: true, kick: false, ban: false }
    },
    antiwebhook: {
      enabled: false,
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: false }
    },

    antito: {
      enabled: false,
      allowedRoles: [],
      allowedMembers: [],
      base: { limit: 1, windowSec: 200 },
      perRole: {},
      perMember: {},
      autoUnTimeout: true,
      sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: false }
    },



    antichannel: {
      enabled: false,
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: false }
    },

    antiderochannel: {
      enabled: false,
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: false }
    },

    antirole: {
      enabled: false,
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: false }
    },

    antiderorole: {
      enabled: false,
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: false }
    },

    antiban: {
      enabled: false,
      base: { limit: 3, windowSec: 300 },
      perRole: {},
      perMember: {},
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: true },
      autoUnban: true
    },

    antikick: {
      enabled: false,
      base: { limit: 3, windowSec: 300 },
      perRole: {},
      perMember: {},
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: true }
    },

    antiserver: {
      enabled: false,
      allowedRoles: [],
      allowedMembers: [],
      sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: true }
    }
  };
}

function getGuildState(guildId) {
  const sdb = getSqlite();
  const row = sdb.prepare('SELECT json FROM guild_state WHERE guild_id=?').get(guildId);
  if (!row) {
    const def = defaultGuildState();
    sdb.prepare('INSERT INTO guild_state (guild_id, json) VALUES (?, ?)').run(guildId, JSON.stringify(def));
    return def;
  }
  try {
    const parsed = JSON.parse(row.json);
    const def = defaultGuildState();

    for (const key of Object.keys(def)) {
      if (key === 'logs' || key === 'whitelist') continue;
      if (typeof def[key] === 'object' && def[key] && typeof parsed[key] === 'object' && parsed[key]) {

        const m = { ...def[key], ...parsed[key] };

        if (!Array.isArray(m.allowedRoles) || !m.allowedRoles.length) {
          if (Array.isArray(m.bypassRoles) && m.bypassRoles.length) m.allowedRoles = [...m.bypassRoles];
        }
        if (!Array.isArray(m.allowedMembers) || !m.allowedMembers.length) {
          if (Array.isArray(m.bypassMembers) && m.bypassMembers.length) m.allowedMembers = [...m.bypassMembers];
        }

        if (Array.isArray(m.bypassRoles)) m.bypassRoles = [...(m.allowedRoles || [])];
        if (Array.isArray(m.bypassMembers)) m.bypassMembers = [...(m.allowedMembers || [])];

        parsed[key] = m;
      }
    }

    return { ...def, ...parsed };
  } catch {
    const def = defaultGuildState();
    sdb.prepare('UPDATE guild_state SET json=? WHERE guild_id=?').run(JSON.stringify(def), guildId);
    return def;
  }
}

function setGuildState(guildId, state) {
  const sdb = getSqlite();
  sdb.prepare('INSERT INTO guild_state (guild_id, json) VALUES (?, ?) ON CONFLICT(guild_id) DO UPDATE SET json=excluded.json')
    .run(guildId, JSON.stringify(state));
}

function updateGuildState(guildId, mutator) {
  const state = getGuildState(guildId);
  mutator(state);
  setGuildState(guildId, state);
  return state;
}

function getOwners() {
  const sdb = getSqlite();
  const row = sdb.prepare('SELECT json FROM bot_state WHERE key=?').get('owners');
  try { return row ? JSON.parse(row.json) : []; } catch { return []; }
}

function setOwners(owners) {
  const sdb = getSqlite();
  sdb.prepare('INSERT INTO bot_state (key, json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET json=excluded.json')
    .run('owners', JSON.stringify([...new Set(owners)]));
}

function upsertDerankBackup(guildId, userId, roleIds) {
  const sdb = getSqlite();
  sdb.prepare(
    'INSERT INTO derank_backup (guild_id, user_id, roles_json, created_at) VALUES (?, ?, ?, ?) '
    + 'ON CONFLICT(guild_id, user_id) DO UPDATE SET roles_json=excluded.roles_json, created_at=excluded.created_at'
  ).run(guildId, userId, JSON.stringify(roleIds), Date.now());
}

function getDerankBackup(guildId, userId) {
  const sdb = getSqlite();
  const row = sdb.prepare('SELECT roles_json FROM derank_backup WHERE guild_id=? AND user_id=?').get(guildId, userId);
  if (!row) return null;
  try { return JSON.parse(row.roles_json); } catch { return null; }
}

module.exports = {
  DB_PATH,
  getGuildState,
  updateGuildState,
  getOwners,
  setOwners,
  upsertDerankBackup,
  getDerankBackup
};
