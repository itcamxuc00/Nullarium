// Altruistic punishment & second-order free-rider simulation engine (Episode 2).
// Zero-dependency ESM module compatible with both Node.js and browsers.
// Extends Episode 1's commons-sim.js world with a second heritable boolean trait `punisher`:
//   - Enforcer  : greed <= punishThreshold && punisher
//   - Bystander : greed <= punishThreshold && !punisher  (second-order free-rider)
//   - Greedy    : greed >  punishThreshold (does not enforce while greedy)

import { mulberry32, DEFAULTS as BASE_DEFAULTS } from './commons-sim.js';

export { mulberry32 };

export const PUNISHMENT_DEFAULTS = {
  ...BASE_DEFAULTS,
  mixing: 1,
  punishMode: 'peer', // 'none' | 'peer' | 'shared' | 'shared_fixed' | 'meta'
  punishThreshold: 0.10,
  punishCost: 0.15,
  punishFine: 0.55,
  metaCost: 0.05,
  metaFine: 0.20,
  vigilanceCost: 0,
  initialPunish: 0.5,
  punishMutation: 0.01,
  recordEvents: false,
};

export class PunishmentWorld {
  constructor(options = {}) {
    this.p = { ...PUNISHMENT_DEFAULTS, ...options };
    const { width, height, K, initialCount, initialGreed, birthEnergy, initialPunish, punishMode } = this.p;
    this.n = width * height;
    this.rand = mulberry32(this.p.seed);
    this.R = new Float64Array(this.n).fill(K);
    this.byPatch = Array.from({ length: this.n }, () => []);
    this._enfs = [];
    this._bys = [];
    this._gs = [];
    this.creatures = [];
    this.nextId = 0;
    this.tick = 0;
    this.totalPunishments = 0;
    this.totalMetaPunishments = 0;
    this.lastEvents = [];

    for (let i = 0; i < initialCount; i++) {
      const energy = (0.1 + 0.8 * this.rand()) * birthEnergy;
      const patch = this.randInt(this.n);
      // Skip PRNG draw when punishMode === 'none' or boundary probabilities for exact parity with commons-sim.js.
      const punisher =
        punishMode === 'none' || initialPunish <= 0
          ? false
          : initialPunish >= 1
            ? true
            : this.rand() < initialPunish;
      this.creatures.push(this.makeCreature(patch, energy, initialGreed, punisher));
    }
  }

  makeCreature(patch, energy, greed, punisher = false) {
    return { id: this.nextId++, patch, energy, greed, punisher };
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

  destination(patch) {
    return this.rand() < this.p.mixing ? this.randInt(this.n) : this.neighbor(patch);
  }

  birthplace(patch) {
    if (this.rand() < this.p.mixing) return this.randInt(this.n);
    return this.rand() < this.p.birthDispersal ? this.neighbor(patch) : patch;
  }

  applyPatchPunishment(patchIndex, arr) {
    const p = this.p;
    const enfs = this._enfs;
    const bys = this._bys;
    const gs = this._gs;
    enfs.length = 0;
    bys.length = 0;
    gs.length = 0;

    for (let k = 0; k < arr.length; k++) {
      const c = arr[k];
      if (c.greed > p.punishThreshold) gs.push(c);
      else if (c.punisher) enfs.push(c);
      else bys.push(c);
    }

    if (enfs.length === 0 || gs.length === 0) return;

    const eCount = enfs.length;
    const gCount = gs.length;
    const mode = p.punishMode;

    if (mode === 'peer' || mode === 'meta') {
      const eCost = p.punishCost * gCount;
      const gFine = p.punishFine * eCount;
      for (let k = 0; k < eCount; k++) enfs[k].energy -= eCost;
      for (let k = 0; k < gCount; k++) gs[k].energy -= gFine;
      this.totalPunishments += eCount * gCount;

      if (mode === 'meta' && bys.length > 0) {
        const bCount = bys.length;
        const mCost = p.metaCost * bCount;
        const mFine = p.metaFine * eCount;
        for (let k = 0; k < eCount; k++) enfs[k].energy -= mCost;
        for (let k = 0; k < bCount; k++) bys[k].energy -= mFine;
        this.totalMetaPunishments += eCount * bCount;
      }
    } else if (mode === 'shared') {
      const costEach = (p.punishCost * gCount) / eCount;
      const gFine = p.punishFine * eCount;
      for (let k = 0; k < eCount; k++) enfs[k].energy -= costEach;
      for (let k = 0; k < gCount; k++) gs[k].energy -= gFine;
      this.totalPunishments += eCount * gCount;
    } else if (mode === 'shared_fixed') {
      const costEach = (p.punishCost * gCount) / eCount;
      for (let k = 0; k < eCount; k++) enfs[k].energy -= costEach;
      for (let k = 0; k < gCount; k++) gs[k].energy -= p.punishFine;
      this.totalPunishments += gCount;
    } else {
      throw new Error(`Unknown punishMode: ${mode}`);
    }

    if (p.recordEvents) {
      this.lastEvents.push({
        tick: this.tick + 1,
        patch: patchIndex,
        enforcers: enfs.map(c => c.id),
        targets: gs.map(c => c.id),
        metaTargets: mode === 'meta' ? bys.map(c => c.id) : [],
      });
    }
  }

  step() {
    const p = this.p;
    const R = this.R;
    const punishActive = p.punishMode !== 'none';

    // 1. Resources regrow & clear patch buckets.
    for (let i = 0; i < this.n; i++) {
      const r = R[i];
      let next = r + p.regrowth * r * (1 - r / p.K) + p.seedRegrowth;
      if (next > p.K) next = p.K;
      R[i] = next;
      this.byPatch[i].length = 0;
    }
    if (p.recordEvents) this.lastEvents.length = 0;

    // 2. Random eating order (Fisher-Yates shuffle).
    const cs = this.creatures;
    for (let i = cs.length - 1; i > 0; i--) {
      const j = this.randInt(i + 1);
      const tmp = cs[i];
      cs[i] = cs[j];
      cs[j] = tmp;
    }

    // 3-5. Fast path when punishment is disabled (preserves exact PRNG parity with commons-sim.js).
    if (!punishActive) {
      const survivors = [];
      for (let i = 0; i < cs.length; i++) {
        const c = cs[i];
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
          const child = this.makeCreature(this.birthplace(c.patch), c.energy, g, c.punisher);
          child.from = c.patch;
          survivors.push(child);
        }
        survivors.push(c);
      }
      this.creatures = survivors;
      this.tick++;
      return;
    }

    // 3. Move, eat, burn metabolism & optional vigilance cost.
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (this.rand() < p.moveProb) c.patch = this.destination(c.patch);
      const take = c.greed * R[c.patch];
      R[c.patch] -= take;
      c.energy += take - p.metabolism;
      if (p.vigilanceCost > 0 && c.punisher && c.greed <= p.punishThreshold) {
        c.energy -= p.vigilanceCost;
      }
      this.byPatch[c.patch].push(c);
    }

    // 4. Patch-level punishment.
    for (let i = 0; i < this.n; i++) {
      const arr = this.byPatch[i];
      if (arr.length < 2) continue;
      this.applyPatchPunishment(i, arr);
    }

    // 5. Death or reproduction.
    const survivors = [];
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (c.energy <= 0 || this.rand() < p.deathRate) continue;
      if (c.energy >= p.birthEnergy) {
        c.energy /= 2;
        let g = c.greed + this.gaussian() * p.mutation;
        if (g < 0.001) g = 0.001;
        if (g > 1) g = 1;
        const pun =
          p.punishMutation > 0 && this.rand() < p.punishMutation
            ? !c.punisher
            : c.punisher;
        const child = this.makeCreature(this.birthplace(c.patch), c.energy, g, pun);
        child.from = c.patch;
        survivors.push(child);
      }
      survivors.push(c);
    }

    this.creatures = survivors;
    this.tick++;
  }

  stats() {
    const cs = this.creatures;
    const pop = cs.length;
    const thr = this.p.punishThreshold;
    let greedSum = 0;
    let enforcers = 0;
    let bystanders = 0;
    let greedy = 0;
    let latentPunishers = 0;
    const bins = new Array(10).fill(0);

    for (let i = 0; i < pop; i++) {
      const c = cs[i];
      greedSum += c.greed;
      bins[Math.min(9, Math.floor(c.greed * 10))]++;
      if (c.greed > thr) {
        greedy++;
        if (c.punisher) latentPunishers++;
      } else if (c.punisher) {
        enforcers++;
      } else {
        bystanders++;
      }
    }

    let rSum = 0;
    for (let i = 0; i < this.n; i++) rSum += this.R[i];

    return {
      tick: this.tick,
      population: pop,
      enforcers,
      bystanders,
      greedy,
      latentPunishers,
      enforcerShare: pop ? enforcers / pop : null,
      bystanderShare: pop ? bystanders / pop : null,
      greedyShare: pop ? greedy / pop : null,
      meanGreed: pop ? greedSum / pop : null,
      meanResource: rSum / this.n,
      totalPunishments: this.totalPunishments,
      totalMetaPunishments: this.totalMetaPunishments,
      greedHistogram: bins,
    };
  }
}
