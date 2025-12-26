const { SlashCommandBuilder, ChannelType } = require('discord.js');
const { requireOwner } = require('./_shared');
const { updateGuildState } = require('../utils/database');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('logs')
    .setDescription('Configurer les logs Protect')
    .addSubcommand(s => s.setName('mode').setDescription('Choisir le mode de logs')
      .addStringOption(o => o.setName('mode').setDescription('single ou perModule').setRequired(true)
        .addChoices({ name: 'single', value: 'single' }, { name: 'perModule', value: 'perModule' })))
    .addSubcommand(s => s.setName('set').setDescription('Définir le salon logs')
      .addChannelOption(o => o.setName('channel').setDescription('Salon logs').setRequired(false)
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)))
    .addSubcommand(s => s.setName('setmodule').setDescription('Définir le salon logs pour un module (mode perModule)')
      .addStringOption(o => o.setName('module').setDescription('ex: antispam, antilink...').setRequired(true))
      .addChannelOption(o => o.setName('channel').setDescription('Salon logs (vide = supprimer)').setRequired(false)
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))),
  async execute(interaction) {
    if (!await requireOwner(interaction)) return;
    const sub = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (sub === 'mode') {
      const mode = interaction.options.getString('mode', true);
      updateGuildState(guildId, (s) => { s.logs.mode = mode; });
      return interaction.reply({ content: `✅ Mode logs: **${mode}**`, ephemeral: true });
    }

    if (sub === 'set') {
      const ch = interaction.options.getChannel('channel', false);
      updateGuildState(guildId, (s) => { s.logs.channelId = ch ? ch.id : null; });
      return interaction.reply({ content: ch ? `✅ Logs (single) → ${ch}` : '✅ Logs (single) supprimé', ephemeral: true });
    }

    if (sub === 'setmodule') {
      const moduleKey = interaction.options.getString('module', true);
      const ch = interaction.options.getChannel('channel', false);
      updateGuildState(guildId, (s) => {
        if (!s.logs.perModule) s.logs.perModule = {};
        if (ch) s.logs.perModule[moduleKey] = ch.id;
        else delete s.logs.perModule[moduleKey];
      });
      return interaction.reply({ content: ch ? `✅ Logs **${moduleKey}** → ${ch}` : `✅ Logs **${moduleKey}** supprimé`, ephemeral: true });
    }
  }
};
