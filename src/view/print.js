import { rankLabel } from '../poker/cards.js'
import { ASPECT } from './geometry.js'
import ceramicSource from '../../assets/materials/chips.webp'
import suitSource from '../../assets/materials/suits.webp'
import clothSource from '../../assets/materials/linen.webp'
import reverseSource from '../../assets/materials/reverse.webp'

const W = 450, H = Math.round(W * ASPECT)
const cache = new Map()
const [ceramic, marks, linen, reverse] = [ceramicSource, suitSource, clothSource, reverseSource].map(src => {
  const img = new Image()
  img.src = src
  return img
})
export const ready = Promise.all([ceramic, marks, linen, reverse].map(img => img.decode()))

function surface(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  draw(ctx)
  return canvas
}

// UV windows in the three material atlases. Use a closer weave sample
// on small faces so the threads survive minification on a phone.
const regions = {
  s: [78, 20, 490, 587], h: [670, 59, 535, 541],
  c: [53, 660, 539, 566], d: [704, 640, 464, 595]
}

function foil(ctx, suit, x, y, height) {
  const r = regions[suit]
  const width = height * r[2] / r[3]
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(marks, ...r, x-width/2, y-height/2, width, height)
  ctx.restore()
}

function face(ctx, id, small) {
  const label = rankLabel(id), suit = id[1]
  const red = suit === 'h' || suit === 'd'
  const color = red ? '#a20a18' : '#17181d'
  ctx.drawImage(linen, 70, 24, 676, 974, 0, 0, W, H)
  // Neutralize only the linen, before printing the colored suits and ranks.
  ctx.save()
  ctx.globalCompositeOperation = 'color'
  ctx.fillStyle = '#fff'
  ctx.fillRect(0,0,W,H)
  ctx.restore()
  ctx.fillStyle = 'rgba(248,250,255,.45)'
  ctx.fillRect(0,0,W,H)
  ctx.textAlign = 'center'
  ctx.font = 'bold 118px Georgia, serif'
  // Georgia's 3, 4, 5, 7, 9 and Q extend below the baseline. Fit the
  // visible ink into the same box above the suit in both corners.
  const rankBottom = 109, gap = 19, suitHeight = 78
  const metrics = ctx.measureText(label)
  const scaleY = 84 / (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent)
  const scaleX = Math.min(1, scaleY, 105 / metrics.width)
  const baseline = rankBottom / scaleY - metrics.actualBoundingBoxDescent
  for (let i=0; i<2; i++) {
    ctx.save()
    if (i) { ctx.translate(W,H); ctx.rotate(Math.PI) }
    if (small) ctx.scale(1.13,1.13)
    const ink = ctx.createLinearGradient(0,0,124,39)
    ink.addColorStop(0, color)
    ink.addColorStop(.58, red ? '#d91a23' : '#353538')
    ink.addColorStop(1, color)
    ctx.save()
    ctx.scale(scaleX,scaleY)
    // Keep the fine ink shadow in the same coordinate system as the glyph.
    // WebKit can displace a canvas text shadow after scaling and rotation.
    ctx.fillStyle = '#2c1c1755'
    ctx.fillText(label, 68 / scaleX, baseline + 1.3 / scaleY)
    ctx.fillStyle = ink
    ctx.fillText(label, 68 / scaleX, baseline)
    ctx.restore()
    foil(ctx, suit, 68, rankBottom + gap + suitHeight / 2, suitHeight)
    ctx.restore()
  }
  // The rank is in the two opposing indices. A single large suit is
  // intentionally used across the whole modern deck, including court cards.
  foil(ctx, suit, W/2, H/2+2, suit === 'h' ? 254 : 279)
}

// Use the original texture's luminance for the brushed silver and its relief.
function silver(ctx, x, y, width, height) {
  ctx.save()
  ctx.globalCompositeOperation = 'color'
  ctx.fillStyle = '#bcbec2'
  ctx.fillRect(x, y, width, height)
  ctx.restore()
}

function cardSurface(id, width) {
  const height = Math.round(width * ASPECT)
  return surface(width, height, ctx => {
    ctx.scale(width / W, height / H)
    ctx.beginPath()
    ctx.roundRect(0, 0, W, H, 25)
    ctx.clip()
    if (id === 'back') {
      ctx.drawImage(reverse,0,0,W,H)
      silver(ctx,0,0,W,H)
    } else face(ctx, id, width < W)
    const grad = ctx.createLinearGradient(0,0,W,H)
    grad.addColorStop(0,id === 'back' ? '#f6f7fc09' : '#ffffff2c')
    grad.addColorStop(.45,'#ffffff00')
    grad.addColorStop(.95,'#302f3523')
    ctx.fillStyle = grad
    ctx.fillRect(0,0,W,H)
    ctx.strokeStyle = id === 'back' ? '#f3f5fa85' : '#ffffffac'
    ctx.lineWidth = 5
    ctx.stroke()
  })
}

// Each guide card is a small standalone canvas. Avoid filling the table's
// full-resolution texture cache just to open the hand rankings on a phone.
export function guideCard(id) {
  return cardSurface(id, 180)
}

export function printCard(id) {
  if (!cache.has(id)) cache.set(id, cardSurface(id, W))
  return cache.get(id)
}

// Both finishes have four brushed inserts like the set in the lobby.
// Narrower inserts distinguish small denominations without a second color.
const obsidian = '#141518', ivory = '#e4e3e1'
const palette = {
  100: [ivory, 56], 25: [obsidian, 56],
  5: [ivory, 40], 1: [obsidian, 40], D:['#ececef', 0]
}

function metal(ctx, x, width) {
  const brushed = ctx.createLinearGradient(x,0,x+width,0)
  for (const [t,color] of [[0,'#696b6f'],[.11,'#b3b5ba'],[.38,'#fafbff'],[.82,'#a4a6ac'],[1,'#696b71']])
    brushed.addColorStop(t,color)
  return brushed
}

function rim(ctx, id) {
  const [stone, width] = palette[id]
  ctx.fillStyle = stone
  ctx.fillRect(0,0,1024,48)
  if (width) {
    for (let i=0; i<=4; i++) {
      const x = 256*i - width/2
      ctx.fillStyle = metal(ctx,x,width)
      ctx.fillRect(x,0,width,48)
    }
  }
  const shade = ctx.createLinearGradient(0,0,0,48)
  for(const [t,color] of [[0,'#0008'],[.12,'#fff4'],[.24,'#fff0'],[.75,'#0001'],[1,'#000b']])
    shade.addColorStop(t,color)
  ctx.fillStyle = shade
  ctx.fillRect(0,0,1024,48)
}

function chipFace(ctx, id) {
  const [stone, width] = palette[id]
  const black = stone === obsidian
  const half = 192 * Math.sin(Math.PI * width / 1024)
  ctx.translate(192,192)
  ctx.fillStyle = stone
  ctx.fillRect(-192,-192,384,384)
  ctx.lineWidth = 1
  ctx.strokeStyle = black ? '#ffffff0d' : '#332f2c10'
  for (let r=130; r<192; r+=3) {
    ctx.beginPath()
    ctx.arc(0,0,r,0,2*Math.PI)
    ctx.stroke()
  }
  for (let i=0; i<4; i++) {
    ctx.fillStyle = metal(ctx,-half,2*half)
    ctx.fillRect(-half,-192,2*half,54)
    ctx.rotate(Math.PI/2)
  }
  ctx.beginPath()
  ctx.arc(0,0,129,0,2*Math.PI)
  ctx.clip()
  ctx.drawImage(ceramic,black ? 28 : 913,16,828,852,-192,-192,384,384)
  silver(ctx,-192,-192,384,384)
}

export function printChip(id, edge = false) {
  const key = String(id) + edge
  if (cache.has(key)) return cache.get(key)
  const canvas = edge ? surface(1024,48,ctx => rim(ctx,id)) : surface(384,384,ctx => {
    ctx.beginPath()
    ctx.arc(192,192,192,0,2*Math.PI)
    ctx.clip()
    if (id === 'D') {
      ctx.fillStyle = '#e6e5e3'
      ctx.fillRect(0,0,384,384)
      ctx.fillStyle = '#202125'
      ctx.textAlign = 'center'
      ctx.font = 'bold 220px Georgia'
      ctx.fillText('D',192,269)
      ctx.strokeStyle = '#585a61'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.arc(192,192,154,0,2*Math.PI)
      ctx.stroke()
    } else chipFace(ctx,id)
  })
  cache.set(key,canvas)
  return canvas
}

export function softShadow(rectangle) {
  return surface(256,256,ctx => {
    // Keep the solid shape off-canvas so only its diffuse shadow is cached.
    ctx.translate(-512,0)
    ctx.shadowOffsetX = 512
    ctx.shadowColor = '#0c0806'
    ctx.shadowBlur = 20
    ctx.beginPath()
    if (rectangle) ctx.roundRect(27,24,202,208,17)
    else ctx.arc(128,128,99,0,2*Math.PI)
    ctx.fill()
  })
}
