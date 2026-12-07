// A tiny seeded random source so screenshot scenes and kickoffs repeat
// exactly, while a normal match seeds itself from the clock.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    pick(items) {
      return items[Math.floor(next() * items.length) % items.length];
    },
    chance(p) {
      return next() < p;
    },
  };
}

export function seedFromQuery(search) {
  const params = new URLSearchParams(search);
  const raw = params.get('seed');
  const parsed = raw === null ? NaN : Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : (Date.now() % 2147483647) + 1;
}
