import {
  AmbientLight, CanvasTexture, Color, DirectionalLight, DoubleSide,
  FrontSide, Group, Mesh, MeshPhongMaterial, PerspectiveCamera,
  Scene, SRGBColorSpace, WebGLRenderer
} from 'three'
import { sheetGeometry, tokenGeometry } from './geometry.js'
import { printCard, printChip } from './print.js'
import { FOV, SLOPE, LIFT, WIN_LIGHT, layout, pieces } from './scene.js'
import { paintSurface } from './canvas.js'

function webLayer(host) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true })
  if (!context) return null
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  host.append(canvas)
  const camera = new PerspectiveCamera(FOV, 1, 1, 30000)
  let distance
  const scene = new Scene()
  const key = new DirectionalLight(0xffefd9, 1.94)
  const fill = new DirectionalLight(0xe4eeff, .72)
  key.position.set(-4, 8, -3)
  fill.position.set(5, 4, 2)
  const ambient = new AmbientLight(0xfffcfa, 1.4)
  scene.add(key, fill, ambient)
  const chip = tokenGeometry()
  const paperBalance = new Color()

  const streak = new DirectionalLight(0xffedd7, .52)
  streak.position.set(1, 6, -6)
  scene.add(streak)
  const maps = new Map()
  const materials = new Map()
  const nodes = new Map()

  function material(type, id, light = 'normal') {
    const cacheKey = type + id + light
    if (materials.has(cacheKey)) return materials.get(cacheKey)
    const isPaper = type === 'paper'
    if (!maps.has(type + id)) {
      maps.set(type + id, new CanvasTexture(isPaper ? printCard(id) : printChip(id, type === 'edge')))
    }
    const map = maps.get(type + id)
    map.colorSpace = SRGBColorSpace
    map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
    const m = new MeshPhongMaterial({
      map, color: light === 'edge' ? 0xb2b4b8 : 0xffffff,
      bumpMap: isPaper ? map : null, bumpScale: isPaper ? .08 : 0,
      specular: isPaper ? 0x171411 : type === 'edge' ? 0x62656c : 0x141519,
      shininess: isPaper ? 14 : 43, side: isPaper ? FrontSide : DoubleSide,
      alphaTest: isPaper ? .45 : 0
    })
    materials.set(cacheKey, m)
    return m
  }

  function cardNode() {
    const root = new Group(), pivot = new Group(), blade = new Group()
    const plane = sheetGeometry()
    const back = new Mesh(plane, material('paper', 'back'))
    const face = new Mesh(plane, back.material)
    const edge = new Mesh(plane, back.material)
    edge.position.z = -.008
    back.rotation.y = Math.PI
    back.position.z = -.005
    blade.add(face, edge, back)
    pivot.add(blade)
    root.add(pivot)
    // Local bend follows the flip and relaxes on landing.
    const coords = plane.attributes.position
    return { root, set(p) {
      pivot.rotation.x = -Math.PI / 2 + p.tilt
      pivot.rotation.z = -p.yaw
      blade.rotation.y = p.flip
      face.material = material('paper', p.id)
      back.material.color.copy(paperBalance)
      if (p.id !== 'back') {
        const tone = p.highlight ? WIN_LIGHT : 1 - p.shade
        face.material.color.setRGB(tone, tone, tone, SRGBColorSpace).multiply(paperBalance)
      }
      edge.material = material('paper', p.id, 'edge')
      const flex = Math.sin(p.flip) * .085 + .015
      for (let i = 0; i < coords.count; i++) coords.setZ(i, plane.attributes.elevation.getX(i) * flex)
      coords.needsUpdate = true
      plane.computeVertexNormals()
    }}
  }

  function coinNode() {
    const root = new Mesh(chip, [])
    return { root, set(p) {
      const top = material('top', p.id)
      const side = material('edge', p.id)
      // Neutral ceramic in the same room lighting as the paper. Keep the
      // brushed metal warm only where it is printed on the chip.
      top.color.copy(paperBalance)
      side.color.copy(paperBalance).multiplyScalar(1.13)
      root.material = [side, top]
    }}
  }

  return {
    resize(w, h, dpr) {
      renderer.setPixelRatio(dpr)
      renderer.setSize(w, h, false)
      distance = h / (2 * Math.tan(camera.fov * Math.PI / 360))
      camera.position.set(0, distance * SLOPE, distance * LIFT)
      camera.lookAt(0,0,0)
      camera.near = distance * .25
      camera.far = distance * 3
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    },
    draw(list, { w,h }, night) {
      // Compensate for warm incident light on the paper alone. Linear RGB.
      if (night) paperBalance.setRGB(1.07, 1.165, 1.18)
      else paperBalance.setRGB(1.025, 1.10, 1.19)
      key.color.set(night ? 0xffe6cf : 0xffefd9)
      fill.color.set(night ? 0xb9d7ff : 0xe4eeff)
      fill.intensity = night ? 1.08 : .72
      ambient.intensity = night ? 1.0 : 1.18
      for (const {root} of nodes.values()) root.visible = false
      for (const item of list) {
        if (!nodes.has(item.key)) {
          const node = item.kind === 'card' ? cardNode() : coinNode()
          scene.add(node.root)
          nodes.set(item.key, node)
        }
        const { root, set } = nodes.get(item.key)
        root.visible = true
        // Back-project the chosen point on the felt. A tall chip stack and a
        // rising card foreshorten in perspective above this anchor.
        const v = item.y - h / 2
        const depth = v / (SLOPE + v * LIFT / distance)
        const scale = 1 - depth * LIFT / distance
        root.position.set((item.x - w / 2) * scale, item.z * scale, depth)
        root.rotation.y = item.kind === 'chip' ? -item.yaw : 0
        root.scale.setScalar(item.w * scale)
        set(item)
      }
      renderer.render(scene, camera)
    }
  }
}

export class Renderer {
  constructor(host) {
    this.host = host
    this.canvas = document.createElement('canvas')
    host.append(this.canvas)
    this.ctx = this.canvas.getContext('2d')
    this.motion = matchMedia('(prefers-reduced-motion: reduce)')
    try { this.web = webLayer(host) } catch { this.web = null }
    host.dataset.renderer = this.web ? 'webgl' : 'canvas'
    host.addEventListener('webglcontextlost', e => {
      e.preventDefault()
      this.lost = true
      this.dirty = true
    }, true)
    host.addEventListener('webglcontextrestored', () => {
      this.lost = false
      this.dirty = true
    }, true)
  }

  resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight
    const dpr = Math.min(Math.max(1.6, devicePixelRatio), 2.25, Math.sqrt(4200000 / (w*h)))
    this.geometry = layout(w,h)
    this.canvas.width = w * dpr
    this.canvas.height = h * dpr
    this.ctx.setTransform(dpr,0,0,dpr,0,0)
    if (!this.web) this.ctx.imageSmoothingQuality = 'high'
    this.web?.resize(w,h,dpr)
    this.dirty = true
  }

  draw(match, now, night) {
    if (!this.dirty && this.revision === match.revision && !this.animating) return
    this.revision = match.revision
    this.dirty = false
    const street = match.table.street === 1 ? 750 : 500
    const age = now - match.since
    const end = match.phase === 'deal' ? match.until - match.since - 150 :
      ({ action:520, reveal:530, award:900, street, buzzer:525, 'all-in':525 }[match.phase] ?? 0)
    this.animating = !this.motion.matches && age < end
    const list = pieces(match, this.geometry, now, this.motion.matches)
    paintSurface(this.ctx, list, !this.web || this.lost)
    if (!this.lost) this.web?.draw(list, this.geometry, night)
  }
}
