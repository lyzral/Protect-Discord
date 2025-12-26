const { SlashCommandBuilder } = require('discord.js');
const { requireOwner } = require('./_shared');
const { getGuildState } = require('../utils/database');
const { moduleEmbed, moduleComponents } = require('../utils/panelUI');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('anti-channel')
    .setDescription('Configurer anti-channel'),
  async execute(interaction) {
    if (!await requireOwner(interaction)) return;
    const state = getGuildState(interaction.guild.id);
    await interaction.reply({ embeds: [moduleEmbed(state, 'antichannel')], components: moduleComponents('antichannel', state), ephemeral: true });
  }
};
