const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { isOwner } = require('../utils/isOwner');
const { updateGuildState, getGuildState } = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('antito')
    .setDescription('Protection: limite les exclusions temporaires (timeouts) sur une durée')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addBooleanOption(o => o.setName('enable').setDescription('Activer/Désactiver').setRequired(true))
    .addIntegerOption(o => o.setName('limit').setDescription('Nb max de timeouts dans la fenêtre').setMinValue(1).setRequired(false))
    .addIntegerOption(o => o.setName('window').setDescription('Fenêtre en secondes').setMinValue(1).setRequired(false))
    .addBooleanOption(o => o.setName('autoundo').setDescription('Annule le timeout quand la limite est dépassée').setRequired(false))
    .addBooleanOption(o => o.setName('derank').setDescription('Derank').setRequired(false))
    .addBooleanOption(o => o.setName('kick').setDescription('Kick').setRequired(false))
    .addBooleanOption(o => o.setName('ban').setDescription('Ban').setRequired(false))
    .addIntegerOption(o => o.setName('timeout').setDescription('Timeout sanction en secondes (0 = off)').setMinValue(0).setRequired(false)),

  async execute(interaction) {
    if (!interaction.inGuild()) return interaction.reply({ content: '❌ Serveur uniquement.', ephemeral: true });
    if (!isOwner(interaction.user.id)) return interaction.reply({ content: '❌ Permission refusée.', ephemeral: true });

    const enable = interaction.options.getBoolean('enable');
    const limit = interaction.options.getInteger('limit');
    const windowSec = interaction.options.getInteger('window');
    const autoUndo = interaction.options.getBoolean('autoundo');

    const derank = interaction.options.getBoolean('derank');
    const kick = interaction.options.getBoolean('kick');
    const ban = interaction.options.getBoolean('ban');
    const timeout = interaction.options.getInteger('timeout');

    updateGuildState(interaction.guild.id, s => {
      if (!s.antito) s.antito = { enabled: false, allowedRoles: [], allowedMembers: [], base: { limit: 1, windowSec: 200 }, perRole: {}, perMember: {}, autoUnTimeout: true, sanctions: { timeout: { enabled: false, durationSec: 0 }, derank: true, kick: false, ban: false } };
      s.antito.enabled = enable;

      if (limit != null) s.antito.base.limit = Math.max(1, limit);
      if (windowSec != null) s.antito.base.windowSec = Math.max(1, windowSec);
      if (autoUndo != null) s.antito.autoUnTimeout = autoUndo;

      if (derank != null) s.antito.sanctions.derank = derank;
      if (kick != null) s.antito.sanctions.kick = kick;
      if (ban != null) s.antito.sanctions.ban = ban;
      if (timeout != null) {
        s.antito.sanctions.timeout.enabled = timeout > 0;
        s.antito.sanctions.timeout.durationSec = Math.max(0, timeout);
      }
    });

    const st = getGuildState(interaction.guild.id).antito;
    return interaction.reply({ content: `✅ antiTO: **${st.enabled ? 'ON' : 'OFF'}** • limit=${st.base.limit}/${st.base.windowSec}s • autoUndo=${st.autoUnTimeout ? 'ON' : 'OFF'}`, ephemeral: true });
  }
};
