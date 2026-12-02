// Color scale for Lum creatures based on greed trait (matches Episode 1 4K visuals).
export const HEAT_STOPS = [
  [0, [255, 247, 214]],
  [0.075, [255, 224, 138]],
  [0.15, [255, 171, 64]],
  [0.225, [242, 84, 45]],
  [0.3, [200, 16, 46]],
];

export const GREED_MAX = 0.3;

export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function heat(g) {
  const x = Math.max(0, Math.min(GREED_MAX, g));
  for (let i = 1; i < HEAT_STOPS.length; i++) {
    const [x1, c1] = HEAT_STOPS[i];
    if (x <= x1) {
      const [x0, c0] = HEAT_STOPS[i - 1];
      return mix(c0, c1, (x - x0) / (x1 - x0));
    }
  }
  return HEAT_STOPS[HEAT_STOPS.length - 1][1];
}
