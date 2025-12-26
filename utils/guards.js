const recent = new Map();
function seenRecently(key, windowMs) {
  const now = Date.now();
  const last = recent.get(key) || 0;
  if (now - last < windowMs) return true;
  recent.set(key, now);
  return false;
}
function mark(key) { recent.set(key, Date.now()); }
module.exports = { seenRecently, mark };
