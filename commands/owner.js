const { SlashCommandBuilder } = require('discord.js');
const { requireSys } = require('./_shared');
const { getOwners, setOwners } = require('../utils/database');
const { logAction } = require('../utils/logAction');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('owner')
    .setDescription('Ajouter un owner (SYS only)')
    .addUserOption(o => o.setName('membre').setDescription('Membre à ajouter').setRequired(true)),
  async execute(interaction) {
    if (!await requireSys(interaction)) return;
    const user = interaction.options.getUser('membre', true);
    const owners = getOwners();
    if (!owners.includes(user.id)) owners.push(user.id);
    setOwners(owners);

    await interaction.reply({ content: `✅ **${user.tag}** est maintenant owner.`, ephemeral: true });
    if (interaction.guild) logAction(interaction.guild, 'OWNER_ADD', { user: user.tag, id: user.id, by: interaction.user.tag });
  }
};
