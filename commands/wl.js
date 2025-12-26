const { SlashCommandBuilder } = require('discord.js');
const { requireOwner } = require('./_shared');
const { updateGuildState } = require('../utils/database');
const { logAction } = require('../utils/logAction');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('wl')
    .setDescription('Ajouter rôle ou membre en whitelist')
    .addSubcommand(s => s.setName('role').setDescription('Whitelist un rôle')
      .addRoleOption(o => o.setName('role').setDescription('Rôle').setRequired(true)))
    .addSubcommand(s => s.setName('membre').setDescription('Whitelist un membre')
      .addUserOption(o => o.setName('membre').setDescription('Membre').setRequired(true))),
  async execute(interaction) {
    if (!await requireOwner(interaction)) return;
    const sub = interaction.options.getSubcommand();
    if (sub === 'role') {
      const role = interaction.options.getRole('role', true);
      updateGuildState(interaction.guild.id, (s) => {
        if (!s.whitelist.roles.includes(role.id)) s.whitelist.roles.push(role.id);
      });
      await interaction.reply({ content: `✅ Rôle whitelisted : <@&${role.id}>`, ephemeral: true });
      if (interaction.guild) logAction(interaction.guild, 'WHITELIST_UPDATE', { type: 'role', id: role.id, by: interaction.user.tag });
    } else {
      const user = interaction.options.getUser('membre', true);
      updateGuildState(interaction.guild.id, (s) => {
        if (!s.whitelist.members.includes(user.id)) s.whitelist.members.push(user.id);
      });
      await interaction.reply({ content: `✅ Membre whitelisted : <@${user.id}>`, ephemeral: true });
      if (interaction.guild) logAction(interaction.guild, 'WHITELIST_UPDATE', { type: 'member', id: user.id, by: interaction.user.tag });
    }
  }
};
