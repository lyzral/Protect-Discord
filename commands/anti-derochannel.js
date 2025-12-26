const { SlashCommandBuilder } = require('discord.js');
const { requireOwner } = require('./_shared');
const { getGuildState } = require('../utils/database');
const { moduleEmbed, moduleComponents } = require('../utils/panelUI');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('anti-derochannel')
    .setDescription('Configurer anti-derochannel'),
  async execute(interaction) {
    if (!await requireOwner(interaction)) return;
    const state = getGuildState(interaction.guild.id);
    await interaction.reply({ embeds: [moduleEmbed(state, 'antiderochannel')], components: moduleComponents('antiderochannel', state), ephemeral: true });
  }
};
