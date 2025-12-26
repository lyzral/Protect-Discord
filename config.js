module.exports = {
  token: process.env.DISCORD_TOKEN || '',
  clientId: process.env.CLIENT_ID || '',
  sysId: process.env.SYS_ID || '',
  guildId: process.env.GUILD_ID || '',

  presence: {
    status: 'online',
    activities: [{ name: 'Protect', type: 0 }]
  }
};
