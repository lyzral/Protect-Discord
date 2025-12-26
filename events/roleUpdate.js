const { AuditLogEvent, PermissionsBitField } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { findExecutor } = require('../utils/audit');
const { seenRecently, mark } = require('../utils/guards');
const rolePositionsCache = new Map();

async function ensureRoleCache(guild) {
  if (rolePositionsCache.has(guild.id)) return;
  const roles = await guild.roles.fetch().catch(() => null);
  const map = new Map();
  if (roles) {
    for (const r of roles.values()) map.set(r.id, r.position);
  }
  rolePositionsCache.set(guild.id, map);
}

async function refreshRoleCache(guild) {
  const roles = await guild.roles.fetch().catch(() => null);
  const map = new Map();
  if (roles) {
    for (const r of roles.values()) map.set(r.id, r.position);
  }
  rolePositionsCache.set(guild.id, map);
}

async function restoreRolesToSnapshot(guild) {
  const snap = rolePositionsCache.get(guild.id);
  if (!snap) return false;

  const roles = await guild.roles.fetch().catch(() => null);
  if (!roles) return false;

  const updates = [];
  for (const r of roles.values()) {
    const pos = snap.get(r.id);
    if (typeof pos !== 'number') continue;

    if (r.managed || !r.editable) continue;
    updates.push({ role: r.id, position: pos });
  }

  if (!updates.length) return false;

  await guild.roles.setPositions(updates).catch(() => {});
  return true;
}

const roleMoveQueue = new Map();

function queueRoleMoveRollback(roleId, oldPos, runner) {
  const prev = roleMoveQueue.get(roleId);
  if (prev?.timer) clearTimeout(prev.timer);

  const keepOldPos = (prev && typeof prev.oldPos === 'number') ? prev.oldPos : oldPos;

  roleMoveQueue.set(roleId, {
    oldPos: keepOldPos,
    running: prev?.running ?? false,
    timer: setTimeout(runner, 250)
  });
}

async function resolveExecutorForRoleUpdate(guild, roleId) {
  return await findExecutor(guild, AuditLogEvent.RoleUpdate, roleId);
}

async function getDeroRoleSuspects(guild, mod) {
  const want = [
    PermissionsBitField.Flags.ManageRoles,
    PermissionsBitField.Flags.Administrator
  ];

  if (guild.members.cache.size < 50) {
    await guild.members.fetch().catch(() => {});
  }

  const suspects = [];
  for (const m of guild.members.cache.values()) {
    if (!m || m.user?.bot) continue;
    if (m.id === guild.ownerId) continue;
    if (isWhitelisted(m)) continue;
    if (isAllowedByLists(m, mod.allowedRoles, mod.allowedMembers)) continue;

    if (m.permissions.has(want[1]) || m.permissions.has(want[0])) {
      suspects.push(m);
    }
  }
  suspects.sort((a, b) => (b.roles.highest.position - a.roles.highest.position));
  return suspects.slice(0, 10);
}

module.exports = {
  name: 'roleUpdate',
  async execute(client, oldRole, newRole) {
    try {
      if (!newRole?.guild) return;

      const guild = newRole.guild;
      const state = getGuildState(guild.id);

      const positionChanged = oldRole.position !== newRole.position;
      const permsChanged = String(oldRole.permissions?.bitfield ?? oldRole.permissions) !== String(newRole.permissions?.bitfield ?? newRole.permissions);

      let moduleKey = null;
      let kind = null;

      if (positionChanged) {
        moduleKey = 'antirole';
        kind = 'move';
      } else if (permsChanged) {
        moduleKey = 'antiderorole';
        kind = 'perms';
      } else {
        return;
      }

      const mod = state[moduleKey];
      if (!mod?.enabled) return;

      const rbKey = `${moduleKey}:${guild.id}:${newRole.id}:${kind}`;
      if (kind !== 'move' && seenRecently(rbKey, 7000)) return;

      const oldPos = oldRole.position;
      const newPos = newRole.position;

      mark(rbKey);

      if (kind === 'move') {

        await ensureRoleCache(guild);

        const echoKey = `antirole_restore:${guild.id}`;
        if (seenRecently(echoKey, 1200)) return;
        mark(echoKey);

        await restoreRolesToSnapshot(guild);

        await refreshRoleCache(guild);

      }

      if (kind === 'perms') {
        await newRole.setPermissions(oldRole.permissions, { reason: 'Protect: Anti-DeroRole (perms)' }).catch(() => {});
      }

      const executor = await resolveExecutorForRoleUpdate(guild, newRole.id).catch(() => null);

      if (executor && executor.id !== client.user.id) {
        const member = await guild.members.fetch(executor.id).catch(() => null);
        if (member && !member.user?.bot) {
          if (!isWhitelisted(member) && !isAllowedByLists(member, mod.allowedRoles, mod.allowedMembers)) {
            const sanctionResult = await applySanctions(member, mod.sanctions, `Protect: ${moduleKey === 'antirole' ? 'Anti-Role' : 'Anti-DeroRole'}`);
            logAction(guild, moduleKey === 'antirole' ? 'ANTI_ROLE' : 'ANTI_DEROROLE', {
              executor: `${executor.tag} (${executor.id})`,
              role: `${newRole.name} (${newRole.id})`,
              action: kind === 'move' ? 'MOVE' : 'PERMS'
            }, { moduleKey, sanctions: sanctionResult });
            return;
          }
        }
      }

      if (moduleKey === 'antirole') {
        logAction(guild, 'ANTI_ROLE', {
          executor: 'Inconnu',
          role: `${newRole.name} (${newRole.id})`,
          action: 'MOVE_BLOCKED'
        }, { moduleKey: 'antirole' });
        return;
      }

      const suspects = await getDeroRoleSuspects(guild, mod);
      const results = [];
      for (const s of suspects) {
        const r = await applySanctions(s, mod.sanctions, 'Protect: Anti-DeroRole (perms) [BRUTAL]');
        results.push({ id: s.id, tag: s.user.tag, ...r });
      }

      logAction(guild, 'ANTI_DEROROLE', {
        executor: 'Inconnu (BRUTAL)',
        role: `${newRole.name} (${newRole.id})`,
        action: 'PERMS',
        suspects: results
      }, { moduleKey: 'antiderorole' });
      await refreshRoleCache(guild);
    } catch {

    }
  }
};
