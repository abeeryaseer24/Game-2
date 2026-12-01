/**
 * Seeded sfc32 generator. The four-word state is a plain array stored in
 * GameState.meta.rng, so saving and reloading replays the exact same rolls.
 */
export type RngState = [number, number, number, number];

function cyrb128(str: string): RngState {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}

function nextUint(s: RngState): number {
  let [a, b, c, d] = s;
  const t = (((a + b) | 0) + d) | 0;
  d = (d + 1) | 0;
  a = b ^ (b >>> 9);
  b = (c + (c << 3)) | 0;
  c = (c << 21) | (c >>> 11);
  c = (c + t) | 0;
  s[0] = a >>> 0;
  s[1] = b >>> 0;
  s[2] = c >>> 0;
  s[3] = d >>> 0;
  return t >>> 0;
}

export function seedRng(seed: string): RngState {
  const s = cyrb128(seed);
  for (let i = 0; i < 15; i++) nextUint(s);
  return s;
}

export type Rng = ReturnType<typeof rng>;

/** Wraps (and mutates) a state array. */
export function rng(state: RngState) {
  const float = () => nextUint(state) / 4294967296;
  return {
    float,
    range: (lo: number, hi: number) => lo + float() * (hi - lo),
    int: (lo: number, hi: number) => lo + Math.floor(float() * (hi - lo + 1)),
    chance: (p: number) => p > 0 && float() < p,
    pick<T>(xs: readonly T[]): T {
      if (xs.length === 0) throw new Error('pick from empty list');
      return xs[Math.floor(float() * xs.length)] as T;
    },
    weighted<T>(xs: readonly T[], w: (x: T) => number): T | undefined {
      const weights = xs.map((x) => Math.max(0, w(x)));
      const total = weights.reduce((a, b) => a + b, 0);
      if (total <= 0) return undefined;
      let roll = float() * total;
      for (let i = 0; i < xs.length; i++) {
        const wi = weights[i] as number;
        if (wi <= 0) continue;
        roll -= wi;
        if (roll < 0) return xs[i];
      }
      for (let i = xs.length - 1; i >= 0; i--) if ((weights[i] as number) > 0) return xs[i];
      return undefined;
    },
    normal(mean: number, sd: number): number {
      const u = 1 - float();
      const v = float();
      return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
    shuffle<T>(xs: T[]): T[] {
      for (let i = xs.length - 1; i > 0; i--) {
        const j = Math.floor(float() * (i + 1));
        [xs[i], xs[j]] = [xs[j] as T, xs[i] as T];
      }
      return xs;
    },
  };
}
