const { AuditLogEvent } = require('discord.js');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function findExecutor(guild, event, targetId, maxAgeMs = 15000) {
  const delays = [0, 800, 1600, 2400];

  for (const d of delays) {
    if (d) await sleep(d);

    try {
      const logs = await guild.fetchAuditLogs({ limit: 8, type: event });
      const now = Date.now();

      const entry = logs.entries.find((e) => {
        const created = e.createdTimestamp ?? 0;
        const age = now - created;
        if (age < 0 || age > maxAgeMs) return false;

        const t = e.target;
        const tid = (t && typeof t === 'object') ? t.id : t;
        return tid === targetId;
      });

      if (entry?.executor) return entry.executor;
    } catch {

    }
  }

  return null;
}

module.exports = { findExecutor, AuditLogEvent };
