// Episode 4: Yard-Sale Model (Fair Coin-Flip Wealth Paradox)
// Shared deterministic simulation engine for Node experiments & Nullarium 3D Web Lab.
// References: Chakraborti (2002), Boghosian (2014, 2019), Hayes (2002).

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class YardSaleWorld {
  constructor(opts = {}) {
    this.seed = opts.seed ?? 1;
    this.rng = mulberry32(this.seed);

    this.n = opts.n ?? 1000;
    this.initWealth = opts.initWealth ?? 100;
    this.totalTarget = this.n * this.initWealth;
    this.beta = opts.beta ?? 0.20;

    // Spatial layout: 40 x 25 = 1000 exact tiles (zero empty holes for toroidal Moore 8-neighbors)
    this.gridW = opts.gridW ?? 40;
    this.gridH = opts.gridH ?? 25;
    this.spatial = Boolean(opts.spatial);

    // Controls & biases
    this.centFloor = Boolean(opts.centFloor);
    this.zeta = opts.zeta ?? 0; // Wealth-attained advantage (Boghosian 2017/2019)
    this.headStartCount = opts.headStartCount ?? 0;
    this.headStartMult = opts.headStartMult ?? 1;
    this.skilledCount = opts.skilledCount ?? 0;
    this.skillEdge = opts.skillEdge ?? 0;

    // Policy / redistribution levers (applied at end of each round)
    this.wealthTaxRate = opts.wealthTaxRate ?? 0;
    this.tradeTaxRate = opts.tradeTaxRate ?? 0;
    this.wealthCap = opts.wealthCap ?? 0;

    this.w = new Float64Array(this.n);
    this.skilled = new Uint8Array(this.n);
    this.headStart = new Uint8Array(this.n);
    this.wins = new Uint32Array(this.n);
    this.losses = new Uint32Array(this.n);
    this.sortBuf = new Float64Array(this.n);

    this.round = 0;
    this.totalTrades = 0;
    this.lastTaxCollected = 0;
    this.tradeTaxPool = 0;
    this.maxDrift = 0;

    this._initAgents();
    if (this.spatial) {
      this._buildNeighbors();
    }
  }

  _initAgents() {
    if (this.headStartCount > 0 && this.headStartMult !== 1) {
      const hsVal = this.initWealth * this.headStartMult;
      const rem = this.totalTarget - hsVal * this.headStartCount;
      const others = this.n - this.headStartCount;
      const otherVal = rem / others;
      for (let i = 0; i < this.n; i++) {
        if (i < this.headStartCount) {
          this.w[i] = hsVal;
          this.headStart[i] = 1;
        } else {
          this.w[i] = otherVal;
        }
      }
    } else {
      for (let i = 0; i < this.n; i++) {
        this.w[i] = this.initWealth;
      }
    }
    if (this.centFloor) {
      let sumCents = 0;
      const targetCents = Math.round(this.totalTarget * 100);
      for (let i = 0; i < this.n; i++) {
        const c = Math.round(this.w[i] * 100);
        this.w[i] = c / 100;
        sumCents += c;
      }
      let diff = targetCents - sumCents;
      let idx = 0;
      while (diff !== 0) {
        const step = diff > 0 ? 1 : -1;
        this.w[idx] = Math.round(this.w[idx] * 100 + step) / 100;
        diff -= step;
        idx = (idx + 1) % this.n;
      }
    }
    for (let i = 0; i < Math.min(this.skilledCount, this.n); i++) {
      this.skilled[i] = 1;
    }
  }

  _buildNeighbors() {
    const W = this.gridW;
    const H = this.gridH;
    this.neighbors = new Array(this.n);
    for (let i = 0; i < this.n; i++) {
      const x = i % W;
      const y = Math.floor(i / W);
      const list = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = (x + dx + W) % W;
          const ny = (y + dy + H) % H;
          const j = ny * W + nx;
          if (j < this.n) list.push(j);
        }
      }
      this.neighbors[i] = list;
    }
  }

  _executeTrade(i, j) {
    const wi = this.w[i];
    const wj = this.w[j];
    const wMin = wi < wj ? wi : wj;
    if (wMin <= 0) return;

    let dw = this.beta * wMin;
    if (this.centFloor) {
      const dwCents = Math.round(dw * 100);
      if (dwCents <= 0) return;
      dw = dwCents / 100;
      if (dw > wMin) dw = wMin;
    }

    // Determine probability that agent i wins
    let pI = 0.5;
    if (this.zeta > 0) {
      const sum = wi + wj;
      if (sum > 0) {
        pI += this.zeta * ((wi - wj) / sum);
      }
    }
    if (this.skillEdge !== 0) {
      const si = this.skilled[i];
      const sj = this.skilled[j];
      if (si !== sj) {
        pI += si ? this.skillEdge : -this.skillEdge;
      }
    }
    if (pI < 0) pI = 0;
    else if (pI > 1) pI = 1;

    const iWins = this.rng() < pI;
    const winner = iWins ? i : j;
    const loser = iWins ? j : i;

    if (this.tradeTaxRate > 0) {
      let tax = dw * this.tradeTaxRate;
      if (this.centFloor) tax = Math.round(tax * 100) / 100;
      this.w[loser] -= dw;
      this.w[winner] += dw - tax;
      this.tradeTaxPool += tax;
    } else {
      this.w[loser] -= dw;
      this.w[winner] += dw;
    }
    if (this.centFloor) {
      this.w[loser] = Math.round(this.w[loser] * 100) / 100;
      this.w[winner] = Math.round(this.w[winner] * 100) / 100;
    } else if (this.w[loser] < 0) {
      this.w[loser] = 0;
    }

    this.wins[winner]++;
    this.losses[loser]++;
    this.totalTrades++;
  }

  _applyRedistribution() {
    const n = this.n;
    let taxCollected = 0;

    // 1. Sales / Trade tax pool accumulated during this round
    if (this.tradeTaxPool > 0) {
      const pool = this.tradeTaxPool;
      taxCollected += pool;
      this.tradeTaxPool = 0;
      if (this.centFloor) {
        const poolCents = Math.round(pool * 100);
        const base = Math.floor(poolCents / n);
        let rem = poolCents - base * n;
        for (let i = 0; i < n; i++) {
          this.w[i] = Math.round(this.w[i] * 100 + base) / 100;
        }
        const offset = Math.floor(this.rng() * n);
        for (let k = 0; k < rem; k++) {
          const idx = (offset + k) % n;
          this.w[idx] = Math.round(this.w[idx] * 100 + 1) / 100;
        }
      } else {
        const div = pool / n;
        for (let i = 0; i < n; i++) this.w[i] += div;
      }
    }

    // 2. Wealth tax + equal dividend (Boghosian redistribution chi)
    if (this.wealthTaxRate > 0) {
      const tau = this.wealthTaxRate;
      if (this.centFloor) {
        let poolCents = 0;
        for (let i = 0; i < n; i++) {
          const c = Math.round(this.w[i] * 100);
          const tC = Math.round(c * tau);
          this.w[i] = (c - tC) / 100;
          poolCents += tC;
        }
        taxCollected += poolCents / 100;
        const base = Math.floor(poolCents / n);
        const rem = poolCents - base * n;
        for (let i = 0; i < n; i++) {
          this.w[i] = Math.round(this.w[i] * 100 + base) / 100;
        }
        const offset = Math.floor(this.rng() * n);
        for (let k = 0; k < rem; k++) {
          const idx = (offset + k) % n;
          this.w[idx] = Math.round(this.w[idx] * 100 + 1) / 100;
        }
      } else {
        let pool = 0;
        const keep = 1 - tau;
        for (let i = 0; i < n; i++) {
          const t = this.w[i] * tau;
          this.w[i] *= keep;
          pool += t;
        }
        taxCollected += pool;
        const div = pool / n;
        for (let i = 0; i < n; i++) this.w[i] += div;
      }
    }

    // 3. Hard Wealth Cap with excess redistributed iteratively to uncapped Lums
    if (this.wealthCap > 0) {
      const cap = this.wealthCap;
      let pool = 0;
      for (let i = 0; i < n; i++) {
        if (this.w[i] > cap) {
          pool += this.w[i] - cap;
          this.w[i] = cap;
        }
      }
      taxCollected += pool;
      let guard = 0;
      while (pool > 1e-9 && guard++ < 12) {
        let uncapped = 0;
        for (let i = 0; i < n; i++) {
          if (this.w[i] < cap - 1e-9) uncapped++;
        }
        if (uncapped === 0) break;
        const share = pool / uncapped;
        let leftover = 0;
        for (let i = 0; i < n; i++) {
          if (this.w[i] < cap - 1e-9) {
            const room = cap - this.w[i];
            if (share > room) {
              this.w[i] = cap;
              leftover += share - room;
            } else {
              this.w[i] += share;
            }
          }
        }
        pool = leftover;
      }
    }

    this.lastTaxCollected = taxCollected;
  }

  stepRound() {
    const tradesPerRound = Math.floor(this.n / 2);
    const n = this.n;
    for (let t = 0; t < tradesPerRound; t++) {
      const i = Math.floor(this.rng() * n);
      let j;
      if (this.spatial) {
        const nb = this.neighbors[i];
        j = nb[Math.floor(this.rng() * nb.length)];
      } else {
        j = Math.floor(this.rng() * (n - 1));
        if (j >= i) j++;
      }
      this._executeTrade(i, j);
    }

    this._applyRedistribution();
    this.round++;

    // Conservation drift monitor
    let sum = this.tradeTaxPool;
    for (let i = 0; i < n; i++) sum += this.w[i];
    const drift = Math.abs(sum - this.totalTarget);
    if (drift > this.maxDrift) this.maxDrift = drift;
  }

  metrics() {
    const n = this.n;
    const s = this.sortBuf;
    let sum = 0;
    let below1 = 0;
    let belowCent = 0;
    let richestId = 0;
    let richestVal = -1;
    let skilledSum = 0;

    for (let i = 0; i < n; i++) {
      const val = this.w[i];
      s[i] = val;
      sum += val;
      if (val < 1.0) below1++;
      if (val < 0.01) belowCent++;
      if (val > richestVal) {
        richestVal = val;
        richestId = i;
      }
      if (this.skilled[i]) skilledSum += val;
    }

    s.sort(); // ascending Float64Array sort (fast native numeric sort)

    let weightedSum = 0;
    for (let i = 0; i < n; i++) {
      weightedSum += (i + 1) * s[i];
    }
    const giniRaw = sum > 0 ? (2 * weightedSum) / (n * sum) - (n + 1) / n : 0;
    const gini = Math.max(0, Math.min(1, giniRaw));

    const mid = Math.floor(n / 2);
    const median = n % 2 === 0 ? (s[mid - 1] + s[mid]) * 0.5 : s[mid];

    const top1Count = Math.max(1, Math.round(n * 0.01));
    const top10Count = Math.max(1, Math.round(n * 0.10));
    const bot50Count = Math.floor(n * 0.50);
    const bot90Count = Math.floor(n * 0.90);

    let top1Sum = 0;
    for (let i = n - top1Count; i < n; i++) top1Sum += s[i];
    let top10Sum = 0;
    for (let i = n - top10Count; i < n; i++) top10Sum += s[i];
    let bot50Sum = 0;
    for (let i = 0; i < bot50Count; i++) bot50Sum += s[i];
    let bot90Sum = 0;
    for (let i = 0; i < bot90Count; i++) bot90Sum += s[i];

    const out = {
      round: this.round,
      totalTrades: this.totalTrades,
      totalWealth: sum,
      drift: Math.abs(sum - this.totalTarget),
      maxDrift: this.maxDrift,
      mean: sum / n,
      median,
      gini,
      top1: richestVal,
      richestId,
      richestShare: sum > 0 ? (richestVal / sum) * 100 : 0,
      top1Pct: sum > 0 ? (top1Sum / sum) * 100 : 0,
      top10Pct: sum > 0 ? (top10Sum / sum) * 100 : 0,
      bottom50Pct: sum > 0 ? (bot50Sum / sum) * 100 : 0,
      bottom90Pct: sum > 0 ? (bot90Sum / sum) * 100 : 0,
      below1,
      belowCent,
      lastTaxPct: sum > 0 ? (this.lastTaxCollected / sum) * 100 : 0,
    };

    if (this.headStartCount > 0) {
      const hsW = this.w[0];
      let rank = 1;
      for (let i = 1; i < n; i++) {
        if (this.w[i] > hsW) rank++;
      }
      out.headStartWealth = hsW;
      out.headStartRank = rank;
    }

    if (this.skilledCount > 0) {
      let skilledTop10 = 0;
      let skilledBelow1 = 0;
      const top10Threshold = s[n - top10Count];
      for (let i = 0; i < this.skilledCount; i++) {
        if (this.w[i] >= top10Threshold) skilledTop10++;
        if (this.w[i] < 1.0) skilledBelow1++;
      }
      out.skilledMean = skilledSum / this.skilledCount;
      out.skilledShare = sum > 0 ? (skilledSum / sum) * 100 : 0;
      out.skilledRichest = Boolean(this.skilled[richestId]);
      out.skilledTop10Count = skilledTop10;
      out.skilledBelow1 = skilledBelow1;
    }

    return out;
  }
}
