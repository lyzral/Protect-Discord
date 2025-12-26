const { SlashCommandBuilder } = require('discord.js');
const { requireOwner } = require('./_shared');
const { logAction } = require('../utils/logAction');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('edit')
    .setDescription('Modifier le bot')
    .addSubcommand(s => s.setName('set-name').setDescription('Changer le nom du bot')
      .addStringOption(o => o.setName('name').setDescription('Nouveau nom').setRequired(true)))
    .addSubcommand(s => s.setName('set-avatar').setDescription('Changer l\'avatar du bot (URL)')
      .addStringOption(o => o.setName('url').setDescription('URL image').setRequired(true)))
    .addSubcommand(s => s.setName('set-status').setDescription('Changer le statut/presence du bot')
      .addStringOption(o => o.setName('status').setDescription('online | idle | dnd | invisible').setRequired(true)
        .addChoices(
          { name: 'online', value: 'online' },
          { name: 'idle', value: 'idle' },
          { name: 'dnd', value: 'dnd' },
          { name: 'invisible', value: 'invisible' }
        ))
      .addStringOption(o => o.setName('activity').setDescription('Texte activité').setRequired(true))),
  async execute(interaction, client) {
    if (!await requireOwner(interaction)) return;
    const sub = interaction.options.getSubcommand();

    if (sub === 'set-name') {
      const name = interaction.options.getString('name', true);
      try {
        await client.user.setUsername(name);
        await interaction.reply({ content: `✅ Nom mis à jour : **${name}**`, ephemeral: true });
        if (interaction.guild) logAction(interaction.guild, 'BOT_EDIT', { field: 'name', value: name, by: interaction.user.tag });
      } catch {
        await interaction.reply({ content: '❌ Impossible de changer le nom (rate limit ou permissions).', ephemeral: true });
      }
      return;
    }

    if (sub === 'set-avatar') {
      const url = interaction.options.getString('url', true);
      try {
        await client.user.setAvatar(url);
        await interaction.reply({ content: '✅ Avatar mis à jour.', ephemeral: true });
        if (interaction.guild) logAction(interaction.guild, 'BOT_EDIT', { field: 'avatar', value: url, by: interaction.user.tag });
      } catch {
        await interaction.reply({ content: '❌ Impossible de changer l\'avatar (URL invalide ou permissions).', ephemeral: true });
      }
      return;
    }

    if (sub === 'set-status') {
      const status = interaction.options.getString('status', true);
      const activity = interaction.options.getString('activity', true);
      try {
        client.user.setPresence({ status, activities: [{ name: activity, type: 0 }] });
        await interaction.reply({ content: `✅ Statut mis à jour: **${status}** — ${activity}`, ephemeral: true });
        if (interaction.guild) logAction(interaction.guild, 'BOT_EDIT', { field: 'status', value: `${status} | ${activity}`, by: interaction.user.tag });
      } catch {
        await interaction.reply({ content: '❌ Impossible de changer la presence.', ephemeral: true });
      }
    }
  }
};
