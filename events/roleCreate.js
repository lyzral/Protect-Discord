const { AuditLogEvent } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { findExecutor } = require('../utils/audit');

module.exports = {
  name: 'roleCreate',
  async execute(client, role) {
    const state = getGuildState(role.guild.id);
    if (!state.antirole?.enabled) return;

    const executor = await findExecutor(role.guild, AuditLogEvent.RoleCreate, role.id);
    if (!executor || executor.id === client.user.id) return;

    const member = await role.guild.members.fetch(executor.id).catch(() => null);
    if (!member || isWhitelisted(member)) return;
    if (isAllowedByLists(member, state.antirole.allowedRoles, state.antirole.allowedMembers)) return;

    try { await role.delete('Protect: Anti-Role (create)'); } catch {}

    await applySanctions(member, state.antirole.sanctions, 'Protect: Anti-Role (create)');
    logAction(role.guild, 'ANTI_ROLE_CREATE', { executor: `${executor.tag} (${executor.id})`, role: `${role.name} (${role.id})` }, { moduleKey: 'antirole' });
  }
};
