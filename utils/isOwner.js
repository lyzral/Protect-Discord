const config = require('../config');
const { getOwners } = require('./database');

function isSys(userId) {
  return Boolean(config.sysId) && userId === config.sysId;
}

function isOwner(userId) {
  const owners = getOwners();
  return isSys(userId) || owners.includes(userId);
}

module.exports = { isOwner, isSys };
