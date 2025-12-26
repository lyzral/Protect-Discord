const { AuditLogEvent } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { push } = require('../utils/actionCounters');
const { findExecutor } = require('../utils/audit');

function limitFor(member, base, perRole, perMember) {
  const uid = member.id;
  const roleIds = member.roles?.cache?.map(r => r.id) ?? [];

  if (perMember && perMember[uid]) return perMember[uid];

  let best = null;
  for (const rid of roleIds) {
    const ov = perRole?.[rid];
    if (!ov) continue;
    if (!best) best = ov;
    else {
      const bL = Number(best.limit ?? 0);
      const oL = Number(ov.limit ?? 0);
      if (oL > bL) best = ov;
    }
  }

  return best || base || { limit: 3, windowSec: 300 };
}

function normalizeSanctions(s) {
  if (!s) return s;

  if (s.timeout && typeof s.timeout === 'object') {
    const t = s.timeout;
    if (t.enabled === false) return { ...s, timeout: false };
    if (t.durationSec != null && t.duration == null && t.ms == null && t.time == null) {
      return { ...s, timeout: { ...t, duration: `${t.durationSec}s` } };
    }
  }
  return s;
}

module.exports = {
  name: 'guildMemberRemove',
  async execute(client, member) {
    try {
      const guild = member.guild;
      const state = getGuildState(guild.id);
      if (!state.antikick?.enabled) return;

      const executor = await findExecutor(guild, AuditLogEvent.MemberKick, member.id).catch(() => null);
      if (!executor || executor.id === client.user.id) return;

      const execMember = await guild.members.fetch(executor.id).catch(() => null);
      if (!execMember) return;

      if (isWhitelisted(execMember)) return;
      if (isAllowedByLists(execMember, state.antikick.allowedRoles, state.antikick.allowedMembers)) return;

      const rule = limitFor(execMember, state.antikick.base, state.antikick.perRole, state.antikick.perMember);
      const windowMs = Math.max(1, Number(rule.windowSec ?? 300)) * 1000;
      const limit = Math.max(1, Number(rule.limit ?? 3));

      const count = push(`kick:${guild.id}:${execMember.id}`, windowMs);

      if (count > limit) {
        const sanctions = normalizeSanctions(state.antikick.sanctions);
        const result = await applySanctions(execMember, sanctions, 'Protect: Anti-Kick');

        logAction(guild, 'ANTI_KICK', {
          executor: `${executor.tag} (${executor.id})`,
          target: `${member.user?.tag || member.id} (${member.id})`,
          rule: `${limit}/${Math.max(1, Number(rule.windowSec ?? 300))}s`,
          count
        }, { moduleKey: 'antikick', sanctions: result });
      }
    } catch {

    }
  }
};
