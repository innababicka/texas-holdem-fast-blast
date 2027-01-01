import { CylinderGeometry, PlaneGeometry, BufferAttribute } from 'three'

export const ASPECT = 1.445

// A turned cross-section with a recessed centre, rim and chamfered lip.
// Project the entire face atlas across the bevel, then unwrap only the wall.
export function tokenGeometry() {
  const lip = .04
  const profile = [
    [.30,.046], [.309,.049], [.321,.057], [.336,.057],
    [.344,.054], [.475,.054], [.493,.051], [.50,lip],
    [.5,.024], [.5,-.025], [.5,-lip], [.492,-.05], [.475,-.055],
    [.331,-.055], [.31,-.047], [.30,-.046]
  ]
  const segments = 48
  const geometry = new CylinderGeometry(.30,.30,.092,segments,profile.length - 1)
  const { position, uv } = geometry.attributes
  profile.forEach(([radius, elevation], row) => {
    for(let i = 0; i <= segments; i++) {
      const t = i / segments
      const vertex = row * (segments + 1) + i
      position.setXYZ(vertex, radius * Math.sin(t*2*Math.PI), elevation, radius * Math.cos(t*2*Math.PI))
      uv.setXY(vertex, t, .5 + elevation / (2 * lip))
    }
  })
  // CylinderGeometry emits vertical wedges, not horizontal bands. Classify
  // each triangle by height before assigning its material and UV projection.
  const wall = [], faces = []
  const indices = geometry.index.array
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i+1], c = indices[i+2]
    const height = (position.getY(a) + position.getY(b) + position.getY(c)) / 3
    const group = Math.abs(height) < lip ? wall : faces
    group.push(a, b, c)
  }
  geometry.setIndex(wall.concat(faces))
  geometry.clearGroups()
  geometry.addGroup(0, wall.length, 0)
  geometry.addGroup(wall.length, faces.length, 1)

  // Each face needs independent UVs where the cap meets the sidewall.
  geometry.computeVertexNormals()
  const unwrapped = geometry.toNonIndexed()
  const p = unwrapped.attributes.position
  const tex = unwrapped.attributes.uv
  for (let i=wall.length; i<p.count; i++) tex.setXY(i, .5 + p.getX(i), .5 - p.getZ(i))
  geometry.dispose()
  return unwrapped
}

// Flexible paper with a separate height per vertex and a thin contrasting edge.
export function sheetGeometry() {
  const plane = new PlaneGeometry(1, ASPECT, 18, 24)
  const coords = plane.attributes.position
  const elevations = new Float32Array(coords.count)
  for (let i = 0; i < coords.count; i++) elevations[i] = coords.getY(i) ** 2
  plane.setAttribute('elevation', new BufferAttribute(elevations, 1))
  return plane
}
