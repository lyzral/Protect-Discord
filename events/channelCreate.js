const { AuditLogEvent } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { findExecutor } = require('../utils/audit');

module.exports = {
  name: 'channelCreate',
  async execute(client, channel) {
    if (!channel?.guild) return;
    const state = getGuildState(channel.guild.id);
    if (!state.antichannel?.enabled) return;

    const executor = await findExecutor(channel.guild, AuditLogEvent.ChannelCreate, channel.id);
    if (!executor || executor.id === client.user.id) return;

    const member = await channel.guild.members.fetch(executor.id).catch(() => null);
    if (!member || isWhitelisted(member)) return;
    if (isAllowedByLists(member, state.antichannel.allowedRoles, state.antichannel.allowedMembers)) return;

    try { await channel.delete('Protect: Anti-Channel (create)'); } catch {}

    await applySanctions(member, state.antichannel.sanctions, 'Protect: Anti-Channel (create)');
    logAction(channel.guild, 'ANTI_CHANNEL_CREATE', { executor: `${executor.tag} (${executor.id})`, channel: `${channel.name} (${channel.id})` }, { moduleKey: 'antichannel' });
  }
};
