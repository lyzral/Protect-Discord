const { AuditLogEvent } = require('discord.js');
const { getGuildState } = require('../utils/database');
const { isAllowedByLists, isWhitelisted } = require('../utils/isWhitelisted');
const { applySanctions } = require('../utils/sanctions');
const { logAction } = require('../utils/logAction');
const { findExecutor } = require('../utils/audit');
const { seenRecently, mark } = require('../utils/guards');

module.exports = {
  name: 'guildUpdate',
  async execute(client, oldGuild, newGuild) {
    const state = getGuildState(newGuild.id);
    if (!state.antiserver?.enabled) return;

    const exec = await findExecutor(newGuild, AuditLogEvent.GuildUpdate, newGuild.id);
    if (!exec || exec.id === client.user.id) return;
    const key = `guildUpdate:${exec.id}`;
    if (seenRecently(key, 2000)) return;
    mark(key);

    const member = await newGuild.members.fetch(exec.id).catch(() => null);
    if (!member) return;
    if (isWhitelisted(member)) return;
    if (isAllowedByLists(member, state.antiserver.allowedRoles, state.antiserver.allowedMembers)) return;

    const tasks = [];
    if (oldGuild.name !== newGuild.name) tasks.push(newGuild.setName(oldGuild.name, 'Protect: Anti-Serv (name)'));
    if (oldGuild.iconURL({ size: 256 }) !== newGuild.iconURL({ size: 256 }) && oldGuild.icon) {
      tasks.push(newGuild.setIcon(oldGuild.iconURL({ extension: 'png', size: 256 }), 'Protect: Anti-Serv (icon)'));
    }
    if (oldGuild.bannerURL({ size: 512 }) !== newGuild.bannerURL({ size: 512 }) && oldGuild.banner) {
      tasks.push(newGuild.setBanner(oldGuild.bannerURL({ extension: 'png', size: 512 }), 'Protect: Anti-Serv (banner)'));
    }

    if (oldGuild.vanityURLCode && oldGuild.vanityURLCode !== newGuild.vanityURLCode && typeof newGuild.setVanityCode === 'function') {
      tasks.push(newGuild.setVanityCode(oldGuild.vanityURLCode, 'Protect: Anti-Serv (vanity)'));
    }

    await Promise.allSettled(tasks);
    await applySanctions(member, state.antiserver.sanctions, 'Protect: Anti-Serv');

    logAction(newGuild, 'ANTI_SERV', {
      executor: `${exec.tag} (${exec.id})`,
      changes: 'GuildUpdate'
    }, { moduleKey: 'antiserver' });
  }
};
