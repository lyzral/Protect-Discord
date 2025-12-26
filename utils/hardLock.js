const { PermissionFlagsBits } = require('discord.js');
const { getGuildState, updateGuildState } = require('./database');

const LOCK_PERMS = {
  antiChannel: [
    PermissionFlagsBits.ManageChannels,
    PermissionFlagsBits.Administrator,
  ],
  antiRole: [
    PermissionFlagsBits.ManageRoles,
    PermissionFlagsBits.Administrator,
  ],
};

function ensureStore(state) {
  if (!state.hardLock) state.hardLock = {};
  if (!state.hardLock.antiChannel) state.hardLock.antiChannel = {};
  if (!state.hardLock.antiRole) state.hardLock.antiRole = {};
}

async function applyHardLock(guild, moduleKey, enabled, isWhitelistedRoleId) {
  const permsToLock = LOCK_PERMS[moduleKey];
  if (!permsToLock) return;

  const state = getGuildState(guild.id);
  ensureStore(state);

  const bot = guild.members.me;
  if (!bot) return;

  const botTop = bot.roles.highest;

  if (enabled) {
    const backup = {};

    for (const role of guild.roles.cache.values()) {
      if (role.managed) continue;
      if (role.id === guild.id) continue;
      if (role.position >= botTop.position) continue;
      if (isWhitelistedRoleId(role.id)) continue;

      const hadAny = permsToLock.some(p => role.permissions.has(p));
      if (!hadAny) continue;

      backup[role.id] = role.permissions.bitfield.toString();

      let newPerms = role.permissions;
      for (const p of permsToLock) {
        newPerms = newPerms.remove(p);
      }

      await role.setPermissions(
        newPerms,
        `Protect HARD LOCK (${moduleKey})`
      ).catch(() => null);
    }

    updateGuildState(guild.id, s => {
      ensureStore(s);
      s.hardLock[moduleKey] = backup;
    });

    return;
  }

  const saved = state.hardLock[moduleKey] || {};
  for (const roleId of Object.keys(saved)) {
    const role = guild.roles.cache.get(roleId);
    if (!role) continue;
    if (role.managed) continue;
    if (role.position >= botTop.position) continue;

    await role.setPermissions(
      saved[roleId],
      `Protect HARD LOCK restore (${moduleKey})`
    ).catch(() => null);
  }

  updateGuildState(guild.id, s => {
    ensureStore(s);
    s.hardLock[moduleKey] = {};
  });
}

module.exports = { applyHardLock };
