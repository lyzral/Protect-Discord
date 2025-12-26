const { AuditLogEvent } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { findExecutor } = require('../utils/audit');

module.exports = {
  name: 'guildMemberAdd',
  async execute(client, member) {
    if (!member.guild) return;

    const state = getGuildState(member.guild.id);
    if (!state.antibot?.enabled) return;

    if (!member.user.bot) return;

    const executor = await findExecutor(member.guild, AuditLogEvent.BotAdd, member.id, 15000);
    if (executor && executor.id !== client.user.id) {
      const execMember = await member.guild.members.fetch(executor.id).catch(() => null);
      if (execMember && !isAllowedByLists(execMember, state.antibot.allowedRoles, state.antibot.allowedMembers)) {
        await applySanctions(execMember, state.antibot.sanctions, 'Protect: Anti-Bot (bot add)');
        logAction(member.guild, 'ANTI_BOT_ADD', { executor: `${executor.tag} (${executor.id})`, bot: `${member.user.tag} (${member.id})` }, { moduleKey: 'antibot' });
      }
    }

    try { await member.kick('Protect: Anti-Bot'); } catch {}
  }
};
