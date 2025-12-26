const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { requireOwner } = require('./_shared');
const { getOwners } = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('ownerlist')
    .setDescription('Afficher la liste des owners'),

  async execute(interaction) {
    if (!await requireOwner(interaction)) return;

    const owners = getOwners();
    const desc = owners.length
      ? owners.map(id => `• <@${id}> \`${id}\``).join('\n')
      : '—';

    const embed = new EmbedBuilder()
      .setColor(0x111111)
      .setTitle('👑 Owner list')
      .setDescription(desc);

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }
};
