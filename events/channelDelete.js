const { AuditLogEvent } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { findExecutor } = require('../utils/audit');

function snapshotChannel(ch) {
  const overwrites = ch.permissionOverwrites?.cache?.map(o => ({
    id: o.id,
    type: o.type,
    allow: o.allow,
    deny: o.deny
  })) ?? [];

  const data = {
    name: ch.name,
    type: ch.type,
    parent: ch.parentId ?? null,
    permissionOverwrites: overwrites
  };

  if ('topic' in ch) data.topic = ch.topic ?? null;
  if ('nsfw' in ch) data.nsfw = Boolean(ch.nsfw);
  if ('rateLimitPerUser' in ch) data.rateLimitPerUser = ch.rateLimitPerUser ?? 0;
  if ('bitrate' in ch) data.bitrate = ch.bitrate ?? undefined;
  if ('userLimit' in ch) data.userLimit = ch.userLimit ?? 0;

  Object.keys(data).forEach(k => data[k] === undefined && delete data[k]);
  return data;
}

module.exports = {
  name: 'channelDelete',
  async execute(client, channel) {
    try {
      if (!channel?.guild) return;

      const guild = channel.guild;
      const state = getGuildState(guild.id);
      if (!state.antichannel?.enabled) return;

      const snap = snapshotChannel(channel);
      const oldPos = typeof channel.rawPosition === 'number' ? channel.rawPosition : null;

      const executor = await findExecutor(guild, AuditLogEvent.ChannelDelete, channel.id);
      if (!executor || executor.id === client.user.id) return;

      const member = await guild.members.fetch(executor.id).catch(() => null);
      if (!member) return;
      if (isWhitelisted(member)) return;
      if (isAllowedByLists(member, state.antichannel.allowedRoles, state.antichannel.allowedMembers)) return;

      let recreated = null;
      try {
        recreated = await guild.channels.create({ ...snap, reason: 'Protect: Anti-Channel (restore)' });
        if (recreated && typeof oldPos === 'number') {
          await recreated.setPosition(oldPos).catch(() => {});
        }
      } catch {

      }

      const sanctionResult = await applySanctions(member, state.antichannel.sanctions, 'Protect: Anti-Channel (delete)');

      logAction(guild, 'ANTI_CHANNEL_DELETE', {
        executor: `${executor.tag} (${executor.id})`,
        channel: `${channel.name} (${channel.id})`,
        action: 'DELETE',
        restored: recreated ? `${recreated.name} (${recreated.id})` : 'Non'
      }, { moduleKey: 'antichannel', sanctions: sanctionResult });
    } catch {

    }
  }
};
