import * as T from 'three'

// Bake periodic Voronoi fractures once. RG hold a block's offset, B the
// distance to its nearest joint and A the orientation of its chipped edge.
export function fractureAtlas() {
  const n = 512,
    cells = 16
  let seed = 719
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const sites = Array.from({ length: cells * cells }, () => ({
    x: 0.12 + 0.76 * rand(),
    y: 0.12 + 0.76 * rand(),
    u: rand(),
    v: rand(),
  }))
  const bytes = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const x = (((i % n) + 0.5) * cells) / n,
      y = ((Math.floor(i / n) + 0.5) * cells) / n
    let a = 10,
      b = 10,
      nearest = sites[0],
      slope = 0
    for (let j = Math.floor(y) - 1; j <= Math.floor(y) + 1; j++) {
      for (let k = Math.floor(x) - 1; k <= Math.floor(x) + 1; k++) {
        const site = sites[(j & 15) * cells + (k & 15)]
        const dx = x - k - site.x,
          dy = y - j - site.y
        const d = dx * dx + dy * dy
        if (d < a) {
          b = a
          a = d
          nearest = site
          slope = dx * 0.4 + dy * 0.8
        } else if (d < b) b = d
      }
    }
    bytes[i * 4] = nearest.u * 255
    bytes[i * 4 + 1] = nearest.v * 255
    bytes[i * 4 + 2] = Math.min(255, (Math.sqrt(b) - Math.sqrt(a)) * 320)
    bytes[i * 4 + 3] = Math.min(255, Math.max(0, 128 + 170 * slope))
  }
  const atlas = new T.DataTexture(bytes, n, n)
  atlas.wrapS = atlas.wrapT = T.RepeatWrapping
  atlas.generateMipmaps = true
  atlas.minFilter = T.LinearMipmapLinearFilter
  atlas.magFilter = T.LinearFilter
  atlas.needsUpdate = true
  return atlas
}

// UVs refer to the current terrain canvas. The camera and the chassis use
// head-relative coordinates, with +Y up and distances in units of worm size.
// Separate fine sand and massive rock scales, anchored to the same strata
// on every visit. No UV rescaling as the rig grows or the camera zooms.
export const rockSample = `
uniform sampler2D fractures;
vec2 faultUV(vec2 world) {
  // Tilt and compress the blocks along bedding planes.
  return mat2(.86,.43,-.29,1.36)*world/220.;
}
vec2 brokenEdge(vec2 world,vec2 extent,float size,vec4 block){
  float rock=smoothstep(340.,1100.,world.y);
  return (block.rg-.5)*size/extent*mix(2.,11.,rock);
}
vec3 stoneAt(vec2 world,float lod){
  float deep=smoothstep(275.,740.,world.y);
  vec2 uv=world/48.;
  if(deep<.001)return textureLod(stone,uv,lod).rgb-.5;
  vec3 rock=textureLod(stone,world/368.,lod).rgb;
  if(deep>.999)return rock-.5;
  return mix(textureLod(stone,uv,lod).rgb,rock,deep)-.5;
}
`
const surface = `
uniform sampler2D excavation, stone;
uniform vec2 origin, extent, jaw;
uniform float size, reliefReady;
${rockSample}
float cutDepth(vec2 uv) {
  return texture2D(excavation, uv).r;
}
float lipProfile(float depth) {
  return smoothstep(.01,.27,depth)*(1.-smoothstep(.27,.64,depth));
}
float elevation(float pit,float ridge,float buried) {
  return -72.+buried*(ridge*5.+lipProfile(pit)*(7.+ridge*6.)-smoothstep(.12,.93,pit)*32.);
}
vec3 locate(vec2 uv,float z) {
  vec2 xy=((origin-jaw)+vec2(uv.x,1.-uv.y)*extent)/size;
  // A shallow oblique projection reveals the upper wall. Keep the uncut
  // surface on the interaction plane in XY and pin the screen edges.
  vec2 dist=min(uv,1.-uv)*extent/size;
  float edge=smoothstep(0.,18.,min(dist.x,dist.y));
  return vec3(xy*vec2(1.,-1.)+edge*(z+72.)*vec2(-.058,.169),z);
}
`
const groundVertex =
  surface +
  `
varying vec2 vUv;
varying vec3 localPosition;
void main(){
  vUv=uv;
  vec2 world=origin+extent*vec2(uv.x,1.-uv.y);
  float ridge=stoneAt(world,2.).b*reliefReady;
  vec4 block=textureLod(fractures,faultUV(world),1.);
  vec2 sampleUV=uv+brokenEdge(world,extent,size,block);
  vec2 r=vec2(1.7*size)/extent;
  float pit=(cutDepth(sampleUV)*2.+cutDepth(sampleUV+r)+cutDepth(sampleUV-r)
    +cutDepth(sampleUV+vec2(r.x,-r.y))+cutDepth(sampleUV+vec2(-r.x,r.y)))/6.;
  float z=elevation(pit,ridge,smoothstep(0.,6.,world.y));
  localPosition=locate(uv,z);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(localPosition,1.);
}`

// Scatter on a world-locked lattice. Sample the combined excavation texture
// in the vertex shader so crossing tunnels and refilled sand remove old rims.
const rubbleVertex =
  surface +
  `
uniform float cell;
uniform vec2 grid;
varying vec3 facet, center;
varying float tint;
vec3 hashCell(vec2 id){
  vec3 p=fract(vec3(id.xyx)*vec3(.1031,.103,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx);
}
void main(){
  float i=float(gl_InstanceID);
  vec2 id=floor(origin/cell)+vec2(mod(i,grid.x),floor(i/grid.x));
  vec3 seed=hashCell(id);
  vec2 world=(id+seed.xy)*cell;
  vec2 uv=(world-origin)/extent;
  uv.y=1.-uv.y;
  vec4 block=textureLod(fractures,faultUV(world),1.);
  float pit=cutDepth(uv+brokenEdge(world,extent,size,block));
  float rim=lipProfile(pit);
  float loose=smoothstep(.46,.78,pit)*(1.-smoothstep(.78,.97,pit));
  float debris=loose*smoothstep(.42,.79,block.r)*smoothstep(600.,1200.,world.y);
  rim=max(rim,.66*debris);
  if(world.y<0. || rim<.02){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  float ridge=stoneAt(world,2.).b*reliefReady;
  float z=elevation(pit,ridge,smoothstep(0.,6.,world.y));
  center=locate(uv,z+1.+debris*2.);
  tint=seed.z;
  float angle=mix(seed.x*6.283,block.a*.86-.43,smoothstep(450.,1100.,world.y));
  mat2 rot=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  vec3 stretch=vec3(1.,.29+seed.y*.42,.68);
  vec3 offset=position*stretch*(cell/size)*(.36+1.78*seed.z*seed.z)*rim;
  // At larval magnification a grid cell can be wider than the tunnel.
  // Limit loose grains independently of the size of deep rock plates.
  offset*=mix(min(.33,2.4*size/cell),1.,smoothstep(340.,1100.,world.y));
  offset.xy=rot*offset.xy;
  facet=normal/stretch;
  facet.xy=rot*facet.xy;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(center+offset,1.);
}`
// All receivers use the same head-relative coordinates, positive Y down.
export const headlamp = `
uniform float pressure;
uniform vec2 forward;
float beamAt(vec2 p){
  float along=dot(p,forward);
  float side=abs(dot(p,vec2(-forward.y,forward.x)));
  float spread=side/(max(0.,along-14.)+25.);
  float cone=1.-smoothstep(.07,.53,spread);
  return smoothstep(9.,27.,along)*cone*exp(-max(0.,length(p)-14.)/(126.+pressure*75.));
}
`
const rubbleFragment = `
varying vec3 facet,center;
varying float tint;
${headlamp}
uniform vec3 mineral;
void main(){
  vec3 n=normalize(facet);
  float sun=max(0.,dot(n,normalize(vec3(-.4,.85,.55))));
  float lamp=beamAt(center.xy*vec2(1.,-1.));
  float incidence=max(0.,dot(n,normalize(vec3(-center.xy,45.))));
  vec3 stoneColor=mineral*(.22+tint*.52)*(.24+sun*1.1);
  gl_FragColor=vec4(stoneColor+lamp*incidence*vec3(.58,.27,.08),1.);
  #include <colorspace_fragment>
}`

export function cutaway(uniforms: Record<string, T.IUniform>, fragmentShader: string) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: groundVertex,
      fragmentShader,
      side: T.DoubleSide,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  // One instanced draw. No per-frame CPU array of fragments or GPU readback.
  // These chips span only a few pixels. A flat, chipped octahedron keeps
  // hard facets while cutting vertex work even for discarded grid cells.
  const rock = new T.OctahedronGeometry(1, 0)
  const geometry = new T.InstancedBufferGeometry()
  geometry.setAttribute('position', rock.getAttribute('position'))
  geometry.setAttribute('normal', rock.getAttribute('normal'))
  const cell = { value: 1 },
    grid = { value: new T.Vector2() }
  const rubble = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { ...uniforms, cell, grid },
      vertexShader: rubbleVertex,
      fragmentShader: rubbleFragment,
    }),
  )
  rubble.frustumCulled = false
  rubble.renderOrder = -9
  function resize(w: number, h: number, detail: number) {
    // Scale tessellation with the viewport, capped for high-density devices.
    const spacing = Math.max(5, Math.sqrt((w * h) / (47000 * detail)))
    mesh.geometry.dispose()
    mesh.geometry = new T.PlaneGeometry(
      1,
      1,
      Math.max(2, Math.ceil(w / spacing)),
      Math.max(2, Math.ceil(h / spacing)),
    )
  }
  function update(w: number, h: number, detail: number, hasCuts: boolean) {
    rubble.visible = hasCuts && detail > 0.4
    if (!rubble.visible) return
    // Quantized spacing prevents the stones from sliding when zoom changes.
    cell.value = 2 ** Math.ceil(Math.log2(Math.sqrt((w * h) / (8000 * detail))))
    grid.value.set(Math.ceil(w / cell.value) + 1, Math.ceil(h / cell.value) + 1)
    geometry.instanceCount = grid.value.x * grid.value.y
  }
  function dispose() {
    mesh.geometry.dispose()
    mesh.material.dispose()
    geometry.dispose()
    rubble.material.dispose()
  }
  return { mesh, rubble, resize, update, dispose }
}
