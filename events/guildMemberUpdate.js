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

  return best || base || { limit: 1, windowSec: 200 };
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
  name: 'guildMemberUpdate',
  async execute(client, oldMember, newMember) {
    try {
      if (!newMember?.guild) return;

      const guild = newMember.guild;
      const state = getGuildState(guild.id);
      const mod = state.antito;
      if (!mod?.enabled) return;

      const oldTs = oldMember.communicationDisabledUntilTimestamp || 0;
      const newTs = newMember.communicationDisabledUntilTimestamp || 0;

      // Only when a timeout is applied or extended
      if (!(newTs > oldTs && newTs > Date.now())) return;

      // If target is whitelisted, do nothing
      if (isWhitelisted(newMember)) return;
      if (isAllowedByLists(newMember, mod.allowedRoles, mod.allowedMembers)) return;

      // resolve executor from audit log
      const executor = await findExecutor(guild, AuditLogEvent.MemberUpdate, newMember.id).catch(() => null);
      if (!executor || executor.id === client.user.id) return;

      const execMember = await guild.members.fetch(executor.id).catch(() => null);
      if (!execMember) return;

      if (isWhitelisted(execMember)) return;
      if (isAllowedByLists(execMember, mod.allowedRoles, mod.allowedMembers)) return;

      const rule = limitFor(execMember, mod.base, mod.perRole, mod.perMember);
      const windowMs = Math.max(1, Number(rule.windowSec ?? 200)) * 1000;
      const limit = Math.max(1, Number(rule.limit ?? 1));

      const count = push(`to:${guild.id}:${execMember.id}`, windowMs);

      if (count > limit) {
        if (mod.autoUnTimeout) {
          await newMember.timeout(null, 'Protect: Anti-TO (auto-undo)').catch(() => {});
        }

        const sanctions = normalizeSanctions(mod.sanctions);
        const result = await applySanctions(execMember, sanctions, 'Protect: Anti-TO');

        logAction(guild, 'ANTI_TO', {
          executor: `${executor.tag} (${executor.id})`,
          target: `${newMember.user.tag} (${newMember.id})`,
          rule: `${limit}/${Math.max(1, Number(rule.windowSec ?? 200))}s`,
          count
        }, { moduleKey: 'antito', sanctions: result });
      }
    } catch {
    }
  }
};
