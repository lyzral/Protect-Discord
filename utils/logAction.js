const { EmbedBuilder, ChannelType } = require('discord.js');
const { getGuildState } = require('./database');

async function logAction(guild, actionType, payload = {}, opts = {}) {
  if (!guild) return;
  const state = getGuildState(guild.id);
  if (!state.logs?.enabled) return;
  if (opts?.suppress) return;

  const moduleKey = opts?.moduleKey || null;

  let channelId = null;
  if (state.logs.mode === 'single') channelId = state.logs.channelId;
  else if (state.logs.mode === 'perModule' && moduleKey) channelId = state.logs.perModule?.[moduleKey] || null; 

  if (!channelId) return;
  const channel = guild.channels.cache.get(channelId) || null;
  if (!channel || channel.type !== ChannelType.GuildText) return;

  const embed = new EmbedBuilder()
    .setColor(0x111111)
    .setTitle(`🛡️ ${actionType}`)
    .setTimestamp(new Date());

  for (const [k, v] of Object.entries(payload)) {
    const value = (v === null || v === undefined) ? '—' : String(v).slice(0, 1024);
    embed.addFields({ name: k, value });
  }

  try { await channel.send({ embeds: [embed] }); } catch {}
}

module.exports = { logAction };
