const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { requireOwner } = require('./_shared');
const { getGuildState } = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('whitelist')
    .setDescription('Afficher la whitelist'),

  async execute(interaction) {
    if (!await requireOwner(interaction)) return;

    const state = getGuildState(interaction.guild.id);
    const roles = state?.whitelist?.roles || [];
    const members = state?.whitelist?.members || [];

    const rolesTxt = roles.length ? roles.map(id => `<@&${id}>`).join(' ') : '—';
    const membersTxt = members.length ? members.map(id => `<@${id}>`).join(' ') : '—';

    const embed = new EmbedBuilder()
      .setColor(0x111111)
      .setTitle('✅ Whitelist')
      .addFields(
        { name: 'Rôles', value: rolesTxt, inline: false },
        { name: 'Membres', value: membersTxt, inline: false }
      );

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
};
