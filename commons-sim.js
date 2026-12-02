// Tragedy-of-the-commons simulation core (no dependencies).
// Runs both in Node (run.mjs) and in the browser (viewer.html).
//
// World: a W x H toroidal grid of patches. Each patch holds a renewable resource
// that regrows logistically toward capacity K.
// Creatures: each has a position (patch), energy, and a heritable trait "greed" in (0,1]:
// the fraction of the patch's current resource it eats each tick.
// Being greedy helps the individual (more energy -> more offspring), but over-harvested
// patches regrow slowly, which hurts everyone who uses them afterwards.
//
// The only thing that differs between scenarios is `mixing`: the probability that a newborn
// (or a moving adult) lands on a random patch anywhere in the world. Otherwise newborns stay in
// their parent's patch (or, with prob. birthDispersal, a neighbouring one) and adults move to a
// neighbouring patch.
//   mixing = 0  -> "village world": you share food with your own relatives.
//   mixing = 1  -> "connected world": you share food with strangers.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DEFAULTS = {
  width: 16,
  height: 16,
  K: 50, // resource capacity per patch
  regrowth: 0.2, // logistic growth rate per tick
  seedRegrowth: 0.01, // tiny constant inflow so a stripped patch can slowly recover
  metabolism: 0.2, // energy burned per creature per tick
  birthEnergy: 10, // energy needed to split into two
  deathRate: 0.002, // random death chance per tick (old age, accidents)
  moveProb: 0.01, // chance an adult moves each tick
  birthDispersal: 0.2, // chance a non-mixed newborn moves to a neighbouring patch
  mixing: 0, // see header comment
  initialCount: 1000,
  initialGreed: 0.05,
  mutation: 0.02, // std-dev of greed mutation at birth
  seed: 1,
};

export class World {
  constructor(options = {}) {
    this.p = { ...DEFAULTS, ...options };
    const { width, height, K, initialCount, initialGreed, birthEnergy } = this.p;
    this.n = width * height;
    this.rand = mulberry32(this.p.seed);
    this.R = new Float64Array(this.n).fill(K);
    this.creatures = [];
    this.nextId = 0;
    for (let i = 0; i < initialCount; i++) {
      // Random starting energy (mean = birthEnergy / 2) so the founders do not all breed in lockstep.
      const energy = (0.1 + 0.8 * this.rand()) * birthEnergy;
      this.creatures.push(this.makeCreature(this.randInt(this.n), energy, initialGreed));
    }
    this.tick = 0;
  }

  makeCreature(patch, energy, greed) {
    return { id: this.nextId++, patch, energy, greed };
  }

  randInt(k) {
    return Math.floor(this.rand() * k);
  }

  gaussian() {
    let u = 0;
    while (u === 0) u = this.rand();
    const v = this.rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  neighbor(patch) {
    const { width, height } = this.p;
    const x = patch % width;
    const y = (patch - x) / width;
    let dx = 0;
    let dy = 0;
    while (dx === 0 && dy === 0) {
      dx = this.randInt(3) - 1;
      dy = this.randInt(3) - 1;
    }
    const nx = (x + dx + width) % width;
    const ny = (y + dy + height) % height;
    return ny * width + nx;
  }

  // Where a moving adult goes.
  destination(patch) {
    return this.rand() < this.p.mixing ? this.randInt(this.n) : this.neighbor(patch);
  }

  // Where a newborn starts.
  birthplace(patch) {
    if (this.rand() < this.p.mixing) return this.randInt(this.n);
    return this.rand() < this.p.birthDispersal ? this.neighbor(patch) : patch;
  }

  step() {
    const p = this.p;
    const R = this.R;

    // 1. Resources regrow.
    for (let i = 0; i < this.n; i++) {
      const r = R[i];
      let next = r + p.regrowth * r * (1 - r / p.K) + p.seedRegrowth;
      if (next > p.K) next = p.K;
      R[i] = next;
    }

    // 2. Random eating order (Fisher-Yates shuffle).
    const cs = this.creatures;
    for (let i = cs.length - 1; i > 0; i--) {
      const j = this.randInt(i + 1);
      const tmp = cs[i];
      cs[i] = cs[j];
      cs[j] = tmp;
    }

    // 3. Move, eat, burn energy, die or reproduce.
    const survivors = [];
    for (const c of cs) {
      if (this.rand() < p.moveProb) c.patch = this.destination(c.patch);
      const take = c.greed * R[c.patch];
      R[c.patch] -= take;
      c.energy += take - p.metabolism;
      if (c.energy <= 0 || this.rand() < p.deathRate) continue;
      if (c.energy >= p.birthEnergy) {
        c.energy /= 2;
        let g = c.greed + this.gaussian() * p.mutation;
        if (g < 0.001) g = 0.001;
        if (g > 1) g = 1;
        const child = this.makeCreature(this.birthplace(c.patch), c.energy, g);
        child.from = c.patch; // parent's patch, only used by the viewer to draw birth arcs
        survivors.push(child);
      }
      survivors.push(c);
    }
    this.creatures = survivors;
    this.tick++;
  }

  stats() {
    const cs = this.creatures;
    let greedSum = 0;
    const bins = new Array(10).fill(0);
    for (const c of cs) {
      greedSum += c.greed;
      bins[Math.min(9, Math.floor(c.greed * 10))]++;
    }
    let rSum = 0;
    for (let i = 0; i < this.n; i++) rSum += this.R[i];
    return {
      tick: this.tick,
      population: cs.length,
      meanGreed: cs.length ? greedSum / cs.length : null,
      meanResource: rSum / this.n,
      greedHistogram: bins,
    };
  }
}
