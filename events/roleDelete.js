const { AuditLogEvent } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { findExecutor } = require('../utils/audit');

function snapshotRole(r) {
  const data = {
    name: r.name,
    color: r.color,
    hoist: r.hoist,
    mentionable: r.mentionable,
    permissions: r.permissions,
  };

  if (r.unicodeEmoji) data.unicodeEmoji = r.unicodeEmoji;
  if (r.icon) data.icon = r.icon;

  Object.keys(data).forEach(k => data[k] === undefined && delete data[k]);
  return data;
}

module.exports = {
  name: 'roleDelete',
  async execute(client, role) {
    try {
      if (!role?.guild) return;

      const guild = role.guild;
      const state = getGuildState(guild.id);
      if (!state.antirole?.enabled) return;

      const snap = snapshotRole(role);
      const oldPos = typeof role.position === 'number' ? role.position : null;

      const executor = await findExecutor(guild, AuditLogEvent.RoleDelete, role.id);
      if (!executor || executor.id === client.user.id) return;

      const member = await guild.members.fetch(executor.id).catch(() => null);
      if (!member) return;
      if (isWhitelisted(member)) return;
      if (isAllowedByLists(member, state.antirole.allowedRoles, state.antirole.allowedMembers)) return;

      let recreated = null;
      try {
        recreated = await guild.roles.create({ ...snap, reason: 'Protect: Anti-Role (restore)' });
        if (recreated && typeof oldPos === 'number') {
          await recreated.setPosition(oldPos).catch(() => {});
        }
      } catch {

      }

      const sanctionResult = await applySanctions(member, state.antirole.sanctions, 'Protect: Anti-Role (delete)');

      logAction(guild, 'ANTI_ROLE_DELETE', {
        executor: `${executor.tag} (${executor.id})`,
        role: `${role.name} (${role.id})`,
        action: 'DELETE',
        restored: recreated ? `${recreated.name} (${recreated.id})` : 'Non'
      }, { moduleKey: 'antirole', sanctions: sanctionResult });
    } catch {

    }
  }
};
