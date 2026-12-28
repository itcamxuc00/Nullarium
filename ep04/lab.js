import { YardSaleWorld } from '../yardsale-sim.js'

const $ = (id) => document.getElementById(id)
const settings = {
  base: [{}, 'Each player has a 50% chance to win. The winner keeps the full stake.'],
  pot: [
    { wealthTaxRate: 0.005 },
    'Each round, everyone contributes 0.5% of their balance and receives 50¢ back.',
  ],
  trade: [{ tradeTaxRate: 0.2 }, '20% of every win goes into a pot, split equally after each round.'],
  head: [
    { headStartCount: 1, headStartMult: 10 },
    'Lum #0 starts with $1,000. The rest share the remaining $99,000 equally.',
  ],
  skill: [
    { skilledCount: 50, skillEdge: 0.01 },
    'Lums #0 to #49 win 51% of flips against ordinary Lums. All other odds stay even.',
  ],
  strong: [
    { skilledCount: 50, skillEdge: 0.1 },
    'Lums #0 to #49 win 60% of flips against ordinary Lums. All other odds stay even.',
  ],
}
const number = (x) => x.toLocaleString('en-US')
const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const money = (x) => (x > 0 && x < 0.01 ? '< $0.01' : dollars.format(x))
const params = new URLSearchParams(location.search)
function read(key, fallback, max) {
  const value = params.get(key)
  return value && /^\d+$/.test(value) && Number(value) <= max ? Number(value) : fallback
}
const stake = read('stake', 20, 50)
$('stake').value = stake > 0 && stake % 5 === 0 ? stake : 20
$('seed').value = read('seed', 42, 4294967295)
if (Object.hasOwn(settings, params.get('mode'))) $('mode').value = params.get('mode')
let all = params.get('view') === 'world',
  selected = read('lum', null, 999)
let world,
  samples,
  running = false,
  dirty = true,
  prev = 0,
  fraction = 0,
  time = 0,
  spin = 0,
  previousDraw = 0
const end = 2000
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let draw = null
function updateRange(el) {
  el.style.setProperty('--val', ((el.value - el.min) / (el.max - el.min)) * 100 + '%')
}
function init() {
  const mode = $('mode').value
  world = new YardSaleWorld({
    seed: Number($('seed').value),
    beta: Number($('stake').value) / 100,
    ...settings[mode][0],
  })
  samples = [[world.w[369], world.w[70]]]
  $('rule').textContent = settings[mode][1]
  $('percent').textContent = $('stake').value + '%'
  updateRange($('stake'))
}
function seek(target, reset = false) {
  target = Math.max(0, Math.min(end, target))
  if (reset || !world || target < world.round) init()
  while (world.round < target) {
    world.stepRound()
    samples.push([world.w[369], world.w[70]])
  }
  if (target === end) play(false)
  update()
}
function jump(target, reset = false) {
  play(false)
  seek(target, reset)
}
function inspect(i) {
  selected = i
  const s = $('inspect')
  if (i === null) s.textContent = 'Tap a Lum to inspect its balance'
  else
    s.textContent =
      'Lum #' +
      i +
      '  ·  ' +
      money(world.w[i]) +
      '  ·  ' +
      number(world.wins[i]) +
      ' W / ' +
      number(world.losses[i]) +
      ' L'
  dirty = true
}
function changeView(on) {
  all = on
  $('arena').classList.toggle('overview', on)
  $('scores').hidden = on
  $('inspect').hidden = !on
  $('duo').setAttribute('aria-pressed', !on)
  $('world').setAttribute('aria-pressed', on)
  dirty = true
}
function update() {
  const m = world.metrics()
  $('round').textContent = number(m.round)
  $('flips').textContent = number(m.totalTrades) + ' flips'
  $('seek').value = m.round
  updateRange($('seek'))
  for (const [key, i] of [
    ['blue', 369],
    ['orange', 70],
  ]) {
    $(key).textContent = money(world.w[i])
    $(key + 'Record').textContent = number(world.wins[i]) + ' W  /  ' + number(world.losses[i]) + ' L'
  }
  $('median').textContent = money(m.median)
  $('poor').textContent = number(m.below1)
  $('shareTop').textContent = m.top1Pct.toFixed(2) + '%'
  $('rich').textContent = '#' + m.richestId + ' · ' + money(m.top1)
  if (m.round === 0 && !world.headStartCount) $('rich').textContent = 'All tied'
  const extra = $('extra')
  extra.textContent = world.headStartCount
    ? 'Lum #0 · ' + money(m.headStartWealth) + ' · Rank ' + number(m.headStartRank)
    : world.skilledCount
      ? 'Favored group · ' + m.skilledBelow1 + ' of 50 below $1'
      : world.tradeTaxRate || world.wealthTaxRate
        ? 'Last payout per Lum · ' + money(world.lastTaxCollected / world.n)
        : ''
  extra.hidden = !extra.textContent
  $('step').disabled = $('finish').disabled = m.round === end
  $('reset').disabled = m.round === 0
  for (const b of $('jumps').querySelectorAll('button'))
    b.classList.toggle('active', Number(b.value) === m.round)
  if (!running) $('play').querySelector('span').textContent = m.round === end ? 'Replay' : 'Play'
  $('status').textContent = running ? 'Running' : m.round === end ? 'Finished' : 'Paused'
  inspect(selected)
  plot()
}
function play(on) {
  if (on && world.round === end) seek(0)
  running = on
  fraction = 0
  prev = performance.now()
  $('play').querySelector('span').textContent = on ? 'Pause' : world?.round === end ? 'Replay' : 'Play'
  $('play')
    .querySelector('path')
    .setAttribute('d', on ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M6 4v16l13-8z')
  $('status').classList.toggle('playing', on)
  $('status').textContent = on ? 'Running' : world?.round === end ? 'Finished' : 'Paused'
  dirty = true
}
function plot() {
  const c = $('plot'),
    g = c.getContext('2d'),
    d = Math.min(2, devicePixelRatio)
  const w = c.clientWidth,
    h = c.clientHeight
  if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) {
    c.width = Math.round(w * d)
    c.height = Math.round(h * d)
  }
  g.setTransform(d, 0, 0, d, 0, 0)
  g.clearRect(0, 0, w, h)
  let max = 100
  for (const [a, b] of samples) max = Math.max(max, a, b)
  const step = 10 ** Math.floor(Math.log10(max / 3))
  max = Math.ceil(max / step) * step
  const span = Math.max(1, world.round)
  const x = (r) => 58 + ((w - 70) * r) / span,
    y = (v) => h - 27 - ((h - 50) * v) / max
  g.font = '12px Consolas, monospace'
  g.fillStyle = '#9caec4'
  g.lineWidth = 1
  for (let i = 0; i <= 2; i++) {
    let v = (i * max) / 2
    g.fillText('$' + number(v), 0, y(v) + 4)
    g.strokeStyle = '#253549'
    g.beginPath()
    g.moveTo(58, y(v))
    g.lineTo(w - 10, y(v))
    g.stroke()
  }
  g.fillText('0', 55, h - 7)
  if (world.round) {
    g.textAlign = 'right'
    g.fillText('R ' + number(world.round), w - 9, h - 7)
    g.textAlign = 'left'
  }
  for (const k of [0, 1]) {
    g.strokeStyle = k ? '#ff9c51' : '#5ad8ff'
    g.lineWidth = 2
    g.beginPath()
    for (let r = 0; r < samples.length; r++) g.lineTo(x(r), y(samples[r][k]))
    g.stroke()
    g.fillStyle = g.strokeStyle
    g.beginPath()
    g.arc(x(world.round), y(samples[world.round][k]), 3.5, 0, 2 * Math.PI)
    g.fill()
  }
}
$('plot').onclick = (e) => jump(Math.round((world.round * (e.offsetX - 58)) / ($('plot').clientWidth - 70)))
for (const n of [20, 100, 336, 500, 700, 800, 2000]) {
  const b = document.createElement('button')
  b.value = n
  b.textContent = number(n)
  b.onclick = () => jump(n)
  $('jumps').append(b)
}
$('play').onclick = () => play(!running)
$('reset').onclick = () => jump(0)
$('step').onclick = () => jump(world.round + 1)
$('finish').onclick = () => jump(end)
$('seek').oninput = (e) => jump(Number(e.target.value))
$('mode').onchange = () => jump(world.round, true)
$('stake').oninput = () => jump(world.round, true)
$('seed').onchange = (e) => {
  if (!e.target.validity.valid) e.target.value = world.seed
  jump(world.round, true)
}
$('seed').onkeydown = (e) => {
  if (e.key === 'Enter') e.target.blur()
}
$('shuffle').onclick = () => {
  $('seed').value = Math.floor(Math.random() * 1000000)
  jump(world.round, true)
}
$('original').onclick = () => {
  $('seed').value = 42
  $('mode').value = 'base'
  $('stake').value = 20
  selected = null
  changeView(false)
  jump(20, true)
}
$('duo').onclick = () => changeView(false)
$('world').onclick = () => changeView(true)
$('help').onclick = () => {
  play(false)
  $('about').showModal()
}
$('share').onclick = async () => {
  const u = new URL(location.href)
  u.search = new URLSearchParams({
    mode: $('mode').value,
    seed: world.seed,
    stake: $('stake').value,
    round: world.round,
  })
  if (all) u.searchParams.set('view', 'world')
  if (all && selected !== null) u.searchParams.set('lum', selected)
  try {
    await navigator.clipboard.writeText(u.href)
    $('share').querySelector('span').textContent = 'Copied!'
    $('share').classList.add('copied')
    setTimeout(() => {
      $('share').querySelector('span').textContent = 'Share'
      $('share').classList.remove('copied')
    }, 2000)
  } catch {
    prompt('Copy a link to this round', u.href)
  }
}
function tick(now) {
  const dt = Math.min(0.25, Math.max(0, (now - prev) / 1000))
  prev = now
  if (running) {
    fraction += dt * Number($('speed').value)
    const rounds = Math.floor(fraction)
    fraction -= rounds
    if (rounds) seek(world.round + rounds)
  }
  if (!reduced.matches) {
    time += dt
    if (running) spin = (spin + 4 * dt) % (2 * Math.PI)
    else spin *= Math.exp(-10 * dt)
  }
  if (draw && (dirty || (!all && !reduced.matches && now - previousDraw >= 1000 / 30))) {
    draw(world, all, time, spin, selected)
    previousDraw = now
    dirty = false
  }
  requestAnimationFrame(tick)
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) play(false)
})
new ResizeObserver(() => {
  dirty = true
  plot()
}).observe($('plot'))
new ResizeObserver(() => (dirty = true)).observe($('scene'))
changeView(all)
seek(read('round', 20, end))
requestAnimationFrame(tick)
import('./scene.js')
  .then(({ createScene }) => {
    draw = createScene($('scene'), inspect)
    dirty = true
  })
  .catch(async () => {
    const { fallback } = await import('./simple.js')
    draw = fallback($('scene'), inspect)
    dirty = true
  })
