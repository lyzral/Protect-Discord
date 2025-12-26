const counters = new Map();
function push(key, windowMs) {
  const now = Date.now();
  const arr = counters.get(key) || [];
  const filtered = arr.filter(t => now - t <= windowMs);
  filtered.push(now);
  counters.set(key, filtered);
  return filtered.length;
}
module.exports = { push };
