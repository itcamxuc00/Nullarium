// Broadcast Cinema Director for Nullarium Physics #2 (3-Body Problem & 2027 Eclipses)
// Driven deterministically by render-phys02.mjs via ?cinema=1

const api = window.__eclipseApi;
if (!api) throw new Error('cinema-director.js requires window.__eclipseApi from index.html?cinema=1');

const {
  THREE, scene, camera, controls, renderer, composer, bloomPass, state,
  NASA_BODIES, IDX, EPOCH_UTC_MS, EARTH_UNIT_KM, EARTH_HILL_KM, FIGURE8_IC,
  NBodySystem, propagateFast, nasaOpts, computePeakObserverICRF,
  loadPreset, setCameraView, setSpeed, stepSimulation, updateSceneAndHud,
  rebuildPlanetOrbits, updateTrailGeometry, icrfToThree, mapSolarRadiusAU,
  nasaGroup, chaosGroup, earthGroup, earthMesh, moonMesh, sunMesh, skyGroup,
  eclipticGroup, hillGroup, shadowGroup, labelsGroup, sunLabels,
  chaosStars, chaosTrails, moonTrailPts, moonTrailLine, planetMeshes, planetRings,
  setDrawer, setSunLabelsHidden, getBinaryObjects,
} = api;

// Load synced speech & chapter timeline
const tlResp = await fetch('/sim/phys02-timeline.json');
if (!tlResp.ok) throw new Error(`Failed to load /sim/phys02-timeline.json: ${tlResp.status}`);
const timeline = await tlResp.json();
const C = timeline.cues;
const SEGS = Object.fromEntries(timeline.chapters.map(ch => [ch.slug, ch]));

setDrawer(false);
setSunLabelsHidden();

// Capture real WebGL telephoto Feb 6, 2027 Annular Ring of Fire image once for Act 2 split-screen
function captureFeb6AnnularDataUrl() {
  loadPreset('eclipse_feb2027');
  const peakSec = (Date.parse('2027-02-06T15:59:38Z') - EPOCH_UTC_MS) / 1000;
  state.sim = propagateFast(NASA_BODIES, peakSec, nasaOpts());
  state.skyObserver = computePeakObserverICRF(NASA_BODIES, '2027-02-06T15:59:38Z');
  setCameraView('sky');
  state.skyFov = 1.65;
  camera.fov = 1.65;
  camera.updateProjectionMatrix();
  document.getElementById('togLabels').checked = false;
  updateSceneAndHud();
  composer.render();
  return renderer.domElement.toDataURL('image/png');
}
const feb6SnapshotUrl = captureFeb6AnnularDataUrl();

// Build responsive 1280x720 reference HUD scaled cleanly to any viewport (720p -> 4K)
const styleEl = document.createElement('style');
styleEl.textContent = `
  #cinemaHud {
    position: fixed;
    top: 0;
    left: 0;
    width: 1280px;
    height: 720px;
    transform-origin: 0 0;
    z-index: 40;
    pointer-events: none;
    font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    color: #eef2ff;
  }
  .cn-vignette {
    position: absolute;
    inset: 0;
    background: radial-gradient(circle at 50% 48%, transparent 56%, rgba(2, 4, 10, 0.52) 100%);
  }
  .cn-top {
    position: absolute;
    top: 24px;
    left: 28px;
    right: 28px;
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
  }
  .cn-brand {
    display: flex;
    flex-direction: column;
    gap: 5px;
    text-shadow: 0 2px 14px rgba(0, 0, 0, 0.85);
  }
  .cn-eyebrow {
    font-family: 'JetBrains Mono', monospace;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.16em;
    color: #38bdf8;
    text-transform: uppercase;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .cn-pill {
    padding: 3px 10px;
    border-radius: 999px;
    font-size: 10.5px;
    letter-spacing: 0.1em;
    background: rgba(56, 189, 248, 0.15);
    border: 1px solid rgba(56, 189, 248, 0.45);
    color: #7dd3fc;
  }
  .cn-title {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: -0.02em;
    color: #f8fafc;
  }
  .cn-clock {
    text-align: right;
    padding: 10px 16px;
    border-radius: 12px;
    background: rgba(8, 12, 24, 0.80);
    border: 1px solid rgba(148, 163, 184, 0.22);
    backdrop-filter: blur(12px);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
    min-width: 215px;
  }
  .cn-clk-k {
    font-family: 'JetBrains Mono', monospace;
    font-size: 10px;
    letter-spacing: 0.13em;
    text-transform: uppercase;
    color: #94a3b8;
  }
  .cn-clk-v {
    font-family: 'JetBrains Mono', monospace;
    font-size: 19px;
    font-weight: 700;
    color: #f8fafc;
    margin-top: 2px;
    font-variant-numeric: tabular-nums;
  }
  .cn-clk-s {
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    color: #fbbf24;
    margin-top: 2px;
    font-variant-numeric: tabular-nums;
  }

  /* Hero Bottom Banner */
  .cn-banner {
    position: absolute;
    left: 50%;
    bottom: 42px;
    transform: translateX(-50%);
    padding: 14px 26px;
    border-radius: 14px;
    background: rgba(7, 11, 22, 0.88);
    border: 1px solid rgba(56, 189, 248, 0.48);
    box-shadow: 0 16px 46px rgba(0, 0, 0, 0.68);
    text-align: center;
    backdrop-filter: blur(12px);
    display: none;
  }
  .cn-banner-k {
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    letter-spacing: 0.16em;
    text-transform: uppercase;
    color: #38bdf8;
  }
  .cn-banner-v {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 27px;
    font-weight: 700;
    letter-spacing: -0.01em;
    color: #ffffff;
    margin-top: 4px;
  }
  .cn-banner-s {
    font-family: 'JetBrains Mono', monospace;
    font-size: 12.5px;
    color: #cbd5e1;
    margin-top: 4px;
  }

  /* Floating Right/Left Data Cards */
  .cn-card {
    position: absolute;
    top: 116px;
    right: 32px;
    width: 410px;
    padding: 18px 20px;
    border-radius: 16px;
    background: rgba(8, 12, 24, 0.88);
    border: 1px solid rgba(148, 163, 184, 0.24);
    box-shadow: 0 20px 52px rgba(0, 0, 0, 0.62);
    backdrop-filter: blur(14px);
    display: none;
  }
  .cn-card.left {
    right: auto;
    left: 28px;
  }
  .cn-card-h {
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.14em;
    text-transform: uppercase;
    color: #38bdf8;
    margin-bottom: 10px;
    display: flex;
    justify-content: space-between;
  }
  .cn-row {
    padding: 10px 12px;
    border-radius: 10px;
    background: rgba(15, 23, 42, 0.72);
    border: 1px solid rgba(148, 163, 184, 0.15);
    margin-bottom: 9px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
  }
  .cn-row:last-child { margin-bottom: 0; }
  .cn-row.active {
    border-color: rgba(52, 211, 153, 0.65);
    background: rgba(16, 185, 129, 0.14);
  }
  .cn-row.warn {
    border-color: rgba(251, 191, 36, 0.55);
    background: rgba(245, 158, 11, 0.12);
  }
  .cn-row.danger {
    border-color: rgba(251, 113, 133, 0.55);
    background: rgba(244, 63, 94, 0.13);
  }
  .cn-row-l { font-size: 13.5px; font-weight: 600; color: #f1f5f9; }
  .cn-row-sub { font-family: 'JetBrains Mono', monospace; font-size: 10.5px; color: #94a3b8; margin-top: 2px; }
  .cn-row-r {
    font-family: 'JetBrains Mono', monospace;
    font-size: 13.5px;
    font-weight: 700;
    text-align: right;
    white-space: nowrap;
  }

  /* Stat Chips Strip */
  .cn-chips {
    position: absolute;
    left: 28px;
    bottom: 34px;
    display: none;
    gap: 12px;
    flex-wrap: wrap;
    max-width: 1220px;
  }
  .cn-chip {
    padding: 10px 15px;
    border-radius: 11px;
    background: rgba(8, 12, 24, 0.88);
    border: 1px solid rgba(148, 163, 184, 0.24);
    backdrop-filter: blur(10px);
  }
  .cn-chip-k { font-family: 'JetBrains Mono', monospace; font-size: 10px; text-transform: uppercase; letter-spacing: 0.12em; color: #94a3b8; }
  .cn-chip-v { font-family: 'Space Grotesk', sans-serif; font-size: 18px; font-weight: 700; color: #f8fafc; margin-top: 2px; }

  /* Split-screen Act 2 Optical Comparison */
  #cnSplit {
    position: absolute;
    inset: 0;
    display: none;
  }
  #cnSplitLeft {
    position: absolute;
    top: 0; left: 0; bottom: 0;
    width: 50%;
    overflow: hidden;
    border-right: 2px solid rgba(255, 255, 255, 0.28);
    background: #02040a;
  }
  #cnSplitLeft img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    transform-origin: center center;
  }
  .cn-split-tag {
    position: absolute;
    bottom: 44px;
    width: 470px;
    padding: 14px 18px;
    border-radius: 14px;
    background: rgba(7, 11, 22, 0.88);
    border: 1px solid rgba(148, 163, 184, 0.25);
    backdrop-filter: blur(12px);
  }
  .cn-split-tag.left { left: 85px; border-color: rgba(251, 191, 36, 0.52); }
  .cn-split-tag.right { right: 85px; border-color: rgba(56, 189, 248, 0.55); }

  /* End Screen Overlay */
  #cnEndScreen {
    position: absolute;
    inset: 0;
    display: none;
    background: linear-gradient(90deg, rgba(4, 6, 13, 0.88) 0%, rgba(4, 6, 13, 0.62) 48%, rgba(4, 6, 13, 0.82) 100%);
  }
  .cn-es-left {
    position: absolute;
    left: 64px;
    top: 185px;
    width: 520px;
  }
  .cn-es-logo {
    font-family: 'Space Grotesk', sans-serif;
    font-size: 46px;
    font-weight: 700;
    letter-spacing: -0.03em;
    color: #ffffff;
  }
  .cn-es-sub {
    margin-top: 14px;
    font-size: 20px;
    line-height: 1.45;
    color: #cbd5e1;
  }
  .cn-es-url {
    display: inline-block;
    margin-top: 22px;
    padding: 9px 18px;
    border-radius: 999px;
    background: rgba(56, 189, 248, 0.16);
    border: 1px solid rgba(56, 189, 248, 0.55);
    font-family: 'JetBrains Mono', monospace;
    font-size: 16px;
    font-weight: 600;
    color: #7dd3fc;
  }
  /* Empty clickable area for YouTube native End Screen video element */
  .cn-es-frame {
    position: absolute;
    right: 68px;
    top: 155px;
    width: 492px;
    height: 277px;
    border-radius: 16px;
    border: 2px solid rgba(56, 189, 248, 0.48);
    box-shadow: 0 0 42px rgba(56, 189, 248, 0.18), inset 0 0 28px rgba(56, 189, 248, 0.08);
    background: rgba(6, 10, 20, 0.25);
  }
  .cn-es-subring {
    position: absolute;
    right: 244px;
    bottom: 108px;
    width: 140px;
    height: 140px;
    border-radius: 50%;
    border: 2px dashed rgba(251, 191, 36, 0.45);
    background: rgba(6, 10, 20, 0.20);
  }
`;
document.head.appendChild(styleEl);

const hud = document.createElement('div');
hud.id = 'cinemaHud';
hud.innerHTML = `
  <div class="cn-vignette"></div>
  <div id="cnSplit">
    <div id="cnSplitLeft">
      <img id="cnSplitImg" src="${feb6SnapshotUrl}" alt="Feb 6 Annular Eclipse" />
    </div>
    <div class="cn-split-tag left">
      <div class="cn-clk-k" style="color:#fbbf24">FEB 6, 2027 · APOGEE (FAR POINT)</div>
      <div class="cn-banner-v" style="font-size:22px;margin-top:3px">Annular Ring of Fire · 86.3%</div>
      <div class="cn-banner-s">Distance 402,706 km · ☾ 0.502° vs ☀ 0.540°</div>
    </div>
    <div class="cn-split-tag right" id="cnSplitRightTag">
      <div class="cn-clk-k" style="color:#38bdf8">AUG 2, 2027 · PERIGEE (NEAR POINT)</div>
      <div class="cn-banner-v" style="font-size:22px;margin-top:3px">Total Solar Eclipse · 100.0%</div>
      <div class="cn-banner-s">Distance 357,384 km · ☾ 0.567° vs ☀ 0.525° · 6m 23s</div>
    </div>
  </div>
  <div class="cn-top" id="cnTop">
    <div class="cn-brand">
      <div class="cn-eyebrow"><span id="cnEyebrow">NULLARIUM · NASA DE441</span><span class="cn-pill" id="cnPill">HOOK</span></div>
      <div class="cn-title" id="cnTitle">Aug 2, 2027 — Total Solar Eclipse</div>
    </div>
    <div class="cn-clock" id="cnClock">
      <div class="cn-clk-k" id="cnClkK">UTC CLOCK</div>
      <div class="cn-clk-v" id="cnClkV">2027-08-02 10:06:35</div>
      <div class="cn-clk-s" id="cnClkS">MOON 357,384 km · TOTALITY</div>
    </div>
  </div>
  <div class="cn-card" id="cnCard"></div>
  <div class="cn-card left" id="cnCardLeft"></div>
  <div class="cn-chips" id="cnChips"></div>
  <div class="cn-banner" id="cnBanner">
    <div class="cn-banner-k" id="cnBanK"></div>
    <div class="cn-banner-v" id="cnBanV"></div>
    <div class="cn-banner-s" id="cnBanS"></div>
  </div>
  <div id="cnEndScreen">
    <div class="cn-es-left">
      <div class="cn-es-logo">NULLARIUM</div>
      <div class="cn-es-sub">What happens when simple mathematical rules govern <strong>1,000 living creatures</strong> instead of planets?</div>
      <div class="cn-es-url">nullarium.dev/eclipse</div>
    </div>
    <div class="cn-es-frame"></div>
    <div class="cn-es-subring"></div>
  </div>
`;
document.body.appendChild(hud);

function scaleHud() {
  hud.style.transform = `scale(${window.innerWidth / 1280})`;
}
scaleHud();
window.addEventListener('resize', scaleHud);

const el = id => document.getElementById(id);

function resetAllOverlays() {
  camera.clearViewOffset();
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  el('cnSplit').style.display = 'none';
  el('cnEndScreen').style.display = 'none';
  el('cnCard').style.display = 'none';
  el('cnCardLeft').style.display = 'none';
  el('cnChips').style.display = 'none';
  el('cnBanner').style.display = 'none';
  el('cnTop').style.display = 'flex';
  el('cnEyebrow').textContent = 'NULLARIUM · NASA DE441';
  // Restore star scales if mutated by Binary scene
  for (let i = 0; i < 3; i++) chaosStars[i].scale.setScalar(1);
}

function setFractionalViewOffset(fracX) {
  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 720;
  camera.setViewOffset(w, h, fracX * w, 0, w, h);
}

function formatUtc(ms) {
  const d = new Date(ms);
  const p = n => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}`;
}

function setSimClockHud(k, v, s) {
  el('cnClkK').textContent = k;
  el('cnClkV').textContent = v;
  el('cnClkS').textContent = s;
}

function placeSunlitEarthCamera(dist, angleOffset, elevOffset = 0.16) {
  const sunDir = icrfToThree(
    state.sim.x[IDX.sun] - state.sim.x[IDX.earth],
    state.sim.y[IDX.sun] - state.sim.y[IDX.earth],
    state.sim.z[IDX.sun] - state.sim.z[IDX.earth]
  ).normalize();
  const dir = sunDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angleOffset);
  dir.y += elevOffset;
  controls.target.set(0, 0, 0);
  camera.position.copy(dir.normalize().multiplyScalar(dist));
  camera.lookAt(0, 0, 0);
}

function placeOrbitalCamera(dist, azim, elev) {
  controls.target.set(0, 0, 0);
  const c = Math.cos(elev);
  camera.position.set(
    dist * c * Math.sin(azim),
    dist * Math.sin(elev),
    dist * c * Math.cos(azim)
  );
  camera.lookAt(0, 0, 0);
}

// Track current active sub-shot so transitions happen once cleanly
let activeSeg = 'seg_01';
let activeShot = '';
let fig8NudgeDone = false;
let binaryTrailPrimed = false;

function resetShotState(slug) {
  activeSeg = slug;
  activeShot = '';
  fig8NudgeDone = false;
  binaryTrailPrimed = false;
  resetAllOverlays();
}

function appendChaosTrails(minDist = 0.025) {
  for (let i = 0; i < 3; i++) {
    const v = new THREE.Vector3(state.sim.x[i], state.sim.z[i], -state.sim.y[i]);
    const pts = chaosTrails[i].pts;
    const last = pts[pts.length - 1];
    if (!last || last.distanceTo(v) > minDist) {
      updateTrailGeometry(chaosTrails[i].line, pts, v);
    }
  }
}

function prewarmTrails(nSteps, stepDt, sampleEvery = 1) {
  for (let k = 0; k < nSteps; k++) {
    state.sim.stepYoshida4(stepDt);
    if (k % sampleEvery === 0) {
      if (state.mode === 'nasa') {
        updateSceneAndHud();
      } else {
        appendChaosTrails(0.015);
      }
    }
  }
}

function enterShot(shotId) {
  if (activeShot === shotId) return;
  activeShot = shotId;
  resetAllOverlays();
  document.getElementById('togLabels').checked = true;
  document.getElementById('togTrails').checked = true;
  document.getElementById('togBloom').checked = true;
  document.getElementById('togHill').checked = false;
  document.getElementById('togEcliptic').checked = true;
  document.getElementById('togCone').checked = true;

  if (shotId === 's1_earth') {
    loadPreset('eclipse_aug2027');
    const sec = (Date.parse('2027-08-02T10:06:30Z') - EPOCH_UTC_MS) / 1000;
    state.sim = propagateFast(NASA_BODIES, sec, nasaOpts());
    state.skyObserver = computePeakObserverICRF(NASA_BODIES, '2027-08-02T10:06:39Z');
    setCameraView('earth');
    state.speed = 6;
    el('cnPill').textContent = '01 · AUG 2, 2027 ECLIPSE';
    el('cnTitle').textContent = 'Moon Shadow Over North Africa';
  } else if (shotId === 's1_shadow') {
    loadPreset('eclipse_aug2027');
    const sec = (Date.parse('2027-08-02T10:05:55Z') - EPOCH_UTC_MS) / 1000;
    state.sim = propagateFast(NASA_BODIES, sec, nasaOpts());
    setCameraView('shadow');
    state.speed = 4;
    el('cnPill').textContent = '01 · MOON SHADOW CONE';
    el('cnTitle').textContent = 'Umbra Locking Onto Earth';
  } else if (shotId === 's1_sky') {
    loadPreset('eclipse_aug2027');
    const sec = (Date.parse('2027-08-02T10:03:55Z') - EPOCH_UTC_MS) / 1000;
    state.sim = propagateFast(NASA_BODIES, sec, nasaOpts());
    state.skyObserver = computePeakObserverICRF(NASA_BODIES, '2027-08-02T10:06:39Z');
    setCameraView('sky');
    state.skyFov = 1.9;
    camera.fov = 1.9;
    camera.updateProjectionMatrix();
    state.speed = 15;
    el('cnPill').textContent = '01 · TELEPHOTO SKY CAM';
    el('cnTitle').textContent = 'Simulated Without Lookup Tables';
  } else if (shotId === 's2_earth_live') {
    loadPreset('live');
    setCameraView('earth');
    state.liveSync = false;
    state.speed = 120;
    el('cnPill').textContent = 'ACT 1 · NASA HORIZONS SEED';
    el('cnTitle').textContent = 'Single Snapshot: Dec 18, 2026 (DE441)';
  } else if (shotId === 's2_solar') {
    loadPreset('solar_fast');
    setCameraView('solar');
    state.speed = 3888000; // ~45 d/s
    document.getElementById('togLabels').checked = true;
    prewarmTrails(20, 40000);
    el('cnPill').textContent = 'ACT 1 · PRECISION LADDER';
    el('cnTitle').textContent = '3-Body vs 10-Body (+ Planets)';
  } else if (shotId === 's2_bulge') {
    loadPreset('live');
    setCameraView('earth');
    state.liveSync = false;
    state.speed = 400;
    el('cnPill').textContent = 'ACT 1 · EARTH J2 OBLATENESS';
    el('cnTitle').textContent = 'Equatorial Bulge (+21 km) Lock';
  } else if (shotId === 's2_africa') {
    loadPreset('eclipse_aug2027');
    const sec = (Date.parse('2027-08-02T10:06:25Z') - EPOCH_UTC_MS) / 1000;
    state.sim = propagateFast(NASA_BODIES, sec, nasaOpts());
    setCameraView('earth');
    state.speed = 4;
    el('cnPill').textContent = 'ACT 1 · EGYPT CORRIDOR';
    el('cnTitle').textContent = '258 km Total Eclipse Path';
  } else if (shotId === 's2_sky_totality') {
    loadPreset('eclipse_aug2027');
    const sec = (Date.parse('2027-08-02T10:05:55Z') - EPOCH_UTC_MS) / 1000;
    state.sim = propagateFast(NASA_BODIES, sec, nasaOpts());
    state.skyObserver = computePeakObserverICRF(NASA_BODIES, '2027-08-02T10:06:39Z');
    setCameraView('sky');
    state.skyFov = 1.85;
    camera.fov = 1.85;
    camera.updateProjectionMatrix();
    state.speed = 2.5;
    el('cnPill').textContent = 'ACT 1 · SKY CAM TOTALITY';
    el('cnTitle').textContent = 'Inside the Shadow Corridor';
  } else if (shotId === 's3_nodes') {
    loadPreset('eclipse_aug2027');
    const sec = (Date.parse('2027-07-26T00:00:00Z') - EPOCH_UTC_MS) / 1000;
    state.sim = propagateFast(NASA_BODIES, sec, nasaOpts());
    rebuildPlanetOrbits(state.sim);
    setCameraView('orbit');
    document.getElementById('togEcliptic').checked = true;
    document.getElementById('togCone').checked = true;
    state.speed = 172800; // 2 d/s
    el('cnPill').textContent = 'ACT 2 · 5.14° TILT';
    el('cnTitle').textContent = 'Why Eclipses Only Happen at Nodes';
  } else if (shotId === 's3_split') {
    loadPreset('eclipse_aug2027');
    const sec = (Date.parse('2027-08-02T10:06:38Z') - EPOCH_UTC_MS) / 1000;
    state.sim = propagateFast(NASA_BODIES, sec, nasaOpts());
    state.skyObserver = computePeakObserverICRF(NASA_BODIES, '2027-08-02T10:06:39Z');
    setCameraView('sky');
    state.skyFov = 1.65;
    camera.fov = 1.65;
    camera.updateProjectionMatrix();
    setFractionalViewOffset(-0.25);
    state.speed = 0.5;
    el('cnPill').textContent = 'ACT 2 · 400× COINCIDENCE';
    el('cnTitle').textContent = 'Feb 6 Annular vs Aug 2 Total';
  } else if (shotId === 's3_apollo') {
    loadPreset('live');
    setCameraView('orbit');
    document.getElementById('togEcliptic').checked = false;
    state.liveSync = false;
    state.speed = 259200; // 3 d/s
    el('cnPill').textContent = 'ACT 2 · APOLLO LASER RANGING';
    el('cnTitle').textContent = 'Moon Receding +3.8 cm / Year';
  } else if (shotId === 's4_poincare') {
    loadPreset('solar_fast');
    setCameraView('solar');
    state.speed = 2160000; // 25 d/s
    prewarmTrails(18, 40000);
    el('cnPill').textContent = 'ACT 3 · POINCARÉ & YOSHIDA-4';
    el('cnTitle').textContent = 'No Shortcut Formula — Slice by Slice';
  } else if (shotId === 's4_hill_bound') {
    loadPreset('live');
    setCameraView('orbit');
    document.getElementById('togHill').checked = true;
    document.getElementById('togEcliptic').checked = false;
    state.liveSync = false;
    state.speed = 432000; // 5 d/s
    el('cnPill').textContent = 'ACT 3 · CHEAT CODE #1: DISTANCE';
    el('cnTitle').textContent = 'Inside Earth\'s 1.5M km Hill Sphere';
  } else if (shotId === 's4_hill_break') {
    loadPreset('hill_break');
    setCameraView('orbit');
    document.getElementById('togHill').checked = true;
    document.getElementById('togEcliptic').checked = false;
    state.speed = 1036800; // 12 d/s -> crosses 118d & leaves Hill Sphere smoothly
    el('cnPill').textContent = 'ACT 3 · MOON AT 2.0× (771k km)';
    el('cnTitle').textContent = 'Solar Tides Rip the Moon Free';
  } else if (shotId === 's4_mass_solar') {
    loadPreset('solar_fast');
    setCameraView('solar');
    state.speed = 2160000;
    prewarmTrails(15, 40000);
    el('cnPill').textContent = 'ACT 3 · CHEAT CODE #2: MASS';
    el('cnTitle').textContent = '333,000 : 1 : 0.012 Hierarchy';
  } else if (shotId === 's4_binary') {
    loadPreset('figure8');
    // Custom 333,000x Earth binary + Moon orbiting Earth calmly!
    state.sim = new NBodySystem([
      { key: 'sun',   gm: 1.0,  pos: [-0.90, 0.0, 0.0], vel: [0.0, -0.527, 0.0] },
      { key: 'earth', gm: 1.0,  pos: [0.90,  0.0, 0.0], vel: [0.0,  0.527, 0.0] },
      { key: 'moon',  gm: 1e-6, pos: [1.10,  0.0, 0.0], vel: [0.0,  0.527 + Math.sqrt(1.0 / 0.20), 0.0] },
    ], { softening: 0.003 });
    state.speed = 0; // stepped manually for crisp calm waltz
    chaosStars[0].scale.setScalar(1.30);
    chaosStars[1].scale.setScalar(1.30);
    chaosStars[2].scale.setScalar(0.55);
    el('cnEyebrow').textContent = 'NULLARIUM · MASS HIERARCHY TEST';
    el('cnPill').textContent = 'ACT 3 · EARTH = 333,000×';
    el('cnTitle').textContent = 'Twist: Calm Binary — Moon Bound 10+ Years';
  } else if (shotId === 's4_three_suns') {
    loadPreset('three_suns');
    state.speed = 0; // stepped manually so slingshot hits cleanly on cue
    el('cnEyebrow').textContent = 'NULLARIUM · 3-BODY CHAOS';
    el('cnPill').textContent = 'ACT 3 · 1:1:1 EQUAL MASSES';
    el('cnTitle').textContent = 'Three Suns Chaos — Slingshot Ejection';
  } else if (shotId === 's5_figure8') {
    loadPreset('figure8');
    state.speed = 0; // stepped manually
    prewarmTrails(90, 0.06);
    state.sim.time = 0;
    el('cnEyebrow').textContent = 'NULLARIUM · 3-BODY CHOREOGRAPHY';
    el('cnPill').textContent = 'ACT 4 · CHENCINER–MONTGOMERY';
    el('cnTitle').textContent = 'The Eternal Figure-8 Exception';
  } else if (shotId === 's6_honest') {
    loadPreset('solar_fast');
    setCameraView('solar');
    state.speed = 2160000;
    prewarmTrails(20, 40000);
    el('cnPill').textContent = 'ACT 5 · HONEST LIMITS';
    el('cnTitle').textContent = 'Multi-Million-Year Lyapunov Horizon';
  } else if (shotId === 's6_live_earth') {
    loadPreset('live');
    setCameraView('earth');
    state.liveSync = false;
    state.speed = 180;
    el('cnPill').textContent = 'ACT 5 · NULLARIUM.DEV/ECLIPSE';
    el('cnTitle').textContent = 'Live Interactive 3D Solar System';
  }
}

function updateDirector(masterSec, dt) {
  // ---------------- SEG 01: HOOK (0.00 -> 51.87) ----------------
  if (masterSec < SEGS.seg_01.end) {
    if (masterSec < 9.5) {
      enterShot('s1_earth');
      const u = masterSec / 9.5;
      stepSimulation(dt);
      const sunDir = icrfToThree(
        state.sim.x[IDX.sun] - state.sim.x[IDX.earth],
        state.sim.y[IDX.sun] - state.sim.y[IDX.earth],
        state.sim.z[IDX.sun] - state.sim.z[IDX.earth]
      ).normalize();
      const dir = sunDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.45 + u * 0.28);
      dir.y += 0.14 + u * 0.05;
      camera.position.copy(dir.normalize().multiplyScalar(1.85 - u * 0.18));
      controls.target.set(0, 0, 0);
      camera.lookAt(0, 0, 0);
      updateSceneAndHud();
      setSimClockHud('AUG 2, 2027 · UTC', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), 'UMBRA OVER EGYPT · 258 km');
    } else if (masterSec < C.hook_nasa_snapshot.start - 0.3) {
      enterShot('s1_shadow');
      const u = (masterSec - 9.5) / (C.hook_nasa_snapshot.start - 9.8);
      stepSimulation(dt);
      updateSceneAndHud();
      const emVis = icrfToThree(
        state.sim.x[IDX.moon] - state.sim.x[IDX.earth],
        state.sim.y[IDX.moon] - state.sim.y[IDX.earth],
        state.sim.z[IDX.moon] - state.sim.z[IDX.earth]
      ).divideScalar(EARTH_UNIT_KM);
      controls.target.copy(emVis).multiplyScalar(0.45);
      const side = new THREE.Vector3(-emVis.z, 0, emVis.x).normalize();
      const pos = controls.target.clone().addScaledVector(side, 6.4 - u * 0.7).add(new THREE.Vector3(0, 1.8 - u * 0.4, 0));
      camera.position.copy(pos);
      camera.lookAt(controls.target);
      setSimClockHud('SHADOW GEOMETRY', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), `EARTH–MOON ${Math.round(emVis.length() * EARTH_UNIT_KM).toLocaleString()} km`);
    } else {
      enterShot('s1_sky');
      // Ease sky camera smoothly toward totality lock right around hook_two_sec
      stepSimulation(dt);
      updateSceneAndHud();
      const covTxt = document.getElementById('statusText').textContent || 'SKY CAM';
      setSimClockHud('TELEPHOTO SKY CAM', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), covTxt.replace('SKY CAM · ', ''));
      if (masterSec >= C.hook_two_sec.start - 0.4) {
        el('cnBanner').style.display = 'block';
        el('cnBanK').textContent = 'ZERO LOOKUP TABLES · PURE GRAVITY CODE';
        el('cnBanV').textContent = 'FROM NASA SNAPSHOT TO TOTALITY: WITHIN 2s';
        el('cnBanS').textContent = '10-Body Symplectic Yoshida-4 + Earth J2 · 2027-08-02 10:06 UTC';
      }
    }
    return;
  }

  // ---------------- SEG 02: ACT 1 (51.87 -> 182.50) ----------------
  if (masterSec < SEGS.seg_02.end) {
    if (masterSec < C.a1_3body.start - 7.5) {
      enterShot('s2_earth_live');
      const u = (masterSec - SEGS.seg_02.start) / (C.a1_3body.start - 7.5 - SEGS.seg_02.start);
      stepSimulation(dt);
      placeSunlitEarthCamera(1.92 - u * 0.15, -0.75 + u * 0.45, 0.18);
      updateSceneAndHud();
      setSimClockHud('INITIAL SNAPSHOT', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), 'SIZES & DISTANCES NOT TO SCALE');
    } else if (masterSec < C.a1_bulge.start - 0.5) {
      enterShot('s2_solar');
      const u = (masterSec - (C.a1_3body.start - 7.5)) / (C.a1_bulge.start - 0.5 - (C.a1_3body.start - 7.5));
      stepSimulation(dt);
      placeOrbitalCamera(26 - u * 3.5, 0.35 + u * 0.65, 0.62 - u * 0.08);
      updateSceneAndHud();
      setSimClockHud('SOLAR INTEGRATOR', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), '8 PLANETS + HELICAL MOON');

      if (masterSec >= C.a1_3body.start - 0.5) {
        const show48 = masterSec >= C.a1_48s.start - 0.4;
        const show10 = masterSec >= C.a1_7planets.start - 0.4;
        const show14 = masterSec >= C.a1_14s.start - 0.4;
        el('cnCard').style.display = 'block';
        el('cnCard').innerHTML = `
          <div class="cn-card-h"><span>ACCURACY VS NASA TD</span><span>2027 ECLIPSES</span></div>
          <div class="cn-row ${show48 ? 'warn' : ''}">
            <div><div class="cn-row-l">3-Body Newton</div><div class="cn-row-sub">Sun + Earth + Moon only</div></div>
            <div class="cn-row-r" style="color:${show48 ? '#fbbf24' : '#94a3b8'}">${show48 ? 'Feb +1.3s<br>Aug +47.6s' : 'Computing...'}</div>
          </div>
          ${show10 ? `
          <div class="cn-row ${show14 ? 'warn' : ''}">
            <div><div class="cn-row-l">10-Body (+ 7 Planets)</div><div class="cn-row-sub">Venus &amp; Jupiter tugs included</div></div>
            <div class="cn-row-r" style="color:${show14 ? '#7dd3fc' : '#94a3b8'}">${show14 ? 'Feb +3.3s<br>Aug +13.6s' : 'Integrating...'}</div>
          </div>` : ''}
        `;
      }
    } else if (masterSec < C.a1_africa.start - 0.4) {
      enterShot('s2_bulge');
      const u = (masterSec - C.a1_bulge.start + 0.5) / (C.a1_africa.start - C.a1_bulge.start);
      stepSimulation(dt);
      placeSunlitEarthCamera(1.85 - u * 0.10, -0.55 + u * 0.42, 0.15);
      updateSceneAndHud();
      // Shift Earth left visually so right-side J2 card has clean space
      setFractionalViewOffset(0.18);
      setSimClockHud('EARTH OBLATENESS (J2)', '+21 KM EQUATORIAL BULGE', 'DRIFT: 6.64×10⁻¹⁵');

      const locked = masterSec >= C.a1_lock.start - 0.3;
      el('cnCard').style.display = 'block';
      el('cnCard').innerHTML = `
        <div class="cn-card-h"><span>EARTH J2 BULGE TORQUE</span><span>TD SCALE (1s STEP)</span></div>
        <div style="display:flex;align-items:center;gap:14px;margin-bottom:12px;padding:10px;border-radius:10px;background:rgba(15,23,42,0.72);border:1px solid rgba(56,189,248,0.25);">
          <svg width="108" height="72" viewBox="0 0 112 72">
            <ellipse cx="38" cy="36" rx="32" ry="24" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" stroke-width="2"/>
            <ellipse cx="38" cy="36" rx="24" ry="24" fill="none" stroke="rgba(148,163,184,0.45)" stroke-dasharray="3 3" stroke-width="1.2"/>
            <line x1="38" y1="5" x2="38" y2="67" stroke="#fbbf24" stroke-width="1.4" stroke-dasharray="2 2"/>
            <path d="M 63 36 L 76 36" stroke="#fbbf24" stroke-width="2"/>
            <text x="79" y="39" fill="#fbbf24" font-size="10.5" font-weight="700" font-family="monospace">+21km</text>
          </svg>
          <div style="font-size:12px;line-height:1.45;color:#cbd5e1;">
            Spinning widens Earth <strong style="color:#fbbf24">+21 km</strong> at equator.<br>
            <span style="font-family:monospace;color:#7dd3fc;">R_eq 6,378 km · R_pole 6,357 km</span>
          </div>
        </div>
        <div class="cn-row"><div><div class="cn-row-l">3-Body Newton</div></div><div class="cn-row-r" style="color:#94a3b8">+1.3s / +47.6s</div></div>
        <div class="cn-row"><div><div class="cn-row-l">10-Body (+ Planets)</div></div><div class="cn-row-r" style="color:#7dd3fc">+3.3s / +13.6s</div></div>
        <div class="cn-row ${locked ? 'active' : 'warn'}">
          <div><div class="cn-row-l">10-Body + Earth J2</div><div class="cn-row-sub">Energy drift 6.64×10⁻¹⁵</div></div>
          <div class="cn-row-r" style="color:${locked ? '#34d399' : '#fbbf24'}">${locked ? 'Feb -0.7s<br>Aug -1.4s ✓' : 'Locking...'}</div>
        </div>
      `;
    } else if (masterSec < C.a1_darker.start - 0.3) {
      enterShot('s2_africa');
      const u = (masterSec - C.a1_africa.start + 0.4) / (C.a1_darker.start - C.a1_africa.start);
      stepSimulation(dt);
      const sunDir = icrfToThree(
        state.sim.x[IDX.sun] - state.sim.x[IDX.earth],
        state.sim.y[IDX.sun] - state.sim.y[IDX.earth],
        state.sim.z[IDX.sun] - state.sim.z[IDX.earth]
      ).normalize();
      const dir = sunDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.40 + u * 0.25);
      dir.y += 0.16;
      camera.position.copy(dir.normalize().multiplyScalar(1.62 - u * 0.14));
      controls.target.set(0, 0, 0);
      camera.lookAt(0, 0, 0);
      updateSceneAndHud();
      setSimClockHud('EGYPT TOTALITY', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), 'UMBRA WIDTH: ~258 km');
      el('cnChips').style.display = 'flex';
      el('cnChips').innerHTML = `
        <div class="cn-chip"><div class="cn-chip-k">Lunar Umbra</div><div class="cn-chip-v">~258 km Wide</div></div>
      `;
    } else {
      enterShot('s2_sky_totality');
      stepSimulation(dt);
      updateSceneAndHud();
      setSimClockHud('INSIDE CORRIDOR', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), 'TOTALITY · 6m 23s MAX');
      el('cnChips').style.display = 'flex';
      const showPlanets = masterSec >= C.a1_planets_sky.start - 0.4;
      const showPuzzles = masterSec >= C.a1_two_puzzles.start - 0.4;
      el('cnChips').innerHTML = `
        <div class="cn-chip"><div class="cn-chip-k">Midday Sky</div><div class="cn-chip-v">10,000× Darker</div></div>
        ${showPlanets ? `<div class="cn-chip"><div class="cn-chip-k">Visible Planets</div><div class="cn-chip-v">Mercury 10.0° · Jupiter 21.6°</div></div>` : ''}
        ${showPlanets ? `<div class="cn-chip"><div class="cn-chip-k">Shadow Horizon</div><div class="cn-chip-v">360° Sunset Glow</div></div>` : ''}
      `;
      if (showPuzzles) {
        el('cnCard').style.display = 'block';
        el('cnCard').innerHTML = `
          <div class="cn-card-h"><span>TWO REMAINING PUZZLES</span><span>NEXT</span></div>
          <div class="cn-row warn"><div><div class="cn-row-l">1. Why not every month?</div><div class="cn-row-sub">5.14° orbit tilt &amp; nodes</div></div><div class="cn-row-r" style="color:#fbbf24">ACT 2</div></div>
          <div class="cn-row active"><div><div class="cn-row-l">2. Why didn't chaos break it?</div><div class="cn-row-sub">2 hidden gravitational shields</div></div><div class="cn-row-r" style="color:#34d399">ACT 3</div></div>
        `;
      }
    }
    return;
  }

  // ---------------- SEG 03: ACT 2 (182.50 -> 280.27) ----------------
  if (masterSec < SEGS.seg_03.end) {
    if (masterSec < C.a2_feb6.start - 0.4) {
      enterShot('s3_nodes');
      const u = (masterSec - SEGS.seg_03.start) / (C.a2_feb6.start - 0.4 - SEGS.seg_03.start);
      stepSimulation(dt);
      placeOrbitalCamera(14.8 - u * 1.6, 0.55 + u * 0.85, 0.36 - u * 0.08);
      updateSceneAndHud();
      setSimClockHud('ORBITAL GEOMETRY', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), 'MOON TILT: 5.14° TO ECLIPTIC');

      const showNodes = masterSec >= C.a2_nodes.start - 0.5;
      const show400 = masterSec >= C.a2_400x.start - 0.4;
      el('cnCard').style.display = 'block';
      el('cnCard').innerHTML = `
        <div class="cn-card-h"><span>PUZZLE #1</span><span>5.14° TILT</span></div>
        <div class="cn-row warn">
          <div><div class="cn-row-l">Tilted Lunar Orbit</div><div class="cn-row-sub">Shadow usually passes above/below Earth</div></div>
          <div class="cn-row-r" style="color:#fbbf24">5.14°</div>
        </div>
        ${showNodes ? `
        <div class="cn-row active">
          <div><div class="cn-row-l">Orbital Nodes (2 Crossings)</div><div class="cn-row-sub">New Moon must cross golden Ecliptic plane</div></div>
          <div class="cn-row-r" style="color:#38bdf8">ALIGNED</div>
        </div>` : ''}
        ${show400 ? `
        <div class="cn-row active">
          <div><div class="cn-row-l">400× Cosmic Coincidence</div><div class="cn-row-sub">Sun 400× wider · 400× farther away</div></div>
          <div class="cn-row-r" style="color:#34d399">≈ 0.5° SKY</div>
        </div>` : ''}
      `;
    } else if (masterSec < C.a2_apollo.start - 0.3) {
      enterShot('s3_split');
      const u = (masterSec - (C.a2_feb6.start - 0.4)) / (C.a2_apollo.start - C.a2_feb6.start);
      stepSimulation(dt);
      updateSceneAndHud();
      el('cnSplit').style.display = 'block';
      el('cnSplitImg').style.transform = `scale(${(1.0 + u * 0.08).toFixed(4)})`;
      el('cnSplitRightTag').style.opacity = masterSec >= C.a2_aug2.start - 0.4 ? '1' : '0.45';
      setSimClockHud('ELLIPTICAL ORBIT', '402,706 km → 357,384 km', 'APOGEE vs PERIGEE');
    } else {
      enterShot('s3_apollo');
      const u = (masterSec - (C.a2_apollo.start - 0.3)) / (SEGS.seg_03.end - C.a2_apollo.start);
      stepSimulation(dt);
      placeOrbitalCamera(13.5 + u * 3.5, 1.0 + u * 0.55, 0.38);
      updateSceneAndHud();
      setFractionalViewOffset(0.14);
      setSimClockHud('APOLLO LLR DATA', '+3.8 cm / YEAR OUTWARD', 'TIDAL RECESSION');

      const showEnd = masterSec >= C.a2_600m.start - 0.4;
      el('cnCard').style.display = 'block';
      el('cnCard').innerHTML = `
        <div class="cn-card-h"><span>TEMPORARY COINCIDENCE</span><span>APOLLO LASER</span></div>
        <div style="padding:10px 12px;border-radius:10px;background:rgba(15,23,42,0.72);border:1px solid rgba(56,189,248,0.28);margin-bottom:10px;">
          <svg width="366" height="58" viewBox="0 0 366 58">
            <circle cx="34" cy="29" r="18" fill="#1d4ed8" stroke="#38bdf8" stroke-width="2"/>
            <line x1="56" y1="29" x2="${290 + u * 30}" y2="29" stroke="#34d399" stroke-width="2.5" stroke-dasharray="6 4"/>
            <circle cx="${308 + u * 30}" cy="29" r="10" fill="#cbd5e1"/>
            <text x="165" y="18" fill="#34d399" font-size="11" font-family="monospace" text-anchor="middle">+3.8 cm / yr →</text>
          </svg>
        </div>
        <div class="cn-row ${showEnd ? 'danger' : 'warn'}">
          <div>
            <div class="cn-row-l">Total Eclipses Vanish</div>
            <div class="cn-row-sub">Moon too small in sky to cover Sun</div>
          </div>
          <div class="cn-row-r" style="color:${showEnd ? '#fb7185' : '#fbbf24'}">~600 MYR</div>
        </div>
      `;
    }
    return;
  }

  // ---------------- SEG 04: ACT 3 (280.27 -> 433.73) ----------------
  if (masterSec < SEGS.seg_04.end) {
    if (masterSec < C.a3_hill.start - 0.5) {
      enterShot('s4_poincare');
      const u = (masterSec - SEGS.seg_04.start) / (C.a3_hill.start - 0.5 - SEGS.seg_04.start);
      stepSimulation(dt);
      placeOrbitalCamera(25 - u * 3.0, 0.2 + u * 0.7, 0.65);
      updateSceneAndHud();
      setSimClockHud('NUMERICAL SLICES', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), 'YOSHIDA-4 SYMPLECTIC');

      const showSundman = masterSec >= C.a3_sundman.start - 0.4;
      const showSlice = masterSec >= C.a3_slice.start - 0.4;
      const showShields = masterSec >= C.a3_two_shields.start - 0.4;
      el('cnCard').style.display = 'block';
      el('cnCard').innerHTML = `
        <div class="cn-card-h"><span>PUZZLE #2: "UNSOLVABLE"?</span><span>NUMERICAL CODE</span></div>
        <div class="cn-row warn">
          <div><div class="cn-row-l">Henri Poincaré (1890)</div><div class="cn-row-sub">No closed-form algebraic shortcut</div></div>
          <div class="cn-row-r" style="color:#fbbf24">NO FORMULA</div>
        </div>
        ${showSundman ? `
        <div class="cn-row danger">
          <div><div class="cn-row-l">Karl Sundman (1912)</div><div class="cn-row-sub">Series needs ~10^8,000,000 terms</div></div>
          <div class="cn-row-r" style="color:#fb7185">UNUSABLE</div>
        </div>` : ''}
        ${showSlice ? `
        <div class="cn-row active">
          <div><div class="cn-row-l">Yoshida-4 Slice Stepping</div><div class="cn-row-sub">Micro-steps track orbits cleanly</div></div>
          <div class="cn-row-r" style="color:#34d399">WORKS ✓</div>
        </div>` : ''}
        ${showShields ? `
        <div class="cn-row active" style="margin-top:8px;">
          <div><div class="cn-row-l">2 Hidden Cheat Codes</div><div class="cn-row-sub">Why chaos doesn't destroy our Moon</div></div>
          <div class="cn-row-r" style="color:#38bdf8">DISTANCE &amp; MASS</div>
        </div>` : ''}
      `;
    } else if (masterSec < C.a3_1_8x.start - 0.5) {
      enterShot('s4_hill_bound');
      const u = (masterSec - (C.a3_hill.start - 0.5)) / (C.a3_1_8x.start - C.a3_hill.start);
      stepSimulation(dt);
      placeOrbitalCamera(76 - u * 6.0, 0.35 + u * 0.55, 0.58);
      updateSceneAndHud();
      if (hillGroup.children[0]?.material) hillGroup.children[0].material.opacity = 0.045;
      moonMesh.scale.setScalar(2.4);
      earthGroup.scale.setScalar(1.6);
      setFractionalViewOffset(0.16);
      setSimClockHud('HILL SPHERE', 'R_Hill ≈ 1.5M km', 'MOON AT 385k km (0.26 R_Hill)');

      const show15 = masterSec >= C.a3_1_5x.start - 0.3;
      el('cnCard').style.display = 'block';
      el('cnCard').innerHTML = `
        <div class="cn-card-h"><span>CHEAT CODE #1: DISTANCE</span><span>HILL SPHERE</span></div>
        <div class="cn-row active"><div><div class="cn-row-l">1.0× Current Distance</div><div class="cn-row-sub">385,530 km (~26% R_Hill)</div></div><div class="cn-row-r" style="color:#34d399">BOUND ✓</div></div>
        ${show15 ? `<div class="cn-row active"><div><div class="cn-row-l">1.5× Moon Distance</div><div class="cn-row-sub">578,295 km (~39% R_Hill)</div></div><div class="cn-row-r" style="color:#34d399">BOUND ✓</div></div>` : ''}
      `;
    } else if (masterSec < C.a3_mass.start - 0.4) {
      enterShot('s4_hill_break');
      const u = (masterSec - (C.a3_1_8x.start - 0.5)) / (C.a3_mass.start - C.a3_1_8x.start);
      stepSimulation(dt);
      placeOrbitalCamera(72 + u * 22, 0.8 + u * 0.55, 0.58);
      updateSceneAndHud();
      if (hillGroup.children[0]?.material) hillGroup.children[0].material.opacity = 0.045;
      moonMesh.scale.setScalar(2.5);
      earthGroup.scale.setScalar(1.6);
      setFractionalViewOffset(0.16);
      const dEM = Math.hypot(
        state.sim.x[IDX.moon] - state.sim.x[IDX.earth],
        state.sim.y[IDX.moon] - state.sim.y[IDX.earth],
        state.sim.z[IDX.moon] - state.sim.z[IDX.earth]
      );
      const daysElapsed = state.sim.time / 86400;
      const escaped = dEM > EARTH_HILL_KM;
      setSimClockHud('HILL BREAKDOWN (2.0×)', `${Math.round(dEM).toLocaleString()} km`, `t = ${daysElapsed.toFixed(0)} DAYS · ${escaped ? 'ESCAPED!' : 'DESTABILIZING'}`);

      const show2 = masterSec >= C.a3_2_0x.start - 0.4;
      const show3 = masterSec >= C.a3_3_0x.start - 0.4;
      el('cnCard').style.display = 'block';
      el('cnCard').innerHTML = `
        <div class="cn-card-h"><span>PROGRADE LIMIT ~0.49 R_Hill</span><span>SIMULATED</span></div>
        <div class="cn-row"><div><div class="cn-row-l">1.0× · 385k km</div></div><div class="cn-row-r" style="color:#34d399">BOUND</div></div>
        <div class="cn-row"><div><div class="cn-row-l">1.5× · 578k km</div></div><div class="cn-row-r" style="color:#34d399">BOUND</div></div>
        <div class="cn-row warn"><div><div class="cn-row-l">1.8× · 694k km</div></div><div class="cn-row-r" style="color:#fbbf24">LOST 213d</div></div>
        ${show2 ? `<div class="cn-row danger"><div><div class="cn-row-l">2.0× · 771k km</div></div><div class="cn-row-r" style="color:#fb7185">LOST 118d</div></div>` : ''}
        ${show3 ? `<div class="cn-row danger"><div><div class="cn-row-l">3.0× · 1,157k km</div></div><div class="cn-row-r" style="color:#fb7185">LOST 43d</div></div>` : ''}
      `;
    } else if (masterSec < C.a3_binary.start - 0.4) {
      enterShot('s4_mass_solar');
      const u = (masterSec - (C.a3_mass.start - 0.4)) / (C.a3_binary.start - C.a3_mass.start);
      stepSimulation(dt);
      placeOrbitalCamera(25 - u * 2.5, 0.7 + u * 0.45, 0.60);
      updateSceneAndHud();
      setSimClockHud('MASS HIERARCHY', 'SUN : EARTH : MOON', '333,000 : 1 : 0.012');
      el('cnBanner').style.display = 'block';
      el('cnBanK').textContent = 'CHEAT CODE #2';
      el('cnBanV').textContent = 'MASS HIERARCHY';
      el('cnBanS').textContent = 'Sun outweighs Earth 333,000× · Earth outweighs Moon 81×';
    } else if (masterSec < C.a3_equal.start - 0.4) {
      enterShot('s4_binary');
      const u = (masterSec - (C.a3_binary.start - 0.4)) / (C.a3_equal.start - C.a3_binary.start);
      if (!binaryTrailPrimed) {
        binaryTrailPrimed = true;
        prewarmTrails(180, 0.015, 1);
        state.sim.time = 0;
      }
      const stepTotal = dt * 0.85;
      const nSub = 24;
      for (let k = 0; k < nSub; k++) {
        state.sim.stepYoshida4(stepTotal / nSub);
        if (k % 2 === 1) appendChaosTrails(0.02);
      }
      placeOrbitalCamera(4.8, 0.3 + u * 0.45, 0.58);
      updateSceneAndHud();
      const yrs = state.sim.time / (2 * Math.PI);
      setSimClockHud('EARTH MASS = 1 M☉', `${(yrs * 6).toFixed(1)} YEARS`, 'MOON BOUND · ZERO COLLAPSE');
      if (masterSec >= C.a3_twist.start - 0.2) {
        el('cnBanner').style.display = 'block';
        el('cnBanK').textContent = 'PLOT TWIST';
        el('cnBanV').textContent = 'CALM BINARY — MOON LOCKED FOR 10+ YEARS';
        el('cnBanS').textContent = '333,000× Earth + Sun still has a clear mass hierarchy over Moon';
      }
    } else {
      enterShot('s4_three_suns');
      const span = SEGS.seg_04.end - (C.a3_equal.start - 0.4);
      const u = (masterSec - (C.a3_equal.start - 0.4)) / span;
      const ejectTargetSec = C.a3_eject.start;
      const preSpan = ejectTargetSec - (C.a3_equal.start - 0.4);
      const curYrs = state.sim.time / (2 * Math.PI);
      // Keep rate brisk before 1.50 yr, then slow down smoothly after ejection so all 3 stars & trails stay framed!
      const rate = curYrs < 1.50 ? 9.40 / Math.max(2.0, preSpan) : 0.14;
      const stepTotal = dt * rate;
      for (let k = 0; k < 20; k++) {
        state.sim.stepYoshida4(stepTotal / 20);
        if (k % 2 === 1) appendChaosTrails(0.025);
      }
      // Center camera on the 3-body centroid and dynamically fit maxSpread so binary + ejected star stay in frame!
      const cx = (state.sim.x[0] + state.sim.x[1] + state.sim.x[2]) / 3;
      const cy = (state.sim.z[0] + state.sim.z[1] + state.sim.z[2]) / 3;
      const cz = -(state.sim.y[0] + state.sim.y[1] + state.sim.y[2]) / 3;
      let maxSpread = 1.5;
      for (let i = 0; i < 3; i++) {
        const dx = state.sim.x[i] - cx, dy = state.sim.z[i] - cy, dz = -state.sim.y[i] - cz;
        maxSpread = Math.max(maxSpread, Math.hypot(dx, dy, dz));
      }
      const az = 0.4 + u * 0.65;
      const dist = Math.min(50.0, Math.max(6.8, maxSpread * 3.8 + 3.5));
      const elev = 0.40;
      controls.target.set(cx, cy, cz);
      camera.position.set(cx + dist * Math.cos(elev) * Math.sin(az), cy + dist * Math.sin(elev), cz + dist * Math.cos(elev) * Math.cos(az));
      camera.lookAt(controls.target);
      updateSceneAndHud();
      const yrs = state.sim.time / (2 * Math.PI);
      const ejected = yrs >= 1.50;
      setSimClockHud('3 EQUAL SUNS (1:1:1)', `${yrs.toFixed(2)} YEARS`, ejected ? 'SLINGSHOT EJECTION!' : 'GRAVITY SLINGSHOTS');
      if (masterSec >= C.a3_eject.start - 0.2) {
        el('cnBanner').style.display = 'block';
        el('cnBanK').textContent = 'EQUAL-MASS CHAOS';
        el('cnBanV').textContent = 'STAR EJECTED AT 1.51 YEARS';
        el('cnBanS').textContent = 'No dominant mass → chaos erupts immediately';
      }
    }
    return;
  }

  // ---------------- SEG 05: ACT 4 (433.73 -> 469.07) ----------------
  if (masterSec < SEGS.seg_05.end) {
    enterShot('s5_figure8');
    const tSeg = masterSec - SEGS.seg_05.start;
    const nudgeAt = C.a4_2pct.start - 0.15;

    if (!fig8NudgeDone && masterSec >= nudgeAt) {
      fig8NudgeDone = true;
      state.sim.vx[2] *= 1.02;
      state.sim.vy[2] *= 1.02;
      state.nudgeApplied = true;
      state.sim.time = 0; // track perturbed orbits cleanly from 0 -> 19.09!
      el('cnPill').textContent = 'ACT 4 · +2% VELOCITY NUDGE';
      el('cnTitle').textContent = 'Past the Stability Island (19 Orbits)';
    }

    if (!fig8NudgeDone) {
      const rate = 2.1;
      for (let k = 0; k < 20; k++) {
        state.sim.stepYoshida4((dt * rate) / 20);
        if (k % 2 === 1) appendChaosTrails(0.02);
      }
      placeOrbitalCamera(4.9, tSeg * 0.03, 0.56);
    } else {
      const curOrb = state.sim.time / FIGURE8_IC.period;
      const breakSpan = Math.max(2.0, (C.a4_snaps.start + 0.15) - nudgeAt);
      // Fast-forward cleanly across 19.09 orbits, then slow-mo the dramatic slingshot snap so stars stay visible!
      const rate = curOrb < 19.12 ? (19.09 * FIGURE8_IC.period) / breakSpan : 1.4;
      const stepTotal = dt * rate;
      const nSub = Math.ceil(Math.abs(stepTotal) / 0.008);
      for (let k = 0; k < nSub; k++) {
        state.sim.stepYoshida4(stepTotal / nSub);
        if (k % 4 === 0 || k === nSub - 1) appendChaosTrails(0.03);
      }
      const afterNudge = masterSec - nudgeAt;
      const cx = (state.sim.x[0] + state.sim.x[1] + state.sim.x[2]) / 3;
      const cy = (state.sim.z[0] + state.sim.z[1] + state.sim.z[2]) / 3;
      const cz = -(state.sim.y[0] + state.sim.y[1] + state.sim.y[2]) / 3;
      const dist = 5.2 + Math.min(afterNudge, 6) * 0.65;
      const az = 0.8 + afterNudge * 0.06;
      controls.target.set(cx, cy, cz);
      camera.position.set(cx + dist * Math.cos(0.56) * Math.sin(az), cy + dist * Math.sin(0.56), cz + dist * Math.cos(0.56) * Math.cos(az));
      camera.lookAt(controls.target);
    }
    updateSceneAndHud();

    const orb = state.sim.time / FIGURE8_IC.period;
    if (!fig8NudgeDone) {
      setSimClockHud('ETERNAL FIGURE-8', `${orb.toFixed(1)} ORBITS`, 'DRIFT: 1.02×10⁻¹³ · ZERO DECAY');
      if (masterSec >= C.a4_1pct.start - 0.5) {
        el('cnChips').style.display = 'flex';
        el('cnChips').innerHTML = `
          <div class="cn-chip"><div class="cn-chip-k">Perturbation Test</div><div class="cn-chip-v">0.00% .. 1.00% → 50/50 Orbits Safe</div></div>
        `;
      }
    } else {
      const snapped = orb >= 19.0;
      setSimClockHud('+2% PERTURBED', `${orb.toFixed(2)} ORBITS`, snapped ? 'BRAID SNAPPED!' : 'DESTABILIZING...');
      el('cnBanner').style.display = 'block';
      el('cnBanK').textContent = snapped ? 'CHAOS WINS' : '+2% VELOCITY NUDGE APPLIED';
      el('cnBanV').textContent = snapped ? 'SNAPPED AT 19.09 ORBITS' : 'WOBBLING ACROSS 19 ORBITS...';
      el('cnBanS').textContent = '19.09 periods → sudden slingshot ejection into the void';
    }
    return;
  }

  // ---------------- SEG 06: ACT 5 & END SCREEN (469.07 -> 538.60) ----------------
  if (masterSec < C.a5_human.start - 0.4) {
    enterShot('s6_honest');
    const u = (masterSec - SEGS.seg_06.start) / (C.a5_human.start - 0.4 - SEGS.seg_06.start);
    stepSimulation(dt);
    placeOrbitalCamera(25 - u * 3.0, 0.4 + u * 0.55, 0.62);
    updateSceneAndHud();
    setSimClockHud('SOLAR SYSTEM HORIZON', '~5 MILLION YEARS', 'REALITY CHECK');
    if (masterSec >= C.a5_mercury.start - 0.6) {
      el('cnCard').style.display = 'block';
      el('cnCard').innerHTML = `
        <div class="cn-card-h"><span>HONEST LIMITS</span><span>REAL PHYSICS</span></div>
        <div class="cn-row warn"><div><div class="cn-row-l">Lyapunov Horizon</div><div class="cn-row-sub">Planetary chaos grows every ~5 Myr</div></div><div class="cn-row-r" style="color:#fbbf24">~5 MYR</div></div>
        <div class="cn-row warn"><div><div class="cn-row-l">Mercury Instability</div><div class="cn-row-sub">Over Sun's ~5 Gyr remaining life</div></div><div class="cn-row-r" style="color:#fbbf24">~1% RISK</div></div>
        <div class="cn-row active"><div><div class="cn-row-l">Browser Solver Scope</div><div class="cn-row-sub">Newton + J2 (no GR) calibrated 2026–2028</div></div><div class="cn-row-r" style="color:#34d399">±1–2s</div></div>
      `;
    }
  } else {
    enterShot('s6_live_earth');
    const u = (masterSec - (C.a5_human.start - 0.4)) / (SEGS.seg_06.end - C.a5_human.start);
    stepSimulation(dt);
    placeSunlitEarthCamera(1.88 - u * 0.12, -0.68 + u * 0.45, 0.18);
    updateSceneAndHud();
    setSimClockHud('LIVE REAL-TIME', formatUtc(EPOCH_UTC_MS + state.sim.time * 1000), 'SYNCED TO YOUR CLOCK');

    if (masterSec >= C.a5_end_bridge.start - 0.3) {
      // Keep Earth cleanly circular near center-left behind the End Screen gradient
      setFractionalViewOffset(0.13);
      el('cnTop').style.display = 'none';
      el('cnBanner').style.display = 'none';
      el('cnEndScreen').style.display = 'block';
    } else if (masterSec >= C.a5_nullarium.start - 0.5) {
      el('cnBanner').style.display = 'block';
      el('cnBanK').textContent = 'TRY IT YOURSELF RIGHT NOW';
      el('cnBanV').textContent = 'nullarium.dev/eclipse';
      el('cnBanS').textContent = 'Real-Time NASA Clock · 2027 Sky Cam · Hill Sphere · 3-Body Sandbox';
    }
  }
}

window.__initSeg = (slug) => {
  resetShotState(slug);
  const seg = SEGS[slug];
  if (seg) updateDirector(seg.start, 1 / (timeline.fps || 30));
  composer.render();
};

window.__renderStep = (masterSec, dt) => {
  updateDirector(masterSec, dt);
  composer.render();
};

window.__seekTo = (masterSec) => {
  const seg = timeline.chapters.find(c => masterSec >= c.start && masterSec <= c.end) || timeline.chapters[0];
  resetShotState(seg.slug);
  const dt = 1 / 30;
  // Advance cleanly in 1/10s steps inside the segment up to masterSec for accurate orbital state
  let t = seg.start;
  updateDirector(t, dt);
  while (t < masterSec - 1e-4) {
    const step = Math.min(0.1, masterSec - t);
    t += step;
    updateDirector(t, step);
  }
  composer.render();
};

window.__renderReady = true;
