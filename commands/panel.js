const { SlashCommandBuilder } = require('discord.js');
const { requireOwner } = require('./_shared');
const { homeEmbed, homeComponents } = require('../utils/panelUI');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('panel')
    .setDescription('Panneau de configuration Protect'),
  async execute(interaction) {
    if (!await requireOwner(interaction)) return;
    await interaction.reply({ embeds: [homeEmbed()], components: homeComponents(), ephemeral: true });
  }
};
