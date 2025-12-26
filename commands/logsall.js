const { SlashCommandBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const { isOwner } = require('../utils/isOwner');
const { getGuildState, updateGuildState } = require('../utils/database');

const DEFAULT_CATEGORY_NAME = '📜・PROTECT LOGS';

const MODULES = [
  { key: 'antispam', label: 'anti-spam' },
  { key: 'antilink', label: 'anti-link' },
  { key: 'antiping', label: 'anti-ping' },
  { key: 'antibot', label: 'anti-bot' },
  { key: 'antichannel', label: 'anti-channel' },
  { key: 'antiderochannel', label: 'anti-dero-channel' },
  { key: 'antirole', label: 'anti-role' },
  { key: 'antiderorole', label: 'anti-dero-role' },
  { key: 'antiban', label: 'anti-ban' },
  { key: 'antikick', label: 'anti-kick' },
  { key: 'antiwebhook', label: 'anti-webhook' },
  { key: 'antito', label: 'anti-to' },
  { key: 'antiserver', label: 'anti-serv' },
];

function channelNameFor(label) {

  return `logs-${label}`.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/--+/g, '-');
}

async function ensureCategory(guild, categoryName) {
  const existing = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildCategory && c.name === categoryName
  );
  if (existing) return existing;

  return await guild.channels.create({
    name: categoryName,
    type: ChannelType.GuildCategory,
    reason: 'Protect: create logs category'
  });
}

async function createAll(interaction, categoryName) {
  const guild = interaction.guild;
  const category = await ensureCategory(guild, categoryName);

  const perModule = {};

  for (const m of MODULES) {
    const name = channelNameFor(m.label);

    let ch = guild.channels.cache.find(
      (c) => c.type === ChannelType.GuildText && c.parentId === category.id && c.name === name
    );

    if (!ch) {
      ch = await guild.channels.create({
        name,
        type: ChannelType.GuildText,
        parent: category.id,
        topic: `Protect logs for ${m.key}`,
        reason: 'Protect: create logs channel'
      });
    }

    perModule[m.key] = ch.id;
  }

  updateGuildState(guild.id, (s) => {
    if (!s.logs) s.logs = { mode: 'perModule', channelId: null, perModule: {}, categoryId: null };
    s.logs.mode = 'perModule';
    s.logs.channelId = null;
    s.logs.perModule = { ...(s.logs.perModule || {}), ...perModule };
    s.logs.categoryId = category.id;
  });

  return interaction.editReply({
    content:
      `✅ Logs créés et reliés.
` +
      `• Catégorie: **${category.name}**
` +
      `• Mode: **perModule**
` +
      `• Modules: **${MODULES.length}**`
  });
}

async function deleteAll(interaction, categoryName) {
  const guild = interaction.guild;
  const state = getGuildState(guild.id);

  const catId = state.logs?.categoryId;
  const category =
    (catId && guild.channels.cache.get(catId)) ||
    guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name === categoryName);

  if (!category) {
    updateGuildState(guild.id, (s) => {
      if (!s.logs) s.logs = { mode: 'single', channelId: null, perModule: {}, categoryId: null };
      s.logs.perModule = {};
      s.logs.categoryId = null;
    });
    return interaction.editReply({ content: 'ℹ️ Aucune catégorie de logs trouvée (state nettoyé).' });
  }

  const children = guild.channels.cache.filter((c) => c.parentId === category.id);
  for (const ch of children.values()) {
    await ch.delete('Protect: delete logs channel').catch(() => {});
  }
  await category.delete('Protect: delete logs category').catch(() => {});

  updateGuildState(guild.id, (s) => {
    if (!s.logs) s.logs = { mode: 'single', channelId: null, perModule: {}, categoryId: null };
    s.logs.perModule = {};
    s.logs.categoryId = null;

  });

  return interaction.editReply({ content: '✅ Logs supprimés + state nettoyé.' });
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('logsall')
    .setDescription('Crée/Supprime tous les salons de logs PROTECT et les relie aux modules')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addStringOption((o) =>
      o
        .setName('action')
        .setDescription('Action à effectuer')
        .setRequired(true)
        .addChoices(
          { name: 'Créer', value: 'CREATE' },
          { name: 'Supprimer', value: 'DELETE' }
        )
    )
    .addStringOption((o) =>
      o
        .setName('categorie')
        .setDescription('Nom de la catégorie à créer/viser')
        .setRequired(false)
    ),

  async execute(interaction) {
    if (!interaction.inGuild()) {
      return interaction.reply({ content: '❌ Utilisable uniquement dans un serveur.', ephemeral: true });
    }

    if (!isOwner(interaction.user.id)) {
      return interaction.reply({ content: '❌ Permission refusée.', ephemeral: true });
    }

    await interaction.deferReply({ ephemeral: true });

    const action = interaction.options.getString('action');
    const categoryName = interaction.options.getString('categorie') || DEFAULT_CATEGORY_NAME;

    if (action === 'CREATE') return createAll(interaction, categoryName);
    if (action === 'DELETE') return deleteAll(interaction, categoryName);

    return interaction.editReply({ content: '❌ Action invalide.' });
  }
};
