const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { isOwner } = require('../utils/isOwner');
const { updateGuildState, getGuildState } = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('antiwebhook')
    .setDescription('Protection: empêche la création de webhooks (sauf owners/sys/whitelist)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addBooleanOption(o => o.setName('enable').setDescription('Activer/Désactiver').setRequired(true))
    .addBooleanOption(o => o.setName('derank').setDescription('Derank').setRequired(false))
    .addBooleanOption(o => o.setName('kick').setDescription('Kick').setRequired(false))
    .addBooleanOption(o => o.setName('ban').setDescription('Ban').setRequired(false))
    .addIntegerOption(o => o.setName('timeout').setDescription('Timeout en secondes (0 = off)').setMinValue(0).setRequired(false)),

  async execute(interaction) {
    if (!interaction.inGuild()) return interaction.reply({ content: '❌ Serveur uniquement.', ephemeral: true });
    if (!isOwner(interaction.user.id)) return interaction.reply({ content: '❌ Permission refusée.', ephemeral: true });

    const enable = interaction.options.getBoolean('enable');
    const derank = interaction.options.getBoolean('derank');
    const kick = interaction.options.getBoolean('kick');
    const ban = interaction.options.getBoolean('ban');
    const timeout = interaction.options.getInteger('timeout');

    updateGuildState(interaction.guild.id, s => {
      if (!s.antiwebhook) s.antiwebhook = { enabled: false, allowedRoles: [], allowedMembers: [], sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: false } };
      s.antiwebhook.enabled = enable;

      if (derank != null) s.antiwebhook.sanctions.derank = derank;
      if (kick != null) s.antiwebhook.sanctions.kick = kick;
      if (ban != null) s.antiwebhook.sanctions.ban = ban;
      if (timeout != null) {
        s.antiwebhook.sanctions.timeout.enabled = timeout > 0;
        s.antiwebhook.sanctions.timeout.durationSec = Math.max(0, timeout);
      }
    });

    const st = getGuildState(interaction.guild.id).antiwebhook;
    return interaction.reply({ content: `✅ antiWebhook: **${st.enabled ? 'ON' : 'OFF'}**`, ephemeral: true });
  }
};
