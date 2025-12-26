const { SlashCommandBuilder } = require('discord.js');
const { requireOwner } = require('./_shared');
const { getGuildState } = require('../utils/database');
const { moduleEmbed, moduleComponents } = require('../utils/panelUI');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('anti-bot')
    .setDescription('Configurer anti-bot'),
  async execute(interaction) {
    if (!await requireOwner(interaction)) return;
    const state = getGuildState(interaction.guild.id);
    await interaction.reply({ embeds: [moduleEmbed(state, 'antibot')], components: moduleComponents('antibot', state), ephemeral: true });
  }
};
