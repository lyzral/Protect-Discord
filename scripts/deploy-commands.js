const { REST, Routes } = require("discord.js");
const fs = require("fs");
const path = require("path");
const config = require("../config");

const mode = process.argv[2] || "global";

if (!config.token || !config.clientId) {
  console.error("Missing token/clientId in config.js");
  process.exit(1);
}

const commands = [];
const seen = new Set();
const dir = path.join(__dirname, "..", "commands");
for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) {
  const cmd = require(path.join(dir, file));
  if (!seen.has(cmd.data.name)) { commands.push(cmd.data.toJSON()); seen.add(cmd.data.name); }
}

const rest = new REST({ version: "10" }).setToken(config.token);

(async () => {
  try {
    if (mode === "guild") {
      if (!config.guildId) throw new Error("Missing GUILD_ID in .env for guild deploy");
      await rest.put(
        Routes.applicationGuildCommands(config.clientId, config.guildId),
        { body: commands }
      );
      console.log(`✅ Deployed ${commands.length} guild commands`);
    } else {
      await rest.put(
        Routes.applicationCommands(config.clientId),
        { body: commands }
      );
      console.log(`✅ Deployed ${commands.length} global commands`);
    }
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
})();
