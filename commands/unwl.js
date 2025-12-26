const { SlashCommandBuilder } = require('discord.js');
const { requireOwner } = require('./_shared');
const { updateGuildState } = require('../utils/database');
const { logAction } = require('../utils/logAction');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unwl')
    .setDescription('Retirer rôle ou membre de la whitelist')
    .addSubcommand(s => s.setName('role').setDescription('Retirer un rôle')
      .addRoleOption(o => o.setName('role').setDescription('Rôle').setRequired(true)))
    .addSubcommand(s => s.setName('membre').setDescription('Retirer un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))),
  async execute(interaction) {
    if (!await requireOwner(interaction)) return;
    const sub = interaction.options.getSubcommand();
    if (sub === 'role') {
      const role = interaction.options.getRole('role', true);
      updateGuildState(interaction.guild.id, (s) => {
        s.whitelist.roles = s.whitelist.roles.filter(id => id !== role.id);
      });
      await interaction.reply({ content: `✅ Rôle retiré de la whitelist : <@&${role.id}>`, ephemeral: true });
      if (interaction.guild) logAction(interaction.guild, 'WHITELIST_UPDATE', { type: 'role', action: 'remove', id: role.id, by: interaction.user.tag });
    } else {
      const user = interaction.options.getUser('membre', true);
      updateGuildState(interaction.guild.id, (s) => {
        s.whitelist.members = s.whitelist.members.filter(id => id !== user.id);
      });
      await interaction.reply({ content: `✅ Membre retiré de la whitelist : <@${user.id}>`, ephemeral: true });
      if (interaction.guild) logAction(interaction.guild, 'WHITELIST_UPDATE', { type: 'member', action: 'remove', id: user.id, by: interaction.user.tag });
    }
  }
};
