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
  name: 'guildBanAdd',
  async execute(client, ban) {
    try {
      const guild = ban.guild;
      const state = getGuildState(guild.id);
      if (!state.antiban?.enabled) return;

      const executor = await findExecutor(guild, AuditLogEvent.MemberBanAdd, ban.user.id).catch(() => null);
      if (!executor || executor.id === client.user.id) return;

      const member = await guild.members.fetch(executor.id).catch(() => null);
      if (!member) return;

      if (isWhitelisted(member)) return;
      if (isAllowedByLists(member, state.antiban.allowedRoles, state.antiban.allowedMembers)) return;

      const rule = limitFor(member, state.antiban.base, state.antiban.perRole, state.antiban.perMember);
      const windowMs = Math.max(1, Number(rule.windowSec ?? 300)) * 1000;
      const limit = Math.max(1, Number(rule.limit ?? 3));

      const count = push(`ban:${guild.id}:${member.id}`, windowMs);

      if (count > limit) {
        if (state.antiban.autoUnban) {
          try { await guild.members.unban(ban.user.id, 'Protect: Anti-Ban auto-unban'); } catch {}
        }

        const sanctions = normalizeSanctions(state.antiban.sanctions);
        const result = await applySanctions(member, sanctions, 'Protect: Anti-Ban');

        logAction(guild, 'ANTI_BAN', {
          executor: `${executor.tag} (${executor.id})`,
          target: `${ban.user.tag} (${ban.user.id})`,
          rule: `${limit}/${Math.max(1, Number(rule.windowSec ?? 300))}s`,
          count
        }, { moduleKey: 'antiban', sanctions: result });
      }
    } catch {

    }
  }
};
