const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  UserSelectMenuBuilder,
  ChannelType
} = require('discord.js');

const MODULES = [
  { key: 'antispam', label: '💬・Anti-Spam' },
  { key: 'antilink', label: '🔗・Anti-Link' },
  { key: 'antiping', label: '📣・Anti-Ping' },
  { key: 'antibot', label: '🤖・Anti-Bot' },
  { key: 'antichannel', label: '📁・Anti-Channel' },
  { key: 'antiderochannel', label: '🔒・Anti-DeroChannel' },
  { key: 'antirole', label: '🧩・Anti-Role' },
  { key: 'antiderorole', label: '🛑・Anti-DeroRole' },
  { key: 'antiban', label: '🔨・Anti-Ban' },
  { key: 'antikick', label: '👢・Anti-Kick' },
  { key: 'antiwebhook', label: '🪝・Anti-Webhook' },
  { key: 'antito', label: '⏱️・Anti-TO' },
  { key: 'antiserver', label: '⚙️・Anti-Serv' }
];

function moduleLabel(key) {
  return MODULES.find(m => m.key === key)?.label || key;
}

function listOrDash(arr, fn) {
  if (!arr || arr.length === 0) return '—';
  return arr.map(fn).join(', ');
}

function sanctionsLine(s) {
  const parts = [];
  if (s?.timeout?.enabled) parts.push(`Timeout ${s.timeout.durationSec} s`);
  if (s?.derank) parts.push('Dérank');
  if (s?.kick) parts.push('Kick');
  if (s?.ban) parts.push('Ban');
  return parts.length ? parts.join(' + ') : '—';
}

function homeEmbed() {
  return new EmbedBuilder()
    .setColor(0x111111)
    .setTitle('🛡️ Protect — Panel')
    .setDescription('Sélectionne un module pour configurer la sécurité.');
}

function homeComponents() {
  const menu = new StringSelectMenuBuilder()
    .setCustomId('protect:panel:select')
    .setPlaceholder('Sélectionne un module…')
    .addOptions(MODULES.map(m => ({ label: m.label, value: m.key })));
  return [new ActionRowBuilder().addComponents(menu)];
}

function moduleEmbed(state, moduleKey) {
  const m = state[moduleKey];
  const e = new EmbedBuilder()
    .setColor(0x111111)
    .setTitle(`🛡️ ${moduleLabel(moduleKey)}`)
    .setDescription(`Statut: **${m.enabled ? 'ON' : 'OFF'}**`);

  if (moduleKey === 'antispam') {
    e.addFields(
      { name: 'Règle', value: `**${m.base.limit}** msg / **${m.base.windowSec}s**`, inline: true },
      { name: 'Sanctions', value: sanctionsLine(m.sanctions), inline: true },
      { name: 'Bypass rôles', value: listOrDash(m.allowedRoles ?? m.bypassRoles, id => `<@&${id}>`), inline: false },
      { name: 'Bypass membres', value: listOrDash(m.allowedMembers ?? m.bypassMembers, id => `<@${id}>`), inline: false }
    );
  } else if (moduleKey === 'antiping') {
    e.addFields(
      { name: 'Règle', value: `**${m.base.limit}** ping / **${m.base.windowSec}s**`, inline: true },
      { name: 'Sanctions', value: sanctionsLine(m.sanctions), inline: true },
      { name: 'Autorisé rôles', value: listOrDash(m.allowedRoles, id => `<@&${id}>`), inline: false },
      { name: 'Autorisé membres', value: listOrDash(m.allowedMembers, id => `<@${id}>`), inline: false }
    );
  } else if (moduleKey === 'antilink') {
    e.addFields(
      { name: 'Sanctions', value: sanctionsLine(m.sanctions), inline: true },
      { name: 'Salons autorisés', value: listOrDash(m.allowedChannels, id => `<#${id}>`), inline: false },
      { name: 'Autorisé rôles', value: listOrDash(m.allowedRoles, id => `<@&${id}>`), inline: false },
      { name: 'Autorisé membres', value: listOrDash(m.allowedMembers, id => `<@${id}>`), inline: false }
    );
  } else if (moduleKey === 'antiban' || moduleKey === 'antikick') {
    e.addFields(
      { name: 'Règle', value: `**${m.base.limit}** / **${m.base.windowSec}s**`, inline: true },
      { name: 'Sanctions', value: sanctionsLine(m.sanctions), inline: true },
      { name: 'Autorisé rôles', value: listOrDash(m.allowedRoles, id => `<@&${id}>`), inline: false },
      { name: 'Autorisé membres', value: listOrDash(m.allowedMembers, id => `<@${id}>`), inline: false }
    );
    
  if (moduleKey === 'antito') {
    e.addFields(
      { name: 'Limite (base)', value: `${m.base?.limit || 1} / ${(m.base?.windowSec || 200)}s`, inline: true },
      { name: 'Auto-Undo', value: m.autoUnTimeout ? 'ON' : 'OFF', inline: true }
    );
  }

if (moduleKey === 'antiban') e.addFields({ name: 'Auto-unban', value: m.autoUnban ? 'ON' : 'OFF', inline: true });
  } else {

    e.addFields(
      { name: 'Sanctions', value: sanctionsLine(m.sanctions), inline: true },
      { name: 'Autorisé rôles', value: listOrDash(m.allowedRoles, id => `<@&${id}>`), inline: false },
      { name: 'Autorisé membres', value: listOrDash(m.allowedMembers, id => `<@${id}>`), inline: false }
    );
  }

  const logCh = state.logs.mode === 'single'
    ? state.logs.channelId
    : (state.logs.perModule[moduleKey] || null);
  e.addFields({ name: 'Logs', value: logCh ? `<#${logCh}>` : '—', inline: true });

  return e;
}

function moduleComponents(moduleKey, state) {
  const rows = [];
  rows.push(
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`protect:mod:${moduleKey}:toggle`).setLabel(state[moduleKey].enabled ? 'Désactiver' : 'Activer').setStyle(state[moduleKey].enabled ? ButtonStyle.Danger : ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`protect:mod:${moduleKey}:sanctions`).setLabel('Sanctions').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`protect:mod:${moduleKey}:allow`).setLabel('Autorisations').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`protect:mod:${moduleKey}:logs`).setLabel('Logs').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId('protect:panel:back').setLabel('Retour').setStyle(ButtonStyle.Secondary)
    )
  );

  if (['antispam','antiping','antiban','antikick','antito'].includes(moduleKey)) {
    rows.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`protect:mod:${moduleKey}:limits`).setLabel('Limiter base').setStyle(ButtonStyle.Primary)
      )
    );
  }

  if (moduleKey === 'antilink') {
    rows.push(
      new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
          .setCustomId(`protect:mod:${moduleKey}:allowedChannels`)
          .setPlaceholder('Salons autorisés')
          .setMinValues(0)
          .setMaxValues(25)
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      )
    );
  }

  return rows;
}

function allowComponents(moduleKey, state) {
  const m = state?.[moduleKey] || {};
  const allowedRoles = m.allowedRoles ?? m.bypassRoles ?? [];
  const allowedMembers = m.allowedMembers ?? m.bypassMembers ?? [];

  const roleMenu = new RoleSelectMenuBuilder()
    .setCustomId(`protect:mod:${moduleKey}:allowedRoles`)
    .setPlaceholder('Rôles autorisés')
    .setMinValues(0)
    .setMaxValues(25);

  const userMenu = new UserSelectMenuBuilder()
    .setCustomId(`protect:mod:${moduleKey}:allowedMembers`)
    .setPlaceholder('Membres autorisés')
    .setMinValues(0)
    .setMaxValues(25);

  if (Array.isArray(allowedRoles) && allowedRoles.length) roleMenu.setDefaultRoles(allowedRoles.slice(0, 25));
  if (Array.isArray(allowedMembers) && allowedMembers.length) userMenu.setDefaultUsers(allowedMembers.slice(0, 25));

  return [
    new ActionRowBuilder().addComponents(roleMenu),
    new ActionRowBuilder().addComponents(userMenu),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`protect:allow:clearRoles:${moduleKey}`).setLabel('Retirer rôles').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`protect:allow:clearMembers:${moduleKey}`).setLabel('Retirer membres').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`protect:mod:${moduleKey}:allow:back`).setLabel('Retour module').setStyle(ButtonStyle.Secondary)
    )
  ];
}

function logsComponents(moduleKey) {
  return [
    new ActionRowBuilder().addComponents(
      new ChannelSelectMenuBuilder()
        .setCustomId(`protect:logs:set:${moduleKey}`)
        .setPlaceholder('Choisir salon logs pour ce module')
        .setMinValues(0)
        .setMaxValues(1)
        .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('protect:logs:mode:single').setLabel('Mode: logs unique').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('protect:logs:mode:perModule').setLabel('Mode: 1 salon/module').setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`protect:logs:clear:${moduleKey}`).setLabel('Retirer salon').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`protect:mod:${moduleKey}:logs:back`).setLabel('Retour module').setStyle(ButtonStyle.Secondary)
    )
  ];
}

module.exports = {
  MODULES,
  moduleLabel,
  homeEmbed,
  homeComponents,
  moduleEmbed,
  moduleComponents,
  allowComponents,
  logsComponents
};
