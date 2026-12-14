// Memory, Reputation & Gossip simulation engine (Episode 3, v3).
// Zero-dependency ESM module compatible with both Node.js and browsers.
// Extends Episode 1's commons-sim.js world with two heritable traits (`greed` and `watchful`),
// indirect reciprocity mutual aid, Chebyshev spatial-gossip rumor propagation, flee-on-shun,
// stern vs image judging, and safeguard mechanisms (forgiveness, corroboration, direct verify):
//   - Watchful : greed <= greedThreshold &&  watchful  (tracks reputation, gossips, shuns, discriminates aid)
//   - Naive    : greed <= greedThreshold && !watchful  (ignores reputation, helps unconditionally)
//   - Greedy   : greed >  greedThreshold              (overgrazes, gives no aid, may carry latent watchful gene)

import { mulberry32, DEFAULTS as BASE_DEFAULTS } from './commons-sim.js';

export { mulberry32 };

export const REPUTATION_DEFAULTS = {
  ...BASE_DEFAULTS,
  mixing: 1,
  moveProb: 0.05, // default for active Ep 3 runs (pass moveProb: 0.01 for exact Ep 1 parity)
  repMode: 'gossip', // 'none' | 'memory' | 'gossip'
  greedThreshold: 0.10, // eating with greed > 0.10 is a selfish offense
  shunFine: 0.95, // social exclusion energy loss per ostracizing Watchful neighbor
  shunCost: 0.0, // zero police cost (unlike Ep 2's 0.15 zap cost)
  fleeOnShun: true, // ostracized Lum flees to destination(patch)
  helpCost: 0.05, // mutual aid donor cost
  helpBenefit: 0.15, // mutual aid recipient gain (net +0.10 < 0.20 metabolism)
  initialWatchful: 0.5, // initial share of Watchful (Discriminator) vs Naive (Unconditional)
  watchfulMutation: 0.01, // mutation rate of boolean `watchful` trait at birth
  gossipSpeed: 2, // Chebyshev tile rings/turn rumor spreads on torus (0 in 'memory' mode)
  memoryTTL: Infinity, // turns before an unrefreshed accusation expires (finite for Forgiveness)
  judgingMode: 'stern', // 'stern' (Ohtsuki & Iwasa) | 'image' (Nowak & Sigmund naive scoring)
  imageMisjudgeProb: 0.25, // prob an uninformed Watchful bystander misjudges a shunner/non-helper
  obsError: 0.0, // prob a Watchful witness falsely accuses a modest patch-mate
  corroboration: 1, // independent accusers required before rumor spreads globally via gossip
  localDirect: false, // when true (with corroboration=2), local crime-tile witnesses recognize immediately
  directVerify: 0.0, // prob a Watchful neighbor witnessing modest eating clears a distant rumor
  slanderProb: 0.0, // prob a Greedy Lum on a shared patch falsely accuses a modest patch-mate
  recordEvents: false, // records per-tick events in this.lastEvents for 3D stage/web
};

export class ReputationWorld {
  constructor(options = {}) {
    this.p = { ...REPUTATION_DEFAULTS, ...options };
    const {
      width,
      height,
      K,
      initialCount,
      initialGreed,
      birthEnergy,
      initialWatchful,
      repMode,
    } = this.p;
    this.n = width * height;
    this.halfSpan = Math.max(width, height) / 2;
    this.rand = mulberry32(this.p.seed);
    this.R = new Float64Array(this.n).fill(K);
    this.byPatch = Array.from({ length: this.n }, () => []);
    this.creatures = [];
    this.nextId = 0;
    this.tick = 0;

    this.totalOstracisms = 0;
    this.trueOstracisms = 0;
    this.wrongfulOstracisms = 0;
    this.totalMutualAid = 0;
    this.totalFalseAccusations = 0;
    this.totalImageAccusations = 0;
    this.totalExonerations = 0;
    this.lastEvents = [];

    // Preserve exact constructor PRNG parity with commons-sim.js when repMode === 'none'
    // or at boundary initialWatchful values (0 or 1).
    for (let i = 0; i < initialCount; i++) {
      const energy = (0.1 + 0.8 * this.rand()) * birthEnergy;
      const patch = this.randInt(this.n);
      const watchful =
        repMode === 'none' || initialWatchful <= 0
          ? false
          : initialWatchful >= 1
            ? true
            : this.rand() < initialWatchful;
      this.creatures.push(this.makeCreature(patch, energy, initialGreed, watchful));
    }
  }

  makeCreature(patch, energy, greed, watchful = false) {
    return {
      id: this.nextId++,
      patch,
      energy,
      greed,
      watchful,
      bad: false,
      badTick: -999999,
      badPatch: -1,
      badCount: 0,
      badAccuser: -1,
      badTrue: false,
      witnesses: null,
    };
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

  distTorus(a, b) {
    const { width, height } = this.p;
    const ax = a % width;
    const ay = (a - ax) / width;
    const bx = b % width;
    const by = (b - bx) / width;
    const adx = Math.abs(ax - bx);
    const ady = Math.abs(ay - by);
    const dx = Math.min(adx, width - adx);
    const dy = Math.min(ady, height - ady);
    return dx > dy ? dx : dy;
  }

  shunnersKnowingTarget(c, patchIndex, currentTick, arr) {
    if (!c.bad) return 0;
    const p = this.p;
    if (currentTick - c.badTick > p.memoryTTL) {
      c.bad = false;
      c.badCount = 0;
      c.witnesses = null;
      return 0;
    }

    const thr = p.greedThreshold;
    if (p.repMode === 'memory' || p.gossipSpeed <= 0) {
      const ws = c.witnesses;
      if (!ws) return 0;
      let cnt = 0;
      for (let w = 0; w < arr.length; w++) {
        const u = arr[w];
        if (u !== c && u.watchful && u.greed <= thr && ws.has(u.id)) cnt++;
      }
      return cnt;
    }

    const localMatch = p.localDirect && c.badPatch === patchIndex;
    if (!localMatch) {
      if (c.badCount < p.corroboration) return 0;
      const reach = (currentTick - c.badTick) * p.gossipSpeed;
      if (reach < this.halfSpan && this.distTorus(c.badPatch, patchIndex) > reach) return 0;
    }

    let cnt = 0;
    for (let w = 0; w < arr.length; w++) {
      const u = arr[w];
      if (u !== c && u.watchful && u.greed <= thr) cnt++;
    }
    return cnt;
  }

  accuse(target, patchIndex, currentTick, accuserId, isTrue, arrForWitnesses) {
    const p = this.p;
    if (target.bad && currentTick - target.badTick <= p.memoryTTL) {
      if (accuserId !== target.badAccuser) {
        target.badCount++;
        target.badAccuser = accuserId;
        target.badPatch = patchIndex;
      }
      target.badTick = currentTick;
      if (isTrue) target.badTrue = true;
    } else {
      target.bad = true;
      target.badTick = currentTick;
      target.badPatch = patchIndex;
      target.badCount = 1;
      target.badAccuser = accuserId;
      target.badTrue = isTrue;
    }

    if ((p.repMode === 'memory' || p.gossipSpeed <= 0) && arrForWitnesses) {
      if (!target.witnesses) target.witnesses = new Set();
      const thr = p.greedThreshold;
      for (let w = 0; w < arrForWitnesses.length; w++) {
        const u = arrForWitnesses[w];
        if (u !== target && u.watchful && u.greed <= thr) {
          target.witnesses.add(u.id);
        }
      }
    }

    if (!isTrue) this.totalFalseAccusations++;

    if (p.recordEvents) {
      this.lastEvents.push({
        type: 'accuse',
        tick: currentTick,
        patch: patchIndex,
        targetId: target.id,
        accuserId,
        isTrue,
        badCount: target.badCount,
      });
    }
  }

  applyPatchInteraction(pi, arr, nextTick) {
    const p = this.p;
    const R = this.R;
    const thr = p.greedThreshold;
    const len = arr.length;

    let watCount = 0;
    let firstWat = null;
    for (let k = 0; k < len; k++) {
      const u = arr[k];
      if (u.watchful && u.greed <= thr) {
        watCount++;
        if (firstWat === null) firstWat = u;
      }
    }

    // 1. Eating (pure Commons physics: everyone eats grass normally).
    for (let k = 0; k < len; k++) {
      const c = arr[k];
      const take = c.greed * R[pi];
      R[pi] -= take;
      c.energy += take - p.metabolism;
    }

    if (len < 2) return;

    // 2. Mutual aid (Indirect reciprocity).
    if (p.helpBenefit > 0) {
      const isImage = p.judgingMode === 'image';
      const isStern = p.judgingMode === 'stern';
      for (let k = 0; k < len; k++) {
        const a = arr[k];
        if (a.greed > thr) continue;
        const bIdx = len === 2 ? 1 - k : (k + 1 + this.randInt(len - 1)) % len;
        const b = arr[bIdx];
        const bBad = this.shunnersKnowingTarget(b, pi, nextTick, arr) > 0;

        if (a.watchful) {
          if (!bBad) {
            a.energy -= p.helpCost;
            b.energy += p.helpBenefit;
            this.totalMutualAid++;
          } else if (isImage && watCount >= 2 && this.rand() < p.imageMisjudgeProb) {
            this.accuse(a, pi, nextTick, -2, false, arr);
            this.totalImageAccusations++;
          }
        } else {
          a.energy -= p.helpCost;
          b.energy += p.helpBenefit;
          this.totalMutualAid++;
          if (isStern && bBad && watCount >= 1) {
            this.accuse(a, pi, nextTick, firstWat.id, false, arr);
          }
        }
      }
    }

    // 3. Ostracism, direct verification, direct observation, and optional slander.
    const isImage = p.judgingMode === 'image';
    for (let k = 0; k < len; k++) {
      const c = arr[k];
      const isG = c.greed > thr;
      const otherWat = watCount - (c.watchful && !isG ? 1 : 0);

      if (otherWat > 0) {
        if (p.directVerify > 0 && !isG && c.bad && c.badPatch !== pi && this.rand() < p.directVerify) {
          c.bad = false;
          c.badCount = 0;
          c.witnesses = null;
          this.totalExonerations++;
        }

        const shunnersCnt = this.shunnersKnowingTarget(c, pi, nextTick, arr);
        if (shunnersCnt > 0) {
          this.totalOstracisms++;
          if (isG) this.trueOstracisms++;
          else this.wrongfulOstracisms++;

          c.energy -= p.shunFine * shunnersCnt;
          if (p.shunCost > 0) {
            for (let w = 0; w < len; w++) {
              const u = arr[w];
              if (u !== c && u.watchful && u.greed <= thr) u.energy -= p.shunCost;
            }
          }
          if (p.fleeOnShun) {
            c.patch = this.destination(pi);
          }
          if (isImage && otherWat >= 2 && this.rand() < p.imageMisjudgeProb) {
            this.accuse(firstWat, pi, nextTick, -3, false, arr);
            this.totalImageAccusations++;
          }
          if (p.recordEvents) {
            this.lastEvents.push({
              type: 'ostracism',
              tick: nextTick,
              patch: pi,
              targetId: c.id,
              shunnersCnt,
              wrongful: !isG,
            });
          }
        } else {
          if (isG) {
            this.accuse(c, pi, nextTick, firstWat.id, true, arr);
          } else if (p.obsError > 0 && this.rand() < p.obsError) {
            this.accuse(c, pi, nextTick, firstWat.id, false, arr);
          }
        }
      }

      if (p.slanderProb > 0 && isG && len >= 3 && this.rand() < p.slanderProb) {
        let vIdx = this.randInt(len - 1);
        if (vIdx >= k) vIdx++;
        const v = arr[vIdx];
        if (v.greed <= thr) {
          this.accuse(v, pi, nextTick, c.id, false, arr);
        }
      }
    }
  }

  step() {
    const p = this.p;
    const R = this.R;
    const repActive = p.repMode !== 'none';

    // 1. Resources regrow & clear patch buckets.
    for (let i = 0; i < this.n; i++) {
      const r = R[i];
      let next = r + p.regrowth * r * (1 - r / p.K) + p.seedRegrowth;
      if (next > p.K) next = p.K;
      R[i] = next;
      if (repActive) this.byPatch[i].length = 0;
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

    // 3. Parity fast path when reputation is disabled.
    if (!repActive) {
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
          const child = this.makeCreature(this.birthplace(c.patch), c.energy, g, c.watchful);
          child.from = c.patch;
          survivors.push(child);
        }
        survivors.push(c);
      }
      this.creatures = survivors;
      this.tick++;
      return;
    }

    const nextTick = this.tick + 1;

    // 4. Move and bucket creatures onto patches.
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (this.rand() < p.moveProb) c.patch = this.destination(c.patch);
      this.byPatch[c.patch].push(c);
    }

    // 5. Patch-level eating, mutual aid, gossip-backed ostracism, verification, and accusation.
    for (let i = 0; i < this.n; i++) {
      const arr = this.byPatch[i];
      if (arr.length === 0) continue;
      this.applyPatchInteraction(i, arr, nextTick);
    }

    // 6. Death & reproduction (offspring start with clean reputation).
    const survivors = [];
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i];
      if (c.energy <= 0 || this.rand() < p.deathRate) continue;
      if (c.energy >= p.birthEnergy) {
        c.energy /= 2;
        let g = c.greed + this.gaussian() * p.mutation;
        if (g < 0.001) g = 0.001;
        if (g > 1) g = 1;
        const wat =
          p.watchfulMutation > 0 && this.rand() < p.watchfulMutation
            ? !c.watchful
            : c.watchful;
        const child = this.makeCreature(this.birthplace(c.patch), c.energy, g, wat);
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
    const thr = this.p.greedThreshold;
    const currentTick = this.tick;

    let greedSum = 0;
    let watchful = 0;
    let naive = 0;
    let greedy = 0;
    let latentWatchful = 0;
    let badModestCount = 0;
    let badGreedyCount = 0;
    const bins = new Array(10).fill(0);

    for (let i = 0; i < pop; i++) {
      const c = cs[i];
      greedSum += c.greed;
      bins[Math.min(9, Math.floor(c.greed * 10))]++;
      const isBadNow = c.bad && currentTick - c.badTick <= this.p.memoryTTL;
      if (c.greed > thr) {
        greedy++;
        if (c.watchful) latentWatchful++;
        if (isBadNow) badGreedyCount++;
      } else {
        if (c.watchful) watchful++;
        else naive++;
        if (isBadNow) badModestCount++;
      }
    }

    let rSum = 0;
    for (let i = 0; i < this.n; i++) rSum += this.R[i];

    return {
      tick: currentTick,
      population: pop,
      watchful,
      naive,
      greedy,
      latentWatchful,
      watchfulShare: pop ? watchful / pop : null,
      naiveShare: pop ? naive / pop : null,
      greedyShare: pop ? greedy / pop : null,
      meanGreed: pop ? greedSum / pop : null,
      meanResource: rSum / this.n,
      totalOstracisms: this.totalOstracisms,
      trueOstracisms: this.trueOstracisms,
      wrongfulOstracisms: this.wrongfulOstracisms,
      wrongfulOstracismShare: this.totalOstracisms
        ? this.wrongfulOstracisms / this.totalOstracisms
        : 0,
      totalMutualAid: this.totalMutualAid,
      totalFalseAccusations: this.totalFalseAccusations,
      totalImageAccusations: this.totalImageAccusations,
      totalExonerations: this.totalExonerations,
      badModestCount,
      badGreedyCount,
      greedHistogram: bins,
    };
  }
}
