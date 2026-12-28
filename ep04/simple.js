// Canvas fallback for devices without WebGL 2.
export function fallback(host, selectLum) {
  const canvas = document.createElement('canvas')
  host.replaceChildren(canvas)
  const g = canvas.getContext('2d')
  let grid = null
  canvas.onclick = (event) => {
    if (!grid) return
    const col = Math.floor((event.offsetX - grid.x) / grid.size)
    const row = Math.floor((event.offsetY - grid.y) / grid.size)
    if (col >= 0 && col < 40 && row >= 0 && row < 25) selectLum(row * 40 + col)
  }
  function disc(x, y, r, color) {
    g.fillStyle = color
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  return (world, all, t, spin, selected) => {
    const w = host.clientWidth,
      h = host.clientHeight,
      d = Math.min(2, devicePixelRatio)
    if (canvas.width !== Math.round(w * d) || canvas.height !== Math.round(h * d)) {
      canvas.width = Math.round(w * d)
      canvas.height = Math.round(h * d)
    }
    g.setTransform(d, 0, 0, d, 0, 0)
    g.clearRect(0, 0, w, h)
    if (all) {
      const size = Math.min(w / 40, h / 25)
      grid = { x: (w - 40 * size) / 2, y: (h - 25 * size) / 2, size }
      world.w.forEach((v, i) => {
        const x = grid.x + ((i % 40) + 0.5) * size,
          y = grid.y + (Math.floor(i / 40) + 0.5) * size
        disc(
          x,
          y,
          size * Math.min(0.46, 0.19 + 0.05 * Math.log1p(v)),
          i === selected
            ? '#ff4285'
            : i === 369
              ? '#42d9ff'
              : i === 70
                ? '#ff9537'
                : v < 1
                  ? '#465570'
                  : '#ffc655',
        )
      })
      return
    }
    grid = null
    const r = Math.min(0.15 * w, 0.18 * h),
      y = h * 0.439
    for (const [index, color] of ['#35bfff', '#ff882c'].entries()) {
      const x = w * (index ? 0.75 : 0.25),
        s = index ? -1 : 1
      const shade = g.createRadialGradient(x - r * 0.25, y - r * 0.6, 0, x, y, r)
      shade.addColorStop(0, '#ffffff')
      shade.addColorStop(0.4, color)
      shade.addColorStop(1, index ? '#b64b12' : '#025891')
      g.strokeStyle = color
      g.lineWidth = 0.08 * r
      g.beginPath()
      g.moveTo(x, y - r * 0.8)
      g.lineTo(x + r * 0.16, y - 1.28 * r)
      for (const dir of [-1, 1]) {
        g.moveTo(x + dir * 0.39 * r, y + 0.85 * r)
        g.lineTo(x + dir * 0.48 * r, y + 1.22 * r)
      }
      g.stroke()
      disc(x + r * 0.16, y - 1.28 * r, r * 0.095, '#ffdf59')
      disc(x, y, r, shade)
      disc(x + 0.15 * s * r, y - 0.1 * r, 0.48 * r, 'white')
      disc(x + 0.23 * s * r, y - 0.1 * r, 0.29 * r, '#102542')
      disc(x + 0.2 * s * r, y - 0.21 * r, 0.09 * r, 'white')
      const poor = world.w[index ? 70 : 369] < 25
      g.strokeStyle = '#092039'
      g.lineWidth = r * 0.05
      g.beginPath()
      g.arc(
        x + 0.12 * s * r,
        y + (poor ? 0.68 : 0.5) * r,
        r * 0.15,
        poor ? Math.PI : 0,
        poor ? 2 * Math.PI : Math.PI,
      )
      g.stroke()
    }
    g.save()
    g.translate(w / 2, y + 0.15 * r * Math.sin(t * 2))
    g.scale(0.16 + 0.84 * Math.abs(Math.cos(spin + 0.48)), 1)
    disc(0, 0, r * 0.45, '#ffdd74')
    disc(0, 0, r * 0.39, '#ed9f21')
    g.fillStyle = '#fff6b8'
    g.font = 'bold ' + r * 0.5 + 'px system-ui'
    g.textAlign = 'center'
    g.fillText('✦', 0, 0.18 * r)
    g.restore()
  }
}
