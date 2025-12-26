const { PermissionsBitField } = require('discord.js');
const { upsertDerankBackup } = require('./database');

function isBanPreferred(s) {
  return Boolean(s?.ban);
}

async function applySanctions(member, sanctions, reason) {
  if (!member) return { timeout: false, derank: false, kick: false, ban: false };

  const res = { timeout: false, derank: false, kick: false, ban: false };

  if (isBanPreferred(sanctions)) {
    try {
      await member.guild.members.ban(member.id, { reason });
      res.ban = true;
      return res;
    } catch {

    }
  }

  if (sanctions?.kick) {
    try {
      await member.kick(reason);
      res.kick = true;
      return res;
    } catch {

    }
  }

  if (sanctions?.derank) {
    try {
      const me = member.guild.members.me;
      const removable = member.roles.cache.filter(r => {
        if (r.id === member.guild.id) return false;
        if (r.managed) return false;
        if (!r.editable) return false;
        if (me && r.position >= me.roles.highest.position) return false;
        return true;
      });
      if (removable.size) {
        upsertDerankBackup(member.guild.id, member.id, removable.map(r => r.id));
        await member.roles.remove(removable, reason);
        res.derank = true;
      }
    } catch {

    }
  }

  if (sanctions?.timeout?.enabled) {
    const dur = Math.max(0, Number(sanctions.timeout.durationSec || 0));
    if (dur > 0) {
      try {
        if (member.moderatable) {
          await member.timeout(dur * 1000, reason);
          res.timeout = true;
        }
      } catch {

      }
    }
  }

  return res;
}

function hasForbiddenPerms(member) {
  if (!member) return false;
  const perms = member.permissions;
  return perms.has(PermissionsBitField.Flags.Administrator);
}

module.exports = { applySanctions, hasForbiddenPerms };
