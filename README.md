# 🔐 PROTECT — Discord Security Bot

PROTECT is a **powerful, modular, and reliable Discord protection bot** built with **discord.js v14**.  
It is designed to **secure servers against raids, spam, abuse, and unauthorized actions** using a clean slash-command interface.

---

## ✨ Key Features

- 🛡️ Anti-Spam (message flooding protection)
- 🔗 Anti-Link (block unauthorized links)
- 🤖 Anti-Bot (bot raid protection)
- 🔨 Anti-Ban / Anti-Kick protection
- 🧑‍💻 Anti-Role (role create/delete protection)
- 🏗️ Anti-Channel (channel create/delete protection)
- 📣 Anti-Mention / Anti-Ping protection
- 📊 Full logging system (moderation & protection logs)
- 🧩 Interactive protection panel
- 🗄️ SQLite database (persistent & lightweight)
- ⚡ **100% Slash Commands**
- 🧱 Modular & scalable architecture

---

## 🧱 Project Structure

```txt
PROTECT/
├── commands/            # Slash commands & protection logic
├── events/              # Discord event listeners
├── database/            # SQLite database & handlers
├── config.js            # Bot configuration
├── index.js             # Main entry point
├── package.json         # Dependencies & scripts
└── README.md
```

---

## ⚙️ Requirements

- **Node.js** v18 or higher
- **Discord.js** v14+
- A Discord bot application
- Administrator permissions on the target server

---

## 📦 Installation

```bash
git clone https://github.com/lyzraldev/PROTECT.git
cd PROTECT
npm install
```

---

## 🔑 Configuration

Edit the `config.js` file before starting the bot:

```js
module.exports = {
  token: "YOUR_BOT_TOKEN",
  clientId: "YOUR_CLIENT_ID",
  guildId: "YOUR_GUILD_ID",

  owners: ["YOUR_USER_ID"],

  embedColor: "#0e75b6"
};
```

⚠️ **Never share your bot token.**  
⚠️ The bot must be invited with sufficient permissions.

---

## ▶️ Running the Bot

### Standard mode
```bash
node index.js
```

### Production mode (recommended)
```bash
pm2 start index.js --name PROTECT
```

---

## 🛡️ Slash Commands

All commands are **slash commands only**.

| Command | Description |
|-------|------------|
| `/panel` | Open the main protection control panel |
| `/help` | Display available commands and protections |
| `/antilink` | Configure link protection |
| `/antispam` | Configure spam protection |
| `/antibot` | Enable or disable bot protection |
| `/antirole` | Protect role creation & deletion |
| `/antichannel` | Protect channel creation & deletion |
| `/antiban` | Prevent unauthorized bans |
| `/antikick` | Prevent unauthorized kicks |
| `/logs` | Configure log channels |

---

## 🧩 Protection Panel

The **/panel** command provides:
- Enable / disable protections
- Configure protection rules
- Manage whitelisted users / roles
- Real-time protection status

Designed for **fast and safe server management**.

---

## 📂 Database

- Uses **SQLite**
- Automatically initialized on first startup
- Stores:
  - Server protection states
  - Whitelisted users & roles
  - Configuration settings
  - Logs metadata

No external database required.

---

## 🔐 Required Permissions

Minimum recommended permissions:
- Manage Channels
- Manage Roles
- Manage Messages
- View Audit Logs
- Ban Members
- Kick Members

⚠️ For full protection, **Administrator** permission is recommended.

---

## ⚠️ Important Notes

- The bot role must be **above all moderated roles**
- Designed for **private and protected servers**
- Do not disable critical protections without whitelisting trusted roles
- One bot instance per server is recommended

---

## 🛠️ Troubleshooting

- Ensure slash commands are registered correctly
- Check bot permissions if a protection does not trigger
- Verify database access if settings are not saved

---

## 📜 License

This project is intended for **private and educational use**.  
Redistribution, resale, or commercial use without permission is prohibited.

---

## 🤝 Support

- Open an **Issue** on GitHub for bugs or suggestions
- Contact me directly via Discord if needed

---

⭐ If you like this project, consider starring the repository.
