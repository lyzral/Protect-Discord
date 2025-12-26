const { AuditLogEvent, PermissionsBitField } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { findExecutor } = require('../utils/audit');
const { seenRecently, mark } = require('../utils/guards');

const moveQueue = new Map();

function queueMoveRollback(channelId, desiredParentId, desiredPos, runner) {
  const prev = moveQueue.get(channelId);

  const parentId = prev?.parentId ?? (desiredParentId ?? null);
  const position = (prev && typeof prev.position === 'number') ? prev.position : desiredPos;

  if (prev?.timer) clearTimeout(prev.timer);

  moveQueue.set(channelId, {
    parentId,
    position,
    running: prev?.running ?? false,
    timer: setTimeout(runner, 250)
  });
}

function overwritesToArray(overwrites) {
  return overwrites?.cache?.map(o => ({
    id: o.id,
    type: o.type,
    allow: o.allow.bitfield,
    deny: o.deny.bitfield
  })) || [];
}

function overwritesEqual(a, b) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort((x, y) => (x.id > y.id ? 1 : -1));
  const sb = [...b].sort((x, y) => (x.id > y.id ? 1 : -1));
  for (let i = 0; i < sa.length; i++) {
    const x = sa[i], y = sb[i];
    if (x.id !== y.id) return false;
    if (String(x.type) !== String(y.type)) return false;
    if (String(x.allow) !== String(y.allow)) return false;
    if (String(x.deny) !== String(y.deny)) return false;
  }
  return true;
}

async function resolveExecutorForChannelUpdate(guild, channelId, kind) {

  if (kind === 'move') {
        const desiredParent = oldChannel.parentId ?? null;
        const desiredPos = typeof oldChannel.rawPosition === 'number' ? oldChannel.rawPosition : undefined;

        queueMoveRollback(newChannel.id, desiredParent, desiredPos, async () => {
          const entry = moveQueue.get(newChannel.id);
          if (!entry || entry.running) return;

          entry.running = true;
          moveQueue.set(newChannel.id, entry);

          try {

            for (let i = 0; i < 5; i++) {
              const fresh = await guild.channels.fetch(newChannel.id).catch(() => null);
              if (!fresh) break;

              const needParent = fresh.parentId !== entry.parentId;
              const needPos = typeof entry.position === 'number' && fresh.rawPosition !== entry.position;

              if (!needParent && !needPos) break;

              await fresh.edit({
                parent: entry.parentId,
                position: entry.position,
                reason: 'Protect: Anti-Channel (move)'
              }).catch(() => {});

              await new Promise(r => setTimeout(r, 220));
            }
          } finally {
            moveQueue.delete(newChannel.id);
          }
        });

        return;
      }

  const events = [
    AuditLogEvent.ChannelOverwriteUpdate,
    AuditLogEvent.ChannelOverwriteCreate,
    AuditLogEvent.ChannelOverwriteDelete,
    AuditLogEvent.ChannelUpdate
  ];
  for (const ev of events) {
    const exe = await findExecutor(guild, ev, channelId);
    if (exe) return exe;
  }
  return null;
}

async function getDeroChannelSuspects(guild, mod) {

  const want = [
    PermissionsBitField.Flags.ManageChannels,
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
  name: 'channelUpdate',
  async execute(client, oldChannel, newChannel) {
    try {
      if (!newChannel?.guild) return;

      const guild = newChannel.guild;
      const state = getGuildState(guild.id);

      const moved =
        oldChannel.parentId !== newChannel.parentId ||
        oldChannel.rawPosition !== newChannel.rawPosition;

      const oldOw = overwritesToArray(oldChannel.permissionOverwrites);
      const newOw = overwritesToArray(newChannel.permissionOverwrites);
      const permsChanged = !overwritesEqual(oldOw, newOw);

      let moduleKey = null;
      let kind = null;

      if (moved) {
        moduleKey = 'antichannel';
        kind = 'move';
      } else if (permsChanged) {
        moduleKey = 'antiderochannel';
        kind = 'perms';
      } else {
        return;
      }

      const mod = state[moduleKey];
      if (!mod?.enabled) return;

      const rbKey = `${moduleKey}:${guild.id}:${newChannel.id}:${kind}`;
      if (seenRecently(rbKey, kind === 'move' ? 1200 : 7000)) return;

      mark(rbKey);

      if (kind === 'move') {
        if (oldChannel.parentId !== newChannel.parentId) {
          await newChannel.setParent(oldChannel.parentId, { reason: 'Protect: Anti-Channel (move)' }).catch(() => {});
        }
        if (oldChannel.rawPosition !== newChannel.rawPosition) {
          await newChannel.setPosition(oldChannel.rawPosition, { reason: 'Protect: Anti-Channel (move)' }).catch(() => {});
        }
      }

      if (kind === 'perms') {
        await newChannel.permissionOverwrites.set(
          oldChannel.permissionOverwrites.cache.map(o => ({
            id: o.id,
            type: o.type,
            allow: o.allow,
            deny: o.deny
          })),
          'Protect: Anti-DeroChannel (perms)'
        ).catch(() => {});
      }

      const executor = await resolveExecutorForChannelUpdate(guild, newChannel.id, kind).catch(() => null);

      if (executor && executor.id !== client.user.id) {
        const member = await guild.members.fetch(executor.id).catch(() => null);
        if (member && !member.user?.bot) {
          if (!isWhitelisted(member) && !isAllowedByLists(member, mod.allowedRoles, mod.allowedMembers)) {
            const sanctionResult = await applySanctions(member, mod.sanctions, `Protect: ${moduleKey === 'antichannel' ? 'Anti-Channel' : 'Anti-DeroChannel'}`);
            logAction(guild, moduleKey === 'antichannel' ? 'ANTI_CHANNEL' : 'ANTI_DEROCHANNEL', {
              executor: `${executor.tag} (${executor.id})`,
              channel: `${newChannel.name} (${newChannel.id})`,
              action: kind === 'move' ? 'MOVE' : 'PERMS'
            }, { moduleKey, sanctions: sanctionResult });
            return;
          }
        }
      }

      if (moduleKey === 'antichannel') {
        logAction(guild, 'ANTI_CHANNEL', {
          executor: 'Inconnu',
          channel: `${newChannel.name} (${newChannel.id})`,
          action: 'MOVE_BLOCKED'
        }, { moduleKey: 'antichannel' });
        return;
      }

            logAction(guild, 'ANTI_DEROCHANNEL', {
        executor: 'Inconnu',
        channel: `${newChannel.name} (${newChannel.id})`,
        action: kind === 'move' ? 'MOVE' : 'PERMS'
      }, { moduleKey: 'antiderochannel' });
      return;
} catch {

    }
  }
};
