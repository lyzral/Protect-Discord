const { PermissionFlagsBits } = require("discord.js");
const { isOwner, isSys } = require("../utils/isOwner");
const { isWhitelisted } = require("../utils/isWhitelisted");

async function requireOwner(interaction) {
  if (!isOwner(interaction.user.id)) {
    await interaction.reply({ content: "❌ Commande réservée aux **owners** du Protect.", ephemeral: true });
    return false;
  }
  return true;
}

async function requireSys(interaction) {
  if (!isSys(interaction.user.id)) {
    await interaction.reply({ content: "❌ Commande réservée au **SYS / buyer**.", ephemeral: true });
    return false;
  }
  return true;
}

module.exports = { requireOwner, requireSys };
