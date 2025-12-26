const fs = require("fs");
const path = require("path");

function loadEvents(client) {
  const dir = path.join(__dirname, "..", "events");
  for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) {
    const evt = require(path.join(dir, file));
    if (!evt?.name || typeof evt.execute !== "function") continue;
    if (evt.once) client.once(evt.name, (...args) => evt.execute(client, ...args));
    else client.on(evt.name, (...args) => evt.execute(client, ...args));
  }
}

module.exports = { loadEvents };
