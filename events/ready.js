const { REST, Routes } = require("discord.js");
const fs = require("fs");
const path = require("path");
const config = require("../config");
const { logAction } = require("../utils/logAction");

function collectCommands() {
  const commands = [];
  const seen = new Set();
  const dir = path.join(__dirname, "..", "commands");
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) {
    const cmd = require(path.join(dir, file));
    if (!cmd?.data?.name) continue;
    if (seen.has(cmd.data.name)) continue;
    seen.add(cmd.data.name);
    commands.push(cmd.data.toJSON());
  }
  return commands;
}

module.exports = {
  name: "ready",
  once: true,
  async execute(client) {
    console.log(`✅ Logged in as ${client.user.tag}`);

    if (!config.token || !config.clientId) return;
    const rest = new REST({ version: "10" }).setToken(config.token);
    const body = collectCommands();

    try {
      if (config.guildId) {
        await rest.put(Routes.applicationGuildCommands(config.clientId, config.guildId), { body });
        console.log("✅ Slash commands deployed (GUILD).");
      } else {
        await rest.put(Routes.applicationCommands(config.clientId), { body });
        console.log("✅ Slash commands deployed (GLOBAL).");
      }
    } catch (e) {
      console.error("❌ Deploy failed:", e?.message || e);
    }
  }
};
