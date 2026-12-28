// Lum models, lighting and coins from the 4K production scene.
import * as T from './three.r170.min.js'
const TAU = Math.PI * 2
export function createScene(host, selectLum) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
  const canvas = renderer.domElement
  host.append(canvas)
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(32, 1, 0.05, 180)
  const group = (p = scene) => {
    const g = new T.Group()
    p.add(g)
    return g
  }
  const mesh = (p, g, m, x = 0, y = 0, z = 0) => {
    let obj = new T.Mesh(g, m)
    p.add(obj)
    obj.position.set(x, y, z)
    return obj
  }
  const basic = (c) => new T.MeshBasicMaterial({ color: c })
  const mat = (color, roughness = 0.36, metalness = 0.0, emissive = 0) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, emissive })
  const ball = new T.SphereGeometry(1, 52, 36),
    disk = new T.CylinderGeometry(1, 1, 1, 96)
  const sphere = (p, m, x, y, z, rx, ry = rx, rz = rx) => {
    let b = mesh(p, ball, m, x, y, z)
    b.scale.set(rx, ry, rz)
    return b
  }
  function disc(p, m, y, r, h) {
    let b = mesh(p, disk, m, 0, y, 0)
    b.scale.set(r, h, r)
    return b
  }
  function ring(p, m, y, r, w) {
    let o = mesh(p, new T.TorusGeometry(r, w, 10, 112), m, 0, y)
    o.rotation.x = Math.PI / 2
    return o
  }
  function tex(n, fn) {
    const c = document.createElement('canvas')
    c.width = c.height = n
    fn(c.getContext('2d'), n)
    let t = new T.CanvasTexture(c)
    t.colorSpace = T.SRGBColorSpace
    return t
  }
  const hazetex = tex(256, (c, n) => {
    let v = c.createRadialGradient(128, 128, 0, 128, 128, 128)
    v.addColorStop(0, '#ffffff')
    v.addColorStop(0.36, '#ffffff68')
    v.addColorStop(1, '#ffffff00')
    c.fillStyle = v
    c.fillRect(0, 0, n, n)
  })
  function glow(p, col, x, y, z, r, a, shadow = false) {
    let m = new T.SpriteMaterial({
      map: hazetex,
      color: col,
      blending: shadow ? T.NormalBlending : T.AdditiveBlending,
      opacity: a,
      depthWrite: false,
    })
    let o = new T.Sprite(m)
    p.add(o)
    o.position.set(x, y, z)
    o.scale.setScalar(r)
    return o
  }
  scene.add(new T.HemisphereLight(0xfff6f2, 0x607b93, 1.52))
  for (let [x, y, z, col, pow] of [
    [-5, 7, 3, 0xffeed3, 2.12],
    [5, 5, -4, 0xffe0ad, 3.1],
    [-4, 2, -6, 0x8ffff5, 2.6],
    [4, 1, 3, 0xc4efff, 0.46],
  ]) {
    let l = new T.DirectionalLight(col, pow)
    l.position.set(x, y, z)
    scene.add(l)
  }
  const gold = mat(0xffab21, 0.26, 0.38, 0x452000),
    edge = mat(0xffdb65, 0.24, 0.32, 0x663504),
    etched = mat(0xb66410, 0.4, 0.32),
    dark = mat(0x102939, 0.38, 0.38)
  const black = basic(0x060d21),
    white = mat(0xfffaff, 0.27, 0, 0x373338),
    spark = basic(0xffffff)
  const colors = ['#38c4ff', '#ff8532', '#ffda68', '#93ecb0']
  const bodies = ['#159beb', '#ff6a0b', '#f3b83d', '#22c48b']
  function lum(id) {
    const p = group(),
      g = group(p),
      f = group(g),
      eye = group(f)
    const skin = new T.MeshPhysicalMaterial({
      color: bodies[id],
      roughness: 0.29,
      clearcoat: 1,
      clearcoatRoughness: 0.23,
      emissive: colors[id],
      emissiveIntensity: 0.1,
    })
    sphere(g, skin, 0, 0, 0, 1, 0.92, 1)
    // Curved lantern stalk with a glowing tip.
    const rod = group(g)
    rod.position.y = 0.83
    mesh(
      rod,
      new T.TubeGeometry(
        new T.QuadraticBezierCurve3(
          new T.Vector3(0, 0, 0),
          new T.Vector3(0.04, 0.48, 0.1),
          new T.Vector3(0.28, 0.48, 0.15),
        ),
        16,
        0.035,
        8,
        false,
      ),
      skin,
    )
    sphere(rod, edge, 0.28, 0.48, 0.15, 0.115)
    sphere(rod, spark, 0.28, 0.502, 0.2, 0.078)
    glow(rod, 0xffdc78, 0.28, 0.48, 0.23, 0.96, 0.75)
    const legs = []
    for (let k of [-1, 1])
      for (let d of [-1, 1]) {
        let leg = group(g)
        leg.position.set(k * 0.39, -0.63, d * 0.36)
        const path = new T.CatmullRomCurve3(
          [
            [0, 0, 0],
            [0.07 * k, -0.24, d * 0.035],
            [0.16 * k, -0.47, d * 0.06],
            [k * 0.125, -0.68, 0.16],
          ].map((v) => new T.Vector3(...v)),
        )
        mesh(leg, new T.TubeGeometry(path, 14, 0.065, 10), skin)
        sphere(leg, skin, k * 0.125, -0.68, 0.16, 0.067)
        legs.push(leg)
      }
    eye.position.set(0, 0.185, 0.91)
    sphere(eye, dark, 0, 0, -0.035, 0.491, 0.496, 0.221)
    sphere(eye, white, 0, 0, 0, 0.466, 0.47, 0.235)
    const iris = group(eye)
    iris.position.z = 0.217
    sphere(iris, mat(0x253451, 0.27), 0, 0, 0, 0.273, 0.278, 0.083)
    sphere(iris, black, 0, 0, 0.05, 0.214, 0.227, 0.064)
    sphere(iris, spark, -0.081, 0.1, 0.11, 0.072)
    sphere(iris, spark, 0.084, -0.042, 0.115, 0.029)
    const mouth = mesh(f, new T.TorusGeometry(0.136, 0.026, 8, 32, Math.PI), black, 0, -0.31, 0.921)
    const open = sphere(f, black, 0, -0.415, 0.918, 0.084, 0.096, 0.039)
    const box = group(p)
    const stripe = basic(colors[id])
    const shade = mesh(
      box,
      new T.PlaneGeometry(2.1, 2.1),
      new T.MeshBasicMaterial({
        map: hazetex,
        color: 0x010410,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
      }),
      0,
      0.012,
      0,
    )
    shade.rotation.x = -Math.PI / 2
    disc(box, dark, -0.173, 1.34, 0.34)
    disc(box, mat(0x195355, 0.43, 0.38), -0.01, 1.32, 0.035)
    ring(box, stripe, 0, 1.26, 0.018)
    ring(box, stripe, -0.2, 1.337, 0.022)
    ring(box, edge, -0.31, 1.32, 0.016)
    glow(box, colors[id], 0, -0.16, 0.23, 4, 0.22)
    return {
      p,
      nod(dx, dz, dy) {
        g.rotation.x += dx
        g.rotation.z += dz
        iris.position.y += 0.115 * dy
      },
      pose(t, x, y, z, scale, turn = 0, mood = 1, look = 0, base = true, phase = 0) {
        p.visible = true
        p.position.set(x, y, z)
        p.scale.setScalar(scale)
        box.visible = base
        const h = t * 2.36 + phase + id * 2.5
        g.position.y = 1.47 + Math.sin(h) * 0.067
        g.rotation.set(
          0.022 * Math.sin(h * 0.6),
          turn + 0.042 * Math.sin(h * 0.81),
          0.05 * Math.sin(h * 0.72) + 0.025 * turn,
        )
        rod.rotation.z = 0.14 * Math.sin(h * 1.4)
        rod.rotation.y = -0.48 + turn * 0.4
        const blink = 1 - Math.pow(Math.max(0, Math.cos(t * 1.93 + id * 1.46 + phase + 0.9)), 440)
        eye.scale.y = 0.055 + 0.945 * blink
        iris.position.x = look * 0.108 + 0.02 * Math.sin(h * 0.81)
        iris.position.y = 0.026 * Math.cos(h * 0.83)
        mouth.visible = mood !== 0
        open.visible = !mouth.visible
        mouth.rotation.z = mood < 0 ? 0 : Math.PI
        mouth.position.y = mood < 0 ? -0.48 : -0.367
        mouth.rotation.x = -0.47
        mouth.position.z = mood < 0 ? 0.958 : 0.937
        legs.forEach((o, j) => (o.rotation.z = 0.12 * Math.sin(h * 1.16 + j * 1.42)))
      },
    }
  }
  const actors = [0, 1].map(lum)
  const set = group(),
    coins = group()
  const floor = mesh(set, new T.CircleGeometry(56, 96), basic(0x0b1c2b), 0, -0.37, 0)
  floor.rotation.x = -Math.PI / 2
  for (let i = 0; i < 10; i++)
    ring(set, basic(i % 3 === 0 ? 0x1c4150 : 0x152e40), -0.357, 2.6 + i * 1.42, 0.009)
  const specks = []
  for (let i = 1; i <= 210; i++)
    specks.push(13 * Math.sin(i * 44.2), 1.5 + 4 * Math.cos(i * 53.4), -6 + 3 * Math.sin(i * 52.8))
  const stars = new T.BufferGeometry()
  stars.setAttribute('position', new T.Float32BufferAttribute(specks, 3))
  set.add(
    new T.Points(
      stars,
      new T.PointsMaterial({ color: 0xaad8ff, size: 0.038, transparent: true, opacity: 0.5 }),
    ),
  )
  for (let j = 0; j < 2; j++) {
    let k = group(set)
    k.position.set(j ? 3.15 : -3.15, 0, -2.2)
    glow(k, colors[j], 0, 1, 0, 6, 0.22)
  }
  function mint(p, full) {
    const obj = group(p)
    disc(obj, gold, 0, 1, 0.168)
    for (let s of [-1, 1]) {
      ring(obj, edge, 0.075 * s, 0.96, 0.034)
      if (full) {
        ring(obj, etched, 0.084 * s, 0.802, 0.019)
        ring(obj, edge, 0.084 * s, 0.765, 0.015)
        let face = group(obj)
        face.position.y = s * 0.087
        face.rotation.x = (-s * Math.PI) / 2
        let star = new T.Shape()
        for (let i = 0; i < 8; i++) {
          let a = (i * Math.PI) / 4,
            r = i % 2 ? 0.24 : 0.68
          star[i ? 'lineTo' : 'moveTo'](r * Math.sin(a), r * Math.cos(a))
        }
        star.closePath()
        mesh(
          face,
          new T.ExtrudeGeometry(star, {
            depth: 0.025,
            bevelThickness: 0.022,
            bevelSize: 0.027,
            bevelSegments: 3,
          }),
          edge,
        )
        for (let i = 0; i < 28; i++)
          sphere(face, edge, 0.884 * Math.sin((i * TAU) / 28), 0.884 * Math.cos((i * TAU) / 28), 0, 0.023)
      }
    }
    return obj
  }
  const main = mint(coins, true)
  const stacks = Array.from({ length: 2 }, () => {
    const p = group(coins)
    const m = new T.InstancedMesh(disk, gold, 180),
      r = new T.InstancedMesh(disk, edge, 180)
    m.frustumCulled = r.frustumCulled = false
    p.add(m, r)
    return { p, m, r }
  })
  const M = new T.Matrix4()
  function place(x, y, z, w, h, d = w) {
    return M.makeScale(w, h, d).setPosition(x, y, z)
  }
  function stack(index, x, y, z, size, n) {
    const { p, m, r } = stacks[index]
    p.visible = true
    p.position.set(x, y, z)
    p.scale.setScalar(size)
    m.count = r.count = Math.min(180, Math.round(n))
    for (let j = 0; j < m.count; j++) {
      let dx = 0.043 * Math.sin(j * 38),
        dz = 0.049 * Math.cos(41 * j)
      m.setMatrixAt(j, place(dx, j * 0.169, dz, 1, 0.155))
      r.setMatrixAt(j, place(dx, j * 0.169 + 0.054, dz, 1.01, 0.032))
    }
    m.instanceMatrix.needsUpdate = r.instanceMatrix.needsUpdate = true
  }

  const world = group()
  function many(geometry, material) {
    const o = new T.InstancedMesh(geometry, material, 1000)
    o.frustumCulled = false
    world.add(o)
    return o
  }
  const round = new T.SphereGeometry(1, 10, 8)
  const tiles = many(new T.BoxGeometry(), mat(0x164054))
  const towers = many(new T.CylinderGeometry(1, 1, 1, 20), gold)
  const heads = many(round, mat(0xffffff))
  const eyes = many(round, white),
    pupils = many(round, black)
  const ray = new T.Raycaster()
  let overview = false
  canvas.addEventListener('click', (event) => {
    if (!overview) return
    const r = canvas.getBoundingClientRect()
    ray.setFromCamera(
      new T.Vector2(
        (2 * (event.clientX - r.left)) / r.width - 1,
        1 - (2 * (event.clientY - r.top)) / r.height,
      ),
      cam,
    )
    const hit = ray.intersectObjects([heads, towers, tiles], false)[0]
    if (hit) {
      selectLum(hit.instanceId)
      return
    }
    // Tiny gaps between tiles still belong to the nearest wallet.
    const point = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3())
    if (point && Math.abs(point.x) < 20 && Math.abs(point.z) < 12.5)
      selectLum(Math.floor(point.x + 20) + 40 * Math.floor(point.z + 12.5))
  })
  let width, height
  function size() {
    width = host.clientWidth
    height = host.clientHeight
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.setSize(width, height, false)
    cam.aspect = width / height
    cam.updateProjectionMatrix()
  }
  const hue = new T.Color()
  function board(w, selected) {
    const grid = 40,
      rows = 1000 / grid
    const distance = Math.max(46 / cam.aspect, 29.5) * 0.5
    const elevation = 0.87
    cam.position.set(0, Math.sin(elevation) * 140 + 4, Math.cos(elevation) * 140)
    cam.fov = (2 * Math.atan(distance / 140) * 180) / Math.PI
    cam.lookAt(0, 4, 0)
    for (let j = 0; j < 1000; j++) {
      const x = (j % grid) - grid / 2 + 0.5,
        z = Math.floor(j / grid) - rows / 2 + 0.5
      const h = 0.025 + Math.log1p(w.w[j] / 25) * 1.24
      const tint =
        j === 369
          ? 0x24c5ff
          : j === 70
            ? 0xff6800
            : w.skilled[j]
              ? 0x39eca4
              : w.w[j] < 1
                ? 0x546379
                : 0xffd573
      tiles.setMatrixAt(j, place(x, -0.12, z, 0.95, 0.24))
      towers.setMatrixAt(j, place(x, h / 2, z, 0.33, h))
      heads.setMatrixAt(j, place(x, h + 0.34, z, 0.38, 0.35))
      heads.setColorAt(j, hue.set(j === selected ? 0xff4285 : tint))
      eyes.setMatrixAt(j, place(x, h + 0.55, z + 0.24, 0.2, 0.18))
      pupils.setMatrixAt(j, place(x, h + 0.66, z + 0.32, 0.096, 0.105))
    }
    for (const o of world.children) {
      o.instanceMatrix.needsUpdate = true
      if (o.instanceColor) o.instanceColor.needsUpdate = true
      o.boundingSphere = null
    }
  }
  function draw(w, all, t, spin, selected) {
    if (width !== host.clientWidth || height !== host.clientHeight) size()
    overview = all
    world.visible = all
    set.visible = coins.visible = !all
    actors.forEach((a) => (a.p.visible = !all))
    canvas.style.cursor = all ? 'pointer' : 'default'
    if (all) board(w, selected)
    else {
      const span = Math.max(9.7, 5.85 * cam.aspect)
      const dist = span / (2 * cam.aspect * Math.tan((16 * Math.PI) / 180))
      cam.fov = 32
      cam.position.set(0.1 * Math.sin(t * 0.43), 1.03 + 0.155 * dist, dist)
      cam.lookAt(0, 1.03, 0)
      const spread = span * 0.25
      for (let j = 0; j < 2; j++) {
        const side = j ? 1 : -1,
          balance = w.w[j ? 70 : 369]
        const mood = balance < 15 ? -1 : balance < 65 ? 0 : 1
        actors[j].pose(
          t,
          side * spread,
          0,
          0,
          1,
          -side * (0.31 + 0.06 * Math.sin(t)),
          mood,
          -side * 0.48,
          true,
          j,
        )
        const count = balance < 0.01 ? 0 : Math.max(1, Math.round(5.5 * Math.log1p(balance / 22)))
        stack(j, side * spread * 0.45, -0.285, -0.22, 0.378, count)
      }
      main.position.set(0, 2 + 0.11 * Math.cos(t * 2.2), 0.1)
      main.scale.setScalar(0.63)
      main.rotation.set(
        1.27 + 0.24 * Math.cos(t * 1.63) + spin,
        0.2 * Math.cos(t * 0.9),
        0.28 * Math.sin(t * 1.4),
      )
    }
    cam.updateProjectionMatrix()
    renderer.render(scene, cam)
  }
  return draw
}
