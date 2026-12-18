/**
 * Pure-Newton Gravitational N-Body Engine (Zero-dependency ES module)
 * Units: km, s, km^3/s^2 (GM) — or arbitrary dimensionless units (e.g., G=1 Figure-8).
 */

export const C_LIGHT_KMS = 299792.458;
export const TDB_MINUS_UTC_SEC = 69.184;

export const BODY_RADII_KM = {
  sun: 695700.0,
  earth: 6371.0,
  moon: 1737.4,
};

const OBLIQUITY_J2000_RAD = (23.4392911 * Math.PI) / 180;
// Earth equatorial J2 and north spin pole vector expressed in Ecliptic/J2000 coordinates
export const EARTH_J2_ECLIPTIC = {
  j2: 1.08262668e-3,
  radiusKm: 6378.137,
  pole: [0, Math.sin(OBLIQUITY_J2000_RAD), Math.cos(OBLIQUITY_J2000_RAD)],
};

// Exact Chenciner & Montgomery (2000) equal-mass Figure-8 initial condition (G=1, m=1, T=6.32591398)
export const FIGURE8_IC = {
  period: 6.32591398,
  bodies: [
    { key: 's1', gm: 1, pos: [0.97000436, -0.24308753, 0], vel: [0.466203685, 0.43236573, 0] },
    { key: 's2', gm: 1, pos: [-0.97000436, 0.24308753, 0], vel: [0.466203685, 0.43236573, 0] },
    { key: 's3', gm: 1, pos: [0, 0, 0], vel: [-0.93240737, -0.86473146, 0] },
  ],
};

// 4th-order symplectic Yoshida integrator weights
const CBRT2 = Math.cbrt(2);
const Y_W0 = -CBRT2 / (2 - CBRT2);
const Y_W1 = 1 / (2 - CBRT2);
const Y_C = [0.5 * Y_W1, 0.5 * (Y_W0 + Y_W1), 0.5 * (Y_W0 + Y_W1), 0.5 * Y_W1];
const Y_D = [Y_W1, Y_W0, Y_W1];

export class NBodySystem {
  /**
   * @param {Array<{key?: string, gm: number, pos: number[], vel: number[]}>} bodies
   * @param {{softening?: number}} opts
   */
  constructor(bodies, opts = {}) {
    this.N = bodies.length;
    this.keys = bodies.map((b, i) => b.key || `b${i}`);
    this.gm = new Float64Array(this.N);
    this.x = new Float64Array(this.N);
    this.y = new Float64Array(this.N);
    this.z = new Float64Array(this.N);
    this.vx = new Float64Array(this.N);
    this.vy = new Float64Array(this.N);
    this.vz = new Float64Array(this.N);

    this.ax = new Float64Array(this.N);
    this.ay = new Float64Array(this.N);
    this.az = new Float64Array(this.N);

    this.softSq = (opts.softening ?? 0) ** 2;
    this.j2 = opts.j2
      ? {
          primaryIdx: opts.j2.primaryIdx,
          targetIdx: opts.j2.targetIdx,
          j2: opts.j2.j2,
          radiusKm: opts.j2.radiusKm,
          pole: [...opts.j2.pole],
        }
      : null;
    this.time = 0;

    for (let i = 0; i < this.N; i++) {
      this.gm[i] = bodies[i].gm;
      this.x[i] = bodies[i].pos[0];
      this.y[i] = bodies[i].pos[1];
      this.z[i] = bodies[i].pos[2];
      this.vx[i] = bodies[i].vel[0];
      this.vy[i] = bodies[i].vel[1];
      this.vz[i] = bodies[i].vel[2];
    }

    this.initEnergy = this.totalEnergy();
  }

  clone() {
    const arr = [];
    for (let i = 0; i < this.N; i++) {
      arr.push({
        key: this.keys[i],
        gm: this.gm[i],
        pos: [this.x[i], this.y[i], this.z[i]],
        vel: [this.vx[i], this.vy[i], this.vz[i]],
      });
    }
    const copy = new NBodySystem(arr, {
      softening: Math.sqrt(this.softSq),
      j2: this.j2,
    });
    copy.time = this.time;
    copy.initEnergy = this.initEnergy;
    return copy;
  }

  computeAccelerations(px = this.x, py = this.y, pz = this.z, ax = this.ax, ay = this.ay, az = this.az) {
    const N = this.N;
    const gm = this.gm;
    const softSq = this.softSq;
    ax.fill(0);
    ay.fill(0);
    az.fill(0);

    for (let i = 0; i < N; i++) {
      const xi = px[i], yi = py[i], zi = pz[i];
      const gmi = gm[i];
      for (let j = i + 1; j < N; j++) {
        const dx = px[j] - xi;
        const dy = py[j] - yi;
        const dz = pz[j] - zi;
        const r2 = dx * dx + dy * dy + dz * dz + softSq;
        const invR3 = 1 / (r2 * Math.sqrt(r2));

        const gmjInv = gm[j] * invR3;
        const gmiInv = gmi * invR3;
        ax[i] += dx * gmjInv;
        ay[i] += dy * gmjInv;
        az[i] += dz * gmjInv;
        ax[j] -= dx * gmiInv;
        ay[j] -= dy * gmiInv;
        az[j] -= dz * gmiInv;
      }
    }

    if (this.j2) {
      const { primaryIdx: ei, targetIdx: mi, j2, radiusKm: RE, pole } = this.j2;
      const dx = px[mi] - px[ei];
      const dy = py[mi] - py[ei];
      const dz = pz[mi] - pz[ei];
      const r2 = dx * dx + dy * dy + dz * dz;
      const r = Math.sqrt(r2);
      const r5 = r2 * r2 * r;
      const zP = dx * pole[0] + dy * pole[1] + dz * pole[2];
      const zP2 = (zP * zP) / r2;
      const factor = (-1.5 * j2 * gm[ei] * RE * RE) / r5;
      const fx = factor * ((1 - 5 * zP2) * dx + 2 * zP * pole[0]);
      const fy = factor * ((1 - 5 * zP2) * dy + 2 * zP * pole[1]);
      const fz = factor * ((1 - 5 * zP2) * dz + 2 * zP * pole[2]);
      ax[mi] += fx;
      ay[mi] += fy;
      az[mi] += fz;
      const ratio = gm[mi] / gm[ei];
      ax[ei] -= fx * ratio;
      ay[ei] -= fy * ratio;
      az[ei] -= fz * ratio;
    }
  }

  /**
   * 4th-order symplectic time-reversible Yoshida integrator.
   */
  stepYoshida4(dt) {
    const N = this.N;
    const x = this.x, y = this.y, z = this.z;
    const vx = this.vx, vy = this.vy, vz = this.vz;
    const ax = this.ax, ay = this.ay, az = this.az;

    for (let stage = 0; stage < 3; stage++) {
      const cDt = Y_C[stage] * dt;
      for (let i = 0; i < N; i++) {
        x[i] += vx[i] * cDt;
        y[i] += vy[i] * cDt;
        z[i] += vz[i] * cDt;
      }
      this.computeAccelerations();
      const dDt = Y_D[stage] * dt;
      for (let i = 0; i < N; i++) {
        vx[i] += ax[i] * dDt;
        vy[i] += ay[i] * dDt;
        vz[i] += az[i] * dDt;
      }
    }
    const c4Dt = Y_C[3] * dt;
    for (let i = 0; i < N; i++) {
      x[i] += vx[i] * c4Dt;
      y[i] += vy[i] * c4Dt;
      z[i] += vz[i] * c4Dt;
    }
    this.time += dt;
  }

  /**
   * Total Newtonian mechanical energy (with G=1 convention; scaled by 1/G in km^3/s^2).
   */
  totalEnergy() {
    const N = this.N;
    let T = 0;
    let V = 0;
    const softSq = this.softSq;
    for (let i = 0; i < N; i++) {
      const v2 = this.vx[i] ** 2 + this.vy[i] ** 2 + this.vz[i] ** 2;
      T += 0.5 * this.gm[i] * v2;
      for (let j = i + 1; j < N; j++) {
        const r = Math.sqrt(
          (this.x[j] - this.x[i]) ** 2 +
            (this.y[j] - this.y[i]) ** 2 +
            (this.z[j] - this.z[i]) ** 2 +
            softSq,
        );
        V -= (this.gm[i] * this.gm[j]) / r;
      }
    }
    if (this.j2) {
      const { primaryIdx: ei, targetIdx: mi, j2, radiusKm: RE, pole } = this.j2;
      const dx = this.x[mi] - this.x[ei];
      const dy = this.y[mi] - this.y[ei];
      const dz = this.z[mi] - this.z[ei];
      const r2 = dx * dx + dy * dy + dz * dz;
      const r = Math.sqrt(r2);
      const zP = dx * pole[0] + dy * pole[1] + dz * pole[2];
      const zP2 = (zP * zP) / r2;
      V += (0.5 * j2 * this.gm[ei] * this.gm[mi] * RE * RE * (3 * zP2 - 1)) / (r2 * r);
    }
    return T + V;
  }

  relativeEnergyDrift() {
    const e = this.totalEnergy();
    return Math.abs(e - this.initEnergy) / (Math.abs(this.initEnergy) + 1e-18);
  }

  distanceKm(i, j) {
    return Math.hypot(this.x[i] - this.x[j], this.y[i] - this.y[j], this.z[i] - this.z[j]);
  }

  /**
   * Exact shadow-axis / Besselian geometry for Solar Eclipse relative to Earth's center.
   */
  eclipseGeometry(sunIdx, earthIdx, moonIdx, useLightTime = true) {
    const ex = this.x[earthIdx], ey = this.y[earthIdx], ez = this.z[earthIdx];
    let sx = this.x[sunIdx], sy = this.y[sunIdx], sz = this.z[sunIdx];
    let mx = this.x[moonIdx], my = this.y[moonIdx], mz = this.z[moonIdx];

    if (useLightTime) {
      const dES0 = Math.hypot(sx - ex, sy - ey, sz - ez);
      const tauS = dES0 / C_LIGHT_KMS;
      sx -= this.vx[sunIdx] * tauS;
      sy -= this.vy[sunIdx] * tauS;
      sz -= this.vz[sunIdx] * tauS;

      const dEM0 = Math.hypot(mx - ex, my - ey, mz - ez);
      const tauM = dEM0 / C_LIGHT_KMS;
      mx -= this.vx[moonIdx] * tauM;
      my -= this.vy[moonIdx] * tauM;
      mz -= this.vz[moonIdx] * tauM;
    }

    // Apparent angular separation & distances from Earth's center (between Sun_app and Moon_app)
    const esx = sx - ex, esy = sy - ey, esz = sz - ez;
    const emx = mx - ex, emy = my - ey, emz = mz - ez;
    const dES = Math.hypot(esx, esy, esz);
    const dEM = Math.hypot(emx, emy, emz);
    const cosSep = Math.max(-1, Math.min(1, (esx * emx + esy * emy + esz * emz) / (dES * dEM)));
    const sepDeg = (Math.acos(cosSep) * 180) / Math.PI;

    // Shadow axis ray from Sun_app -> Moon_app
    const smx = mx - sx, smy = my - sy, smz = mz - sz;
    const dSM = Math.hypot(smx, smy, smz);
    const ux = smx / dSM, uy = smy / dSM, uz = smz / dSM;

    // Vector from Moon_app to Earth center
    const wx = ex - mx, wy = ey - my, wz = ez - mz;
    const sAlong = wx * ux + wy * uy + wz * uz; // positive when Earth is on night/shadow side of Moon

    if (sAlong <= 0) {
      return {
        onShadowSide: false,
        dAxisKm: Infinity,
        gamma: Infinity,
        sepDeg,
        dESKm: dES,
        dEMKm: dEM,
        type: 'NONE',
        umbraRadiusKm: 0,
        penumbraRadiusKm: 0,
      };
    }

    const px = wx - sAlong * ux;
    const py = wy - sAlong * uy;
    const pz = wz - sAlong * uz;
    const dAxisKm = Math.hypot(px, py, pz);
    const gamma = dAxisKm / BODY_RADII_KM.earth;

    // Umbra/antumbra radius at Earth's sub-solar surface (closest to Moon along ray)
    // Distance from the Moon to where the shadow axis meets Earth's surface (falls back to the
    // nearest surface point when the axis misses Earth). Matters for high-gamma eclipses.
    const REs = BODY_RADII_KM.earth;
    const sSurface = Math.max(0, sAlong - Math.sqrt(Math.max(0, REs * REs - dAxisKm * dAxisKm)));
    const umbraRadiusKm =
      BODY_RADII_KM.moon - ((BODY_RADII_KM.sun - BODY_RADII_KM.moon) * sSurface) / dSM;
    const penumbraRadiusKm =
      BODY_RADII_KM.moon + ((BODY_RADII_KM.sun + BODY_RADII_KM.moon) * sSurface) / dSM;

    let type = 'NONE';
    if (dAxisKm < BODY_RADII_KM.earth + Math.abs(umbraRadiusKm)) {
      type = umbraRadiusKm >= 0 ? 'TOTAL' : 'ANNULAR';
    } else if (dAxisKm < BODY_RADII_KM.earth + penumbraRadiusKm) {
      type = 'PARTIAL';
    }

    return {
      onShadowSide: true,
      dAxisKm,
      gamma,
      sepDeg,
      dESKm: dES,
      dEMKm: dEM,
      umbraRadiusKm,
      penumbraRadiusKm,
      type,
    };
  }
}
