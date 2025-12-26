const {
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  EmbedBuilder
} = require('discord.js');

const { applyHardLock } = require('../utils/hardLock');
const { isOwner } = require('../utils/isOwner');
const { getGuildState, updateGuildState } = require('../utils/database');
const { logAction } = require('../utils/logAction');
const {
  homeEmbed,
  homeComponents,
  moduleEmbed,
  moduleComponents,
  allowComponents,
  logsComponents,
  moduleLabel
} = require('../utils/panelUI');

function deny(interaction) {
  return interaction.reply({ content: '❌ Permission refusée.', ephemeral: true });
}

function parseBool(v, fallback = false) {
  if (v == null) return fallback;
  const s = String(v).trim().toLowerCase();
  if (['1', 'true', 'yes', 'y', 'oui', 'on'].includes(s)) return true;
  if (['0', 'false', 'no', 'n', 'non', 'off'].includes(s)) return false;
  return fallback;
}

async function showHome(interaction) {
  const payload = { embeds: [homeEmbed()], components: homeComponents() };
  if (interaction.deferred) return interaction.editReply(payload);
  return interaction.update(payload);
}

async function showModule(interaction, moduleKey) {
  const state = getGuildState(interaction.guild.id);
  const payload = { embeds: [moduleEmbed(state, moduleKey)], components: moduleComponents(moduleKey, state) };
  if (interaction.deferred) return interaction.editReply(payload);
  return interaction.update(payload);
}

function helpProtectionEmbed() {
  return new EmbedBuilder()
    .setTitle('🛡️ Aide — Protection')
    .setDescription('Commandes de protection disponibles et leur fonctionnalité :')
    .addFields(
      { name: '/anti-spam', value: 'Limite les messages sur une durée + sanction.', inline: false },
      { name: '/anti-link', value: 'Bloque les liens selon salons/whitelist + sanction.', inline: false },
      { name: '/anti-ping', value: 'Limite @everyone/@here sur une durée + sanction.', inline: false },
      { name: '/anti-bot', value: 'Empêche l’ajout de bots + sanction de l’ajouteur.', inline: false },
      { name: '/anti-channel', value: 'Bloque création, suppression et déplacement de salons hors whitelist.', inline: false },
      { name: '/anti-derochannel', value: 'Bloque permissions/rename/webhooks hors whitelist.', inline: false },
      { name: '/anti-role', value: 'Bloque création, suppression et déplacement de rôles hors whitelist.', inline: false },
      { name: '/anti-derorole', value: 'Bloque permissions/rename hors whitelist.', inline: false },
      { name: '/anti-ban', value: 'Limite bans sur une durée + sanction.', inline: false },
      { name: '/anti-kick', value: 'Limite kicks sur une durée + sanction.', inline: false },
      { name: '/antiwebhook', value: 'Empêche la création de webhooks (sauf whitelist) + sanction.', inline: false },
      { name: '/antito', value: 'Limite les timeouts sur une durée + sanction (+ auto-undo optionnel).', inline: false },
      { name: '/anti-serv', value: 'Bloque les modifications du serveur hors whitelist.', inline: false }
    );
}

function helpBotEmbed() {
  return new EmbedBuilder()
    .setTitle('🤖 Aide — Bot')
    .setDescription('Commandes liées à la gestion du bot :')
    .addFields(
      { name: '/panel', value: 'Panel de configuration des protections.', inline: false },
      { name: '/logs', value: 'Configure les logs, global ou par module.', inline: false },
      { name: '/logsall', value: 'Crée ou supprime une catégorie et un salon de logs pour chaque protection.', inline: false },
      { name: '/wl', value: 'Ajoute à la whitelist pour bypass les protections.', inline: false },
      { name: '/unwl', value: 'Retire de la whitelist.', inline: false },
      { name: '/whitelist', value: 'Affiche la whitelist actuelle (rôles + membres).', inline: false },
      { name: '/owner', value: 'Ajoute un owner du bot.', inline: false },
      { name: '/unowner', value: 'Retire un owner du bot.', inline: false },
      { name: '/ownerlist', value: 'Affiche la liste des owners.', inline: false },
      { name: '/edit', value: 'Modifie avatar/banner/nom/statut du bot.', inline: false }
    );
}

module.exports = {
  name: 'interactionCreate',
  async execute(client, interaction) {
    try {
      if (!interaction.inGuild()) return;

      if (interaction.isChatInputCommand()) {
        const cmd = client.commands?.get(interaction.commandName);
        if (!cmd) return interaction.reply({ content: '❌ Commande introuvable.', ephemeral: true });

        try {
          await cmd.execute(interaction, client);
        } catch (err) {
          console.error('CMD ERROR:', err);
          try {
            if (interaction.deferred || interaction.replied) {
              await interaction.followUp({ content: '❌ Erreur interne.', ephemeral: true });
            } else {
              await interaction.reply({ content: '❌ Erreur interne.', ephemeral: true });
            }
          } catch {}
        }
        return;
      }

      if (
        !interaction.isButton() &&
        !interaction.isStringSelectMenu() &&
        !interaction.isChannelSelectMenu() &&
        !interaction.isRoleSelectMenu() &&
        !interaction.isUserSelectMenu() &&
        !interaction.isModalSubmit()
      ) return;

      if (interaction.isStringSelectMenu() && interaction.customId === 'help:menu') {
        try {
          await interaction.deferUpdate();
          const value = interaction.values?.[0];
          const embed = value === 'protection' ? helpProtectionEmbed() : helpBotEmbed();
          await interaction.editReply({ embeds: [embed] });
        } catch (e) {
          console.error('HELP MENU ERROR:', e);
        }
        return;
      }

      if (!isOwner(interaction.user.id)) return deny(interaction);

      const guildId = interaction.guild.id;

      if (interaction.isStringSelectMenu() && interaction.customId === 'protect:panel:select') {
        const moduleKey = interaction.values[0];
        const state = getGuildState(guildId);
        return interaction.update({ embeds: [moduleEmbed(state, moduleKey)], components: moduleComponents(moduleKey, state) });
      }

      if (interaction.isButton() && interaction.customId === 'protect:panel:back') {
        return showHome(interaction);
      }

      if (interaction.isRoleSelectMenu() && interaction.customId.startsWith('protect:mod:') && interaction.customId.endsWith(':allowedRoles')) {
        const moduleKey = interaction.customId.split(':')[2];
        updateGuildState(guildId, (s) => {
          s[moduleKey].allowedRoles = interaction.values;
          if (Array.isArray(s[moduleKey].bypassRoles)) s[moduleKey].bypassRoles = interaction.values;
        });
        return showModule(interaction, moduleKey);
      }

      if (interaction.isUserSelectMenu() && interaction.customId.startsWith('protect:mod:') && interaction.customId.endsWith(':allowedMembers')) {
        const moduleKey = interaction.customId.split(':')[2];
        updateGuildState(guildId, (s) => {
          s[moduleKey].allowedMembers = interaction.values;
          if (Array.isArray(s[moduleKey].bypassMembers)) s[moduleKey].bypassMembers = interaction.values;
        });
        return showModule(interaction, moduleKey);
      }

      if (interaction.isChannelSelectMenu() && interaction.customId.startsWith('protect:mod:') && interaction.customId.endsWith(':allowedChannels')) {
        const moduleKey = interaction.customId.split(':')[2];
        updateGuildState(guildId, (s) => { s[moduleKey].allowedChannels = interaction.values; });
        return showModule(interaction, moduleKey);
      }

      if (interaction.isChannelSelectMenu() && interaction.customId.startsWith('protect:logs:set:')) {
        const moduleKey = interaction.customId.split(':')[3];
        const channelId = interaction.values[0] || null;
        updateGuildState(guildId, (s) => {
          if (s.logs.mode === 'single') s.logs.channelId = channelId;
          else {
            if (channelId) s.logs.perModule[moduleKey] = channelId;
            else delete s.logs.perModule[moduleKey];
          }
        });
        return showModule(interaction, moduleKey);
      }

      if (interaction.isButton() && interaction.customId === 'protect:logs:mode:single') {
        updateGuildState(guildId, (s) => { s.logs.mode = 'single'; });
        return interaction.reply({ content: '✅ Mode logs: salon unique', ephemeral: true });
      }

      if (interaction.isButton() && interaction.customId === 'protect:logs:mode:perModule') {
        updateGuildState(guildId, (s) => { s.logs.mode = 'perModule'; });
        return interaction.reply({ content: '✅ Mode logs: 1 salon par module', ephemeral: true });
      }

      if (interaction.isButton() && interaction.customId.startsWith('protect:logs:clear:')) {
        const moduleKey = interaction.customId.split(':')[3];

        updateGuildState(guildId, (s) => {
          if (s.logs.mode === 'single') s.logs.channelId = null;
          else delete s.logs.perModule[moduleKey];
        });

        const state = getGuildState(guildId);
        await interaction.update({
          embeds: [moduleEmbed(state, moduleKey)],
          components: moduleComponents(moduleKey, state),
        });

        try { await interaction.followUp({ content: '✅ Salon de logs retiré', ephemeral: true }); } catch {}
        return;
      }

      if (interaction.isButton() && interaction.customId.startsWith('protect:allow:clearRoles:')) {
        const moduleKey = interaction.customId.split(':')[3];
        updateGuildState(guildId, (s) => {
          if (s[moduleKey]) {
            s[moduleKey].allowedRoles = [];
            if (Array.isArray(s[moduleKey].bypassRoles)) s[moduleKey].bypassRoles = [];
          }
        });
        return showModule(interaction, moduleKey);
      }

      if (interaction.isButton() && interaction.customId.startsWith('protect:allow:clearMembers:')) {
        const moduleKey = interaction.customId.split(':')[3];
        updateGuildState(guildId, (s) => {
          if (s[moduleKey]) {
            s[moduleKey].allowedMembers = [];
            if (Array.isArray(s[moduleKey].bypassMembers)) s[moduleKey].bypassMembers = [];
          }
        });
        return showModule(interaction, moduleKey);
      }

      if (interaction.isButton() && interaction.customId.startsWith('protect:mod:')) {
        const [, , moduleKey, action, extra] = interaction.customId.split(':');

        if (action === 'allow' && extra === 'back') return showModule(interaction, moduleKey);
        if (action === 'logs' && extra === 'back') return showModule(interaction, moduleKey);

        if (action === 'toggle') {
          await interaction.deferUpdate();

          const state = updateGuildState(guildId, (s) => { s[moduleKey].enabled = !s[moduleKey].enabled; });

          if (interaction.guild && (moduleKey === 'antiChannel' || moduleKey === 'antiRole')) {
            await applyHardLock(interaction.guild, moduleKey, !!state[moduleKey].enabled, (roleId) => {
              const wl = state.whitelist?.roles || [];

              const allowed = state[moduleKey]?.allowedRoles || [];
              return wl.includes(roleId) || allowed.includes(roleId);
            });
          }

          if (interaction.guild) {
            logAction(
              interaction.guild,
              'PROTECT_TOGGLE',
              { module: moduleLabel(moduleKey), enabled: state[moduleKey].enabled ? 'ON' : 'OFF', by: interaction.user.tag },
              { moduleKey }
            );
          }

          return showModule(interaction, moduleKey);
        }

        if (action === 'allow') {
          const e = new EmbedBuilder()
            .setColor(0x111111)
            .setTitle(`🔓 Autorisations — ${moduleLabel(moduleKey)}`)
            .setDescription('Choisis les rôles/membres autorisés.');
          return interaction.update({ embeds: [e], components: allowComponents(moduleKey, getGuildState(guildId)) });
        }

        if (action === 'logs') {
          const e = new EmbedBuilder()
            .setColor(0x111111)
            .setTitle(`📜 Logs — ${moduleLabel(moduleKey)}`)
            .setDescription('Choisis où envoyer les logs pour ce module.');
          return interaction.update({ embeds: [e], components: logsComponents(moduleKey) });
        }

        if (action === 'sanctions') {
          const state = getGuildState(guildId);
          const s = state[moduleKey].sanctions;

          const modal = new ModalBuilder()
            .setCustomId(`protect:modal:${moduleKey}:sanctions`)
            .setTitle(`Sanctions — ${moduleLabel(moduleKey)}`);

          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder().setCustomId('timeout').setLabel('Timeout en secondes, 0 pour désactiver')
                .setStyle(TextInputStyle.Short).setRequired(true)
                .setValue(String(s?.timeout?.enabled ? (s.timeout.durationSec || 0) : 0))
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder().setCustomId('derank').setLabel('Dérank, oui ou non')
                .setStyle(TextInputStyle.Short).setRequired(true)
                .setValue(s?.derank ? 'oui' : 'non')
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder().setCustomId('kick').setLabel('Kick, oui ou non')
                .setStyle(TextInputStyle.Short).setRequired(true)
                .setValue(s?.kick ? 'oui' : 'non')
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder().setCustomId('ban').setLabel('Ban, oui ou non')
                .setStyle(TextInputStyle.Short).setRequired(true)
                .setValue(s?.ban ? 'oui' : 'non')
            )
          );

          return interaction.showModal(modal);
        }

        if (action === 'limits') {
          const state = getGuildState(guildId);
          const base = state[moduleKey].base;

          const modal = new ModalBuilder()
            .setCustomId(`protect:modal:${moduleKey}:limits`)
            .setTitle(`Limite (base) — ${moduleLabel(moduleKey)}`);

          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder().setCustomId('limit').setLabel('Limite, exemple 3')
                .setStyle(TextInputStyle.Short).setRequired(true)
                .setValue(String(base.limit || 3))
            ),
            new ActionRowBuilder().addComponents(
              new TextInputBuilder().setCustomId('window').setLabel('Fenêtre en secondes, exemple 300')
                .setStyle(TextInputStyle.Short).setRequired(true)
                .setValue(String(base.windowSec || 300))
            )
          );
          return interaction.showModal(modal);
        }
      }

      if (interaction.isModalSubmit() && interaction.customId.startsWith('protect:modal:')) {
        const [, , moduleKey, kind] = interaction.customId.split(':');

        if (kind === 'sanctions') {
          const timeout = Number(interaction.fields.getTextInputValue('timeout'));
          const derank = parseBool(interaction.fields.getTextInputValue('derank'), false);
          const kick = parseBool(interaction.fields.getTextInputValue('kick'), false);
          const ban = parseBool(interaction.fields.getTextInputValue('ban'), false);

          updateGuildState(guildId, (s) => {
            s[moduleKey].sanctions = {
              timeout: { enabled: timeout > 0, durationSec: Math.min(28 * 24 * 3600, Math.max(0, Math.floor(timeout))) },
              derank,
              kick,
              ban
            };
          });

          logAction(interaction.guild, 'PROTECT_SANCTIONS', { module: moduleLabel(moduleKey), by: interaction.user.tag, timeout, derank, kick, ban }, { moduleKey });
          await interaction.reply({ content: `✅ Sanctions mises à jour pour ${moduleLabel(moduleKey)}`, ephemeral: true });
          return;
        }

        if (kind === 'limits') {
          const limit = Math.max(1, Number(interaction.fields.getTextInputValue('limit')));
          const windowSec = Math.max(1, Number(interaction.fields.getTextInputValue('window')));

          updateGuildState(guildId, (s) => {
            s[moduleKey].base = { limit: Math.floor(limit), windowSec: Math.floor(windowSec) };
          });

          logAction(interaction.guild, 'PROTECT_LIMITS', { module: moduleLabel(moduleKey), by: interaction.user.tag, limit, windowSec }, { moduleKey });
          await interaction.reply({ content: `✅ Limites mises à jour pour ${moduleLabel(moduleKey)}`, ephemeral: true });
          return;
        }
      }

    } catch (e) {
      console.error('INTERACTION ERROR:', e);
      try {
        if (interaction.isRepliable()) {
          await interaction.reply({ content: '❌ Erreur interne.', ephemeral: true });
        }
      } catch {}
    }
  }
};
