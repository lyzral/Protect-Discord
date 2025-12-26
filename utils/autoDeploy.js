const fs = require("fs");
const path = require("path");
const { REST, Routes } = require("discord.js");
const config = require("../config");

function loadCommandJSON() {
  const dir = path.join(__dirname, "..", "commands");
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".js"));
  const arr = [];
  for (const file of files) {
    const cmd = require(path.join(dir, file));
    if (cmd?.data?.toJSON) arr.push(cmd.data.toJSON());
  }
  return arr;
}

async function autoDeployCommands() {
  if (!config.token || !config.clientId) {
    console.warn("AutoDeploy: missing token/clientId in config.js");
    return;
  }

  const commands = loadCommandJSON();
  const rest = new REST({ version: "10" }).setToken(config.token);

  try {
    if (config.guildId) {
      await rest.put(
        Routes.applicationGuildCommands(config.clientId, config.guildId),
        { body: commands }
      );
      console.log(`✅ AutoDeploy: deployed ${commands.length} guild commands to ${config.guildId}`);
    } else {
      await rest.put(
        Routes.applicationCommands(config.clientId),
        { body: commands }
      );
      console.log(`✅ AutoDeploy: deployed ${commands.length} global commands (propagation may take time)`);
    }
  } catch (e) {
    console.error("❌ AutoDeploy failed:", e?.message || e);
  }
}

module.exports = { autoDeployCommands };
