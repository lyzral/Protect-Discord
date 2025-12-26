const { getGuildState } = require('./database');
const { isOwner } = require('./isOwner');

function isWhitelisted(member) {
  if (!member) return false;

  if (member.guild?.ownerId && member.id === member.guild.ownerId) return true;
  if (isOwner(member.id)) return true;
  const state = getGuildState(member.guild.id);
  if (state.whitelist.members.includes(member.id)) return true;
  const roleIds = member.roles?.cache?.map(r => r.id) ?? [];
  return roleIds.some(id => state.whitelist.roles.includes(id));
}

function isAllowedByLists(member, allowedRoles = [], allowedMembers = []) {
  if (!member) return false;

  if (member.guild?.ownerId && member.id === member.guild.ownerId) return true;
  if (isWhitelisted(member)) return true;
  if (allowedMembers.includes(member.id)) return true;
  const roleIds = member.roles?.cache?.map(r => r.id) ?? [];
  return roleIds.some(id => allowedRoles.includes(id));
}

module.exports = { isWhitelisted, isAllowedByLists };
