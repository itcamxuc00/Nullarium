import * as THREE from 'three';
// Original procedural textures from ../index.html, kept here for the A/B preview.
function drawLonLatPoly(ctx, w, h, coords) {
  ctx.beginPath();
  coords.forEach(([lon, lat], i) => {
    const x = ((lon + 180) / 360) * w;
    const y = ((90 - lat) / 180) * h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fill();
}

function makeEarthTexture() {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  // Deep ocean gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0c2345');
  grad.addColorStop(0.5, '#093870');
  grad.addColorStop(1, '#0c2345');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Recognizable world continents (lon, lat)
  const continents = [
    // North America
    { col: '#2f7245', pts: [[-168,66],[-140,70],[-105,72],[-82,66],[-55,52],[-66,44],[-80,25],[-95,18],[-106,20],[-124,42],[-138,58]] },
    // South America
    { col: '#296b3d', pts: [[-81,10],[-62,11],[-35,-6],[-40,-23],[-56,-36],[-68,-54],[-75,-46],[-79,-12]] },
    // Greenland
    { col: '#dce8f5', pts: [[-54,60],[-20,70],[-18,82],[-55,81],[-68,75]] },
    // Europe
    { col: '#3a7a4a', pts: [[-9,36],[-5,44],[2,51],[12,56],[26,70],[54,68],[50,48],[36,42],[24,37],[10,43],[0,38]] },
    // Africa
    { col: '#3c7a44', pts: [[-17,15],[-12,35],[12,36],[32,31],[43,12],[51,11],[41,-10],[35,-26],[20,-35],[12,-18],[8,4],[-8,5]] },
    // Asia + India + SE Asia
    { col: '#367546', pts: [[34,35],[52,48],[56,69],[105,75],[172,66],[142,50],[124,38],[120,22],[104,2],[96,16],[80,8],[72,21],[62,25],[46,29]] },
    // Australia
    { col: '#7d623b', pts: [[114,-22],[132,-12],[144,-14],[153,-28],[146,-38],[128,-33],[115,-34]] },
  ];
  continents.forEach((poly) => {
    ctx.fillStyle = poly.col;
    drawLonLatPoly(ctx, w, h, poly.pts);
  });

  // Sahara & Arabian golden desert tint
  ctx.fillStyle = 'rgba(186, 152, 92, 0.58)';
  drawLonLatPoly(ctx, w, h, [[-16,17],[-10,32],[32,30],[58,24],[52,14],[32,12],[8,14]]);

  // Polar ice caps
  const iceTop = ctx.createLinearGradient(0, 0, 0, 38);
  iceTop.addColorStop(0, '#eef6ff');
  iceTop.addColorStop(1, 'rgba(238,246,255,0)');
  ctx.fillStyle = iceTop;
  ctx.fillRect(0, 0, w, 38);

  const iceBot = ctx.createLinearGradient(0, h - 46, 0, h);
  iceBot.addColorStop(0, 'rgba(238,246,255,0)');
  iceBot.addColorStop(1, '#eef6ff');
  ctx.fillStyle = iceBot;
  ctx.fillRect(0, h - 46, w, 46);

  // Cloud wisps
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 120; i++) {
    ctx.beginPath();
    ctx.ellipse(rand() * w, 32 + rand() * (h - 64), 18 + rand() * 70, 3 + rand() * 9, (rand() - 0.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeEarthNightTexture() {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);

  // Warm city light clusters roughly matching major population centers
  const hubs = [
    [-74,40], [-87,42], [-118,34], [-46,-23], [-58,-34],
    [0,51], [2,48], [13,52], [12,42], [37,55], [29,41], [31,30],
    [55,25], [77,28], [73,19], [100,14], [106,10], [116,40], [121,31], [139,35], [127,37], [151,-33]
  ];
  let seed = 55102;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  hubs.forEach(([lon, lat]) => {
    const bx = ((lon + 180) / 360) * w;
    const by = ((90 - lat) / 180) * h;
    for (let k = 0; k < 14; k++) {
      const px = bx + (rand() - 0.5) * 34;
      const py = by + (rand() - 0.5) * 20;
      const r = 1.2 + rand() * 3.5;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(255, 215, 130, 0.95)');
      g.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMoonTexture() {
  const w = 512, h = 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9aa1ab';
  ctx.fillRect(0, 0, w, h);

  let seed = 44219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  // Lunar maria patches
  for (let i = 0; i < 28; i++) {
    const x = rand() * w, y = rand() * h, r = 20 + rand() * 48;
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(72,78,88,0.65)');
    g.addColorStop(1, 'rgba(72,78,88,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Craters
  for (let i = 0; i < 190; i++) {
    const x = rand() * w, y = rand() * h, r = 2 + rand() * 11;
    ctx.strokeStyle = 'rgba(225,232,240,0.42)';
    ctx.lineWidth = 1.1;
    ctx.fillStyle = 'rgba(65,70,78,0.48)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export {makeEarthTexture,makeEarthNightTexture,makeMoonTexture};
