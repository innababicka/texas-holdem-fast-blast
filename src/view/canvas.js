import { printCard, printChip, softShadow } from './print.js'
import { ASPECT } from './geometry.js'
import { SLOPE, LIFT, WIN_LIGHT } from './scene.js'

const PI = Math.PI
const compress = tilt => SLOPE * Math.cos(tilt) + LIFT * Math.sin(tilt)

// Project the visible half of the same sidewall used on the 3D cylinder.
function paintChip(ctx, id, w, yaw) {
  const wall = printChip(id, true)
  const height = .114 * LIFT / SLOPE
  ctx.scale(w,w)
  ctx.translate(0,-height/2)
  // Clip the projected texture to one continuous silhouette. Otherwise
  // the ends of the narrow strips form visible steps around the bevel.
  ctx.save()
  ctx.beginPath()
  ctx.arc(0,height,.5,0,PI)
  ctx.lineTo(-.5,0)
  ctx.lineTo(.5,0)
  ctx.closePath()
  ctx.clip()
  const strips = 32
  for (let i=0; i<strips; i++) {
    const x = (i + .5) / strips - .5
    const near = Math.abs(x) - .5 / strips
    const far = Math.abs(x) + .5 / strips
    const top = Math.sqrt(.25 - far*far) - .01
    const bottom = Math.sqrt(.25 - near*near) + height
    const angle = Math.asin(x * 2) + yaw
    const u = (1 + angle / (2 * PI)) % 1
    ctx.drawImage(wall, u * (wall.width - 8), 0, 8, wall.height,
      i/strips - .5, top, 1/strips+.008, bottom-top)
  }
  ctx.fillStyle = '#0c10182e'
  ctx.fillRect(-.5,0,1,.5+height)
  ctx.restore()
  ctx.rotate(yaw)
  ctx.drawImage(printChip(id), -.5,-.5,1,1)
}

export function paintSurface(ctx, list, drawFaces) {
  const shadows = paintSurface.cache ??= [softShadow(false), softShadow(true)]
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  for (const item of list) {
    const { kind, x, y, z, w, yaw, tilt, flip, stackHeight } = item
    const card = kind === 'card'
    if (!card && z > .061 * w) continue
    if (stackHeight > w * .23) {
      // The soft shadow cast beyond the foot of the pile grows with it.
      ctx.save()
      ctx.translate(x + stackHeight * .24, y + stackHeight * .12)
      ctx.rotate(.4)
      ctx.globalAlpha = .32
      const width = w * 1.42 + stackHeight * .65
      ctx.drawImage(shadows[0], -width/2, -w*.49, width, w*.98)
      ctx.restore()
    }
    ctx.save()
    ctx.translate(x + w * .045 + z * .68, y + w * .053 + z * .27)
    ctx.scale(1, card ? compress(tilt) : SLOPE)
    ctx.rotate(yaw)
    ctx.globalAlpha = (card ? .5 : .6) / (1 + z / w * 2)
    const breadth = w * 1.29 * (card ? .25 + .75 * Math.abs(Math.cos(flip)) : 1.15)
    const length = w * 1.26 * (card ? ASPECT : 1.16)
    ctx.drawImage(shadows[Number(card)], -breadth / 2, -length / 2, breadth, length)
    ctx.restore()
  }
  if (!drawFaces) return
  for (const { kind, id, x,y,z,w,yaw,tilt,flip,shade,highlight } of list) {
    ctx.save()
    ctx.translate(x, y - z * LIFT)
    ctx.scale(1, compress(tilt))
    if (kind === 'card') {
      ctx.rotate(yaw)
      ctx.scale(Math.abs(Math.cos(flip)), 1)
      const face = flip > PI/2 ? 'back' : id
      if (highlight) ctx.filter = 'brightness(' + WIN_LIGHT + ')'
      ctx.drawImage(printCard(face), -w/2, -w*ASPECT/2,w,w*ASPECT)
      if (shade) {
        // Keep the paper opaque when two private cards overlap.
        ctx.beginPath()
        ctx.roundRect(-w/2, -w*ASPECT/2, w, w*ASPECT, w/18)
        ctx.globalAlpha = shade
        ctx.fillStyle = '#000'
        ctx.fill()
      }
    } else paintChip(ctx,id,w,yaw)
    ctx.restore()
  }
}
