const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
} = require("discord.js");

function buildHomeEmbed(client) {
  return new EmbedBuilder()
    .setTitle("📖 Aide — Protect")
    .setDescription(
      [
        "Choisis une catégorie dans le menu déroulant :",
        "",
        "🛡️ **Protection** : toutes les commandes de protection + explications",
        "🤖 **Bot** : commandes de gestion : owner, wl, logs, edit, panel",
      ].join("\n")
    )
    .setFooter({ text: `Protect • ${client.user.username}` });
}

function buildProtectionEmbed() {
  return new EmbedBuilder()
    .setTitle("🛡️ Aide — Protection")
    .setDescription("Commandes de protection disponibles et leur fonctionnalité :")
    .addFields(
      {
        name: "`/anti-spam`",
        value:
          "Limite le nombre de messages sur une durée. Supprime les messages en excès + sanction.",
        inline: false,
      },
      {
        name: "`/anti-link`",
        value:
          "Bloque les liens selon salons/whitelist. Supprime + sanction.",
        inline: false,
      },
      {
        name: "`/anti-ping`",
        value:
          "Limite les @everyone/@here sur une durée. Sanction si abus.",
        inline: false,
      },
      {
        name: "`/anti-bot`",
        value:
          "Empêche l’ajout de bots : kick du bot + sanction de l’ajouteur.",
        inline: false,
      },
      {
        name: "`/anti-channel`",
        value:
          "Empêche création, suppression et déplacement de salons hors whitelist.",
        inline: false,
      },
      {
        name: "`/anti-derochannel`",
        value:
          "Empêche la modification des permissions des salons hors whitelist.",
        inline: false,
      },
      {
        name: "`/anti-role`",
        value:
          "Empêche création, suppression et déplacement des rôles hors whitelist.",
        inline: false,
      },
      {
        name: "`/anti-derorole`",
        value:
          "Empêche modification des permissions des rôles hors whitelist.",
        inline: false,
      },
      {
        name: "`/anti-ban`",
        value:
          "Limite le nombre de bans sur une durée, global et overrides rôle et user.",
        inline: false,
      },
      {
        name: "`/anti-kick`",
        value:
          "Limite le nombre de kicks sur une durée, global et overrides rôle et user.",
        inline: false,
      },
      {
        name: "`/anti-serv`",
        value:
          "Empêche de modifier nom, photo, bannière et URL du serveur hors whitelist.",
        inline: false,
      }
    );
}

function buildBotEmbed() {
  return new EmbedBuilder()
    .setTitle("🤖 Aide — Bot")
    .setDescription("Commandes liées à la gestion du bot :")
    .addFields(
      { name: "`/panel`", value: "Ouvre le panel de configuration des protections.", inline: false },
      { name: "`/logs`", value: "Configure les salons de logs, global ou par module.", inline: false },
      { name: "`/logsall`", value: "Crée ou supprimer une catégorie + un salon de logs pour **chaque** protection.", inline: false },
      { name: "`/wl`", value: "Ajoute des rôles ou membres en whitelist pour bypass les protections.", inline: false },
      { name: "`/unwl`", value: "Retire des rôles/membres de la whitelist.", inline: false },
      { name: "`/whitelist`", value: "Affiche la whitelist actuelle, rôles et membres.", inline: false },
      { name: "`/owner`", value: "Ajoute un owner du bot.", inline: false },
      { name: "`/unowner`", value: "Retire un owner du bot.", inline: false },
      { name: "`/ownerlist`", value: "Affiche la liste des owners.", inline: false },
      { name: "`/edit`", value: "Change l’avatar / banner / nom / statut du bot.", inline: false }
    );
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("help")
    .setDescription("Affiche l'aide du bot."),

  async execute(interaction) {
    const menu = new StringSelectMenuBuilder()
      .setCustomId("help:menu")
      .setPlaceholder("Choisir une catégorie…")
      .addOptions([
        {
          label: "Protection",
          value: "protection",
          description: "Toutes les commandes de protection",
          emoji: "🛡️",
        },
        {
          label: "Bot",
          value: "bot",
          description: "Commandes de gestion du bot",
          emoji: "🤖",
        },
      ]);

    const row = new ActionRowBuilder().addComponents(menu);

    await interaction.reply({
      embeds: [buildHomeEmbed(interaction.client)],
      components: [row],
      ephemeral: true,
    });
  },
};
