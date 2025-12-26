const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { push } = require('../utils/actionCounters');

function hasLink(content) {
  if (!content) return false;
  const re = /(https?:\/\/\S+)|((discord\.gg|discord\.com\/invite)\/\S+)|(\b\S+\.(gg|com|fr|net|io|xyz|ru|shop|site|me)\b)/i;
  return re.test(content);
}

function hasEveryonePing(message) {
  if (!message?.content) return false;
  if (message.mentions?.everyone) return true;
  return /@here\b|@everyone\b/i.test(message.content);
}

function limitFor(member, base, perRole, perMember) {
  const uid = member.id;
  const roleIds = member.roles?.cache?.map(r => r.id) ?? [];

  if (perMember && perMember[uid]) return perMember[uid];

  let best = null;
  for (const rid of roleIds) {
    const ov = perRole?.[rid];
    if (!ov) continue;
    if (!best) best = ov;
    else if ((ov.limit ?? 0) > (best.limit ?? 0)) best = ov;
  }
  return best || base;
}

module.exports = {
  name: 'messageCreate',
  async execute(client, message) {
    if (!message.guild || message.author.bot) return;

    const state = getGuildState(message.guild.id);
    const member = await message.guild.members.fetch(message.author.id).catch(() => null);
    if (!member) return;
    if (isWhitelisted(member)) return;

    if (state.antilink?.enabled && hasLink(message.content)) {
      const allowed = isAllowedByLists(member, state.antilink.allowedRoles, state.antilink.allowedMembers)
        || (state.antilink.allowedChannels || []).includes(message.channelId);

      if (!allowed) {
        try { await message.delete(); } catch {}
        await applySanctions(member, state.antilink.sanctions, 'Protect: Anti-Link');
        logAction(message.guild, 'ANTI_LINK', { user: `${member.user.tag} (${member.id})`, channel: `<#${message.channelId}>` }, { moduleKey: 'antilink' });
        return;
      }
    }

    if (state.antiping?.enabled && hasEveryonePing(message)) {
      const allowed = isAllowedByLists(member, state.antiping.allowedRoles, state.antiping.allowedMembers);
      if (!allowed) {
        const rule = limitFor(member, state.antiping.base, state.antiping.perRole, state.antiping.perMember);
        const count = push(`ping:${message.guild.id}:${member.id}`, rule.windowSec * 1000);

        if (count > rule.limit) {
          try { await message.delete(); } catch {}
          await applySanctions(member, state.antiping.sanctions, 'Protect: Anti-Ping');
          logAction(message.guild, 'ANTI_PING', {
            user: `${member.user.tag} (${member.id})`,
            rule: `${rule.limit}/${rule.windowSec}s`,
            channel: `<#${message.channelId}>`
          }, { moduleKey: 'antiping' });
          return;
        }
      }
    }

    if (state.antispam?.enabled) {
      const bypass = isAllowedByLists(member, state.antispam.allowedRoles ?? state.antispam.bypassRoles ?? [], state.antispam.allowedMembers ?? state.antispam.bypassMembers ?? []);
      if (!bypass) {
        const rule = limitFor(member, state.antispam.base, state.antispam.perRole, state.antispam.perMember);
        const count = push(`spam:${message.guild.id}:${member.id}`, rule.windowSec * 1000);

        if (count > rule.limit) {
          try { await message.delete(); } catch {}
          await applySanctions(member, state.antispam.sanctions, 'Protect: Anti-Spam');
          logAction(message.guild, 'ANTI_SPAM', {
            user: `${member.user.tag} (${member.id})`,
            rule: `${rule.limit}/${rule.windowSec}s`,
            channel: `<#${message.channelId}>`
          }, { moduleKey: 'antispam' });
        }
      }
    }
  }
};
