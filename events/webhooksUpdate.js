const { AuditLogEvent } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');

async function findWebhookCreateExecutor(guild, channelId) {
  const logs = await guild.fetchAuditLogs({ type: AuditLogEvent.WebhookCreate, limit: 8 }).catch(() => null);
  if (!logs) return null;

  const now = Date.now();
  for (const entry of logs.entries.values()) {
    if (!entry || !entry.executor) continue;

    const ch = entry.extra?.channel;
    const chId = ch?.id || ch?.channelId || ch;
    if (String(chId) !== String(channelId)) continue;

    const age = now - (entry.createdTimestamp || 0);
    if (age < 0 || age > 20_000) continue;

    return entry.executor;
  }

  return null;
}

module.exports = {
  name: 'webhooksUpdate',
  async execute(client, channel) {
    try {
      if (!channel?.guild) return;

      const guild = channel.guild;
      const state = getGuildState(guild.id);
      const mod = state.antiwebhook;
      if (!mod?.enabled) return;

      const executor = await findWebhookCreateExecutor(guild, channel.id);

      let deleted = 0;
      const hooks = await channel.fetchWebhooks().catch(() => null);
      if (hooks) {
        for (const wh of hooks.values()) {
          const ownerId = wh.owner?.id || wh.user?.id;

          if (!executor || !ownerId || ownerId === executor.id) {
            await wh.delete('Protect: Anti-Webhook').catch(() => {});
            deleted += 1;
          }
        }
      }

      if (!executor || executor.id === client.user.id) {
        logAction(guild, 'ANTI_WEBHOOK', {
          executor: 'Inconnu',
          channel: `${channel.name} (${channel.id})`,
          deleted
        }, { moduleKey: 'antiwebhook' });
        return;
      }

      const member = await guild.members.fetch(executor.id).catch(() => null);
      if (!member) return;

      if (isWhitelisted(member)) return;
      if (isAllowedByLists(member, mod.allowedRoles, mod.allowedMembers)) return;

      const result = await applySanctions(member, mod.sanctions, 'Protect: Anti-Webhook');

      logAction(guild, 'ANTI_WEBHOOK', {
        executor: `${executor.tag} (${executor.id})`,
        channel: `${channel.name} (${channel.id})`,
        deleted
      }, { moduleKey: 'antiwebhook', sanctions: result });
    } catch {
    }
  }
};
