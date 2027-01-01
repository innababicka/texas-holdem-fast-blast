import {
  ExtrudeGeometry, Mesh, OrthographicCamera, Scene, ShaderMaterial, WebGLRenderer
} from 'three'
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js'

// Use the same transparent render at the table, in the lobby and at the win.
// The supplied vectors all have their silhouette in the first path, including
// the mask of the multicolour mark. Preserve the cut-outs in the other two.
function model(logo, brand) {
  const svg = atob(logo.split(',')[1])
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const d = doc.querySelector('path').getAttribute('d')
  const xml = '<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="' + d + '"/></svg>'
  const path = new SVGLoader().parse(xml).paths[0]
  const geometry = new ExtrudeGeometry(SVGLoader.createShapes(path), {
    curveSegments: 12, depth: 1.65, bevelEnabled: true,
    bevelSegments: 5, bevelThickness: .35, bevelSize: brand === 1 ? .14 : .22
  })
  geometry.center()
  return geometry
}

// Satin metal under two long soft lights. The broad bands are reflected in
// the face, narrow highlights follow the actual normals of the bevels.
const vertexShader = `
  varying vec2 uvMark;
  varying vec3 normalView;
  void main(){
    uvMark = position.xy / 24.;
    normalView = normalMatrix * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`
const fragmentShader = `
  varying vec2 uvMark;
  varying vec3 normalView;
  uniform int brand;
  float lamp(float x, float width){
    float t=x/width;
    return exp(-t*t);
  }
  vec3 enamel(vec2 p){
    if(brand==0) return vec3(1.,.51,.32);
    if(brand==1) return mix(vec3(.69,.64,1.),vec3(.18,.36,1.),smoothstep(-.4,.28,p.y));
    vec3 crest=mix(vec3(1.,.81,.17),vec3(1.,.25,.16),smoothstep(-.16,.025,p.x));
    vec3 mid=mix(vec3(.12,.79,.53),vec3(.55,.41,.89),smoothstep(-.18,.18,p.x));
    return mix(mix(crest,mid,smoothstep(-.39,-.06,p.y)),vec3(.13,.5,1.),smoothstep(-.12,.15,p.y));
  }
  void main(){
    vec2 p=uvMark;
    vec3 n=normalize(normalView);
    float t=p.x*.91+p.y*.50;
    float band=lamp(t+.23,.09)+lamp(t-.275,.062)*.9;
    float grain=fract(sin(dot(floor(p*320.),vec2(12.9,78.2)))*41721.);
    vec3 base=enamel(p);
    vec3 satin=base*(.91+.26*band-.31*lamp(t-.06,.12)-.22*p.y+.058*grain);
    satin+=vec3(.95,.97,1.)*(.30*band+.10*lamp(p.y+.21,.13)+.16*lamp(t+.23,.022));
    float light=dot(n,normalize(vec3(-.25,.75,.42)));
    vec3 rim=base*(.28+.47*max(light,0.)+.19*lamp(p.x-.15,.17));
    rim+=vec3(1.,.97,.91)*(.84*lamp(light-.84,.18)+.55*lamp(light+.38,.1));
    vec3 metal=mix(rim,satin,smoothstep(.82,.96,n.z));
    gl_FragColor=vec4(clamp(metal,0.,1.),1.);
  }`

export function renderEmblems(identities) {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { antialias:true, alpha:true })
  if (!context) return
  const renderer = new WebGLRenderer({ canvas, context, antialias:true, alpha:true })
  renderer.setSize(256,256,false)
  const scene = new Scene()
  const camera = new OrthographicCamera(-13,13,13,-13,.1,100)
  camera.position.z = 50
  const material = new ShaderMaterial({ vertexShader, fragmentShader, uniforms:{ brand:{ value:0 } } })
  try {
    identities.forEach((identity, brand) => {
      const geometry = model(identity.logo, brand)
      const mesh = new Mesh(geometry,material)
      mesh.scale.y = -1
      mesh.rotation.set(.19,-.22,0)
      if (brand === 1) mesh.scale.multiplyScalar(1.16)
      material.uniforms.brand.value = brand
      scene.add(mesh)
      renderer.render(scene,camera)
      identity.logo = canvas.toDataURL()
      scene.remove(mesh)
      geometry.dispose()
    })
  } finally {
    material.dispose()
    renderer.dispose()
  }
}
