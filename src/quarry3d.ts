import { wildlife } from './wildlife/pass.ts'
import { cutaway, fractureAtlas, headlamp, rockSample } from './cutaway3d.ts'
import { layerAt, layers } from './depth.ts'
import { machine } from './machine3d.ts'
import * as T from 'three'
import { graphics } from './graphics.ts'
import { excavationMask } from './terrain.ts'
import { rockHeights } from './lighting.ts'
import type { Game } from './game.ts'
import type { huntingView } from './view.ts'

type View = ReturnType<typeof huntingView>
const minerals = [
  '#ba7138',
  '#945445',
  '#977969',
  '#697489',
  '#646077',
  '#397890',
  '#923c28',
  '#427669',
  '#4c405e',
]

// The relief atlas encodes two slopes and height. Sample at two scales in
// world space. The separate excavation mask follows the actual digging paths.
// Blend near contacts between strata. Keep the same palette on loose chips.
const palettes = minerals.map((color) => new T.Color(color))
function mineralAt(out: T.Color, y: number) {
  const i = layerAt(y)
  const next = layers[i + 1]?.depth
  const boundary = next && y > next - 145 ? i + 1 : i
  if (boundary === 0) return out.copy(palettes[0])
  const d = layers[boundary].depth
  return out
    .copy(palettes[boundary - 1])
    .lerp(palettes[boundary], T.MathUtils.smoothstep(y, d - 145, d + 145))
}

const fragmentShader = `
uniform sampler2D paint, stone, excavation;
uniform vec2 origin, extent, jaw, texel;
uniform float size, reliefReady, airTime, airDetail, impulse;
${headlamp}
uniform vec3 mineral;
varying vec2 vUv;
varying vec3 localPosition;
${rockSample}
float stratum(float depth,float start,float end){
  return smoothstep(start-120.,start+120.,depth)*(1.-smoothstep(end-120.,end+120.,depth));
}
void main(){
  vec3 base=texture2D(paint,vUv).rgb;
  vec2 world=origin+extent*vec2(vUv.x,1.-vUv.y);
  vec2 p=(world-jaw)/size;
  vec2 uv=world/48.;
  // Filter subpixel relief as the camera pulls back. Shadow taps must
  // use the same footprint or the edge of the beam sparkles in motion.
  float footprint=max(length(dFdx(world)),length(dFdy(world)));
  float lod=clamp(log2(max(.01,footprint*512./mix(48.,368.,smoothstep(275.,740.,world.y))))-.94,0.,2.6);
  vec3 slab=stoneAt(world,lod)*reliefReady;
  vec3 sand=(texture2D(stone,uv*4.3+slab.z*.08).rgb-.5)*reliefReady;
  float side=abs(dot(p,vec2(-forward.y,forward.x)));
  float lamp=beamAt(p);
  vec3 light=normalize(vec3(-p,52.));
  vec2 d=max(texel,vec2(4.*size)/extent);
  float hard=smoothstep(340.,1100.,world.y);
  vec2 fault=faultUV(world);
  vec4 block=texture2D(fractures,fault);
  vec4 chip=texture2D(fractures,fault*3.47+vec2(.31,.17));
  vec2 cutUV=vUv+brokenEdge(world,extent,size,block)
    +size/extent*((chip.rg-.5)*hard*2.35+(slab.xy+sand.xy)*1.6);
  float pit=texture2D(excavation,cutUV).r;
  vec2 wall=vec2(texture2D(excavation,cutUV+vec2(d.x,0.)).r-texture2D(excavation,cutUV-vec2(d.x,0.)).r,
                  texture2D(excavation,cutUV-vec2(0.,d.y)).r-texture2D(excavation,cutUV+vec2(0.,d.y)).r);
  float lip=clamp(length(wall)*1.8,0.,1.);
  vec3 face=normalize(cross(dFdx(localPosition),dFdy(localPosition)));
  vec3 normal=normalize(vec3(-slab.xy*1.45-sand.xy*.7+wall*1.9+face.xy*vec2(.24,-.24),.83+.17*face.z));
  // A slower, cooler rock layer is exposed through open tunnels. Keep
  // sunlight and falling sediment in the original registration.
  vec2 rearUV=(world-.13*(origin+.5*extent))/61.;
  // Refraction belongs to the distant rock, never to the aiming plane.
  float thermal=stratum(world.y,5500.,8000.)*smoothstep(.46,.93,pit);
  rearUV.x+=thermal*.014*sin(world.y*.29+airTime*4.+slab.z);
  vec3 rear=texture2D(stone,rearUV).rgb-.5;
  float floorMask=smoothstep(.46,.93,pit);
  vec3 back=vec3(.008,.010,.018)+mineral*.073*(.65+rear.b-.42*rear.g);
  vec4 rearBlocks=texture2D(fractures,mat2(.81,-.43,.34,1.3)*rearUV*.67+rear.xy*.012);
  float reliefBack=.42+rearBlocks.r*.68+.44*rearBlocks.a+.53*rear.b
    -.52*(1.-smoothstep(.015,.13,rearBlocks.b));
  back*=mix(1.,max(.2,reliefBack),hard*.56);
  base=mix(base,back,floorMask*.88*reliefReady);
  vec3 skylight=normalize(vec3(-.5,-.77,.62));
  float rim=max(0.,dot(normal,skylight));
  float diffuse=max(0.,dot(normal,light));
  float sheen=pow(max(0.,dot(normal,normalize(light+vec3(0.,0.,1.)))),24.);
  float ridge=stoneAt(world+light.xy*mix(.432,3.312,smoothstep(275.,740.,world.y)),lod).b-slab.z;
  lamp*=1.-.7*reliefReady*smoothstep(.04,.31,ridge-light.z*.12);
  float ao=clamp(.91+slab.z*.78+sand.z*.25-.54*pit,.22,1.22);
  vec3 lit=base*(vec3(.29,.41,.58)+rim*vec3(.86,.95,1.02))*ao;
  lit+=vec3(1.,.58,.2)*lamp*((base*3.4+.12)*(.17+diffuse)*ao+.28*sheen);
  lit+=vec3(1.,.57,.14)*.32*lamp*exp(-side*.076);
  lit+=vec3(1.,.34,.046)*.64*exp(-length(p-forward*19.)*.063);
  // Split ledges along the same joints that displace the excavation.
  float seam=block.b+(.5-chip.a)*.22-sand.z*.12;
  float crack=1.-smoothstep(.015,.115,seam);
  float small=1.-smoothstep(.015,.14,chip.b);
  float exposure=smoothstep(.005,.15,pit)*(1.-smoothstep(.62,.98,pit));
  float shelf=clamp(.65*lip+.76*exposure,0.,1.);
  float bevel=1.-smoothstep(.03,.16,abs(seam-.16));
  float relief=.48+block.r*.62+chip.g*.36+slab.z*.7+sand.z*.45
    +bevel*(block.a-.52)*1.7;
  float shade=(1.-.84*crack)*(1.-.46*small);
  vec3 rock=mineral*max(.06,relief)*shade;
  float strata=sin(pit*26.+slab.z*6.+sand.z*4.);
  vec3 cliff=mineral*(.48+.18*strata+.36*slab.z)*(.22+rim+lamp*diffuse);
  // Lighter snapped faces catch the work light. The undercut and the
  // recessed floor lose skylight as the wall turns away from the opening.
  vec3 ledge=rock*(.19+rim*.98+lamp*diffuse*1.65);
  ledge*=1.-.82*smoothstep(.27,.94,pit);
  // Follow the exposed section through several layers of host rock.
  float section=pit*3.4+block.a*.65+slab.b*.42;
  float seamBand=1.-smoothstep(.025,.19,abs(fract(section)-.5));
  vec3 coreRock=mix(mineral,vec3(.36,.22,.11),.43*block.g);
  ledge=mix(ledge,coreRock*(.16+.63*rim+.39*diffuse*lamp)*(.54+chip.a)*shade,
    hard*smoothstep(.15,.55,pit)*.69);
  ledge*=1.-hard*(.58*seamBand+.21*crack);
  ledge+=hard*vec3(.21,.132,.061)*bevel*block.g*rim*(1.-pit);
  // Raking light across intact bedding. Keep the existing fracture map in
  // register with the cut, but expose only parts of each joint at the surface.
  float intact=hard*(1.-smoothstep(.0,.11,pit))*(1.-shelf);
  vec2 bedding=mat2(.82,.56,-.31,1.68)*world;
  vec3 grit=(texture2D(stone,bedding/93.+slab.z*.026).rgb-.5)*reliefReady;
  vec4 flake=texture2D(fractures,bedding/47.+grit.z*.012);
  float wear=texture2D(stone,bedding/285.+.37).b;
  float outcrop=smoothstep(.33,.64,wear+grit.z*.42);
  float weather=smoothstep(.22,.74,chip.r+grit.z+slab.z*.65)*(.34+.66*outcrop);
  float split=crack*(.09+.87*weather)+small*.48*smoothstep(.34,.8,block.r+grit.z);
  float flint=(flake.g-.5)*(.18+.48*weather);
  float tooth=bevel*(block.a-.5)*2.1*weather;
  vec3 grainNormal=normalize(vec3((block.rg-.5)*.49+(chip.rg-.5)*.41
    +grit.xy*2.7+sand.xy*1.35,.86));
  float rake=dot(grainNormal,skylight);
  float textureLight=.81+outcrop*.18+(rake-.54)*.94+tooth+flint+grit.z*1.12;
  float shadow=1.-min(.82,split*.8);
  vec3 bed=lit*.74+mineral*(.041+.042*block.g+.032*chip.g);
  bed*=clamp(textureLight,.29,1.85)*shadow;
  // Sparse bright chips on facing planes, subdued outside the beam.
  float glint=smoothstep(.78,.97,flake.r+grit.z*.46)*smoothstep(.59,.95,rake);
  bed+=glint*shadow*(mineral*.29+lamp*vec3(.33,.21,.08));
  // Granite inclusions range from dark mica to pale feldspar.
  float depth=world.y+slab.z*86.;
  float granite=stratum(depth,2100.,3000.);
  float mica=smoothstep(.63,.9,flake.b+grit.z*.6);
  bed+=granite*mica*(vec3(.024,.022,.021)*smoothstep(.24,.76,chip.r)-bed*.46*step(flake.g,.38));
  // Column bundles emerge through smoother basalt flows.
  float basalt=stratum(depth,3000.,4100.);
  vec4 column=texture2D(fractures,mat2(1.02,-.16,.22,.35)*world/317.+grit.z*.01);
  float flow=smoothstep(.22,.62,wear+slab.z*.75);
  vec3 lavaRock=(lit*.82+mineral*.045)*(.5+column.g*.56+grit.z*1.85+.32*column.a+flint*.76)
    *(.5+.5*smoothstep(.01,.13,column.b));
  bed=mix(bed,lavaRock,basalt*(.18+.53*flow));
  // Crystals grow in groups along faults, below pickup brightness.
  float quartz=stratum(depth,4100.,5500.);
  float prism=smoothstep(.57,.84,column.r+slab.z)*smoothstep(.38,.67,chip.g+.25*grit.z);
  bed+=quartz*prism*vec3(.01,.105,.15)*(.23+.77*block.a)*(.14+bevel+small*.5);
  float volcanic=stratum(depth,5500.,8000.);
  float heat=smoothstep(.52,.9,wear+.33*block.g+grit.z);
  bed+=volcanic*heat*vec3(.39,.052,.006)*crack*(.04+.96*chip.r)*smoothstep(.18,.69,column.g+grit.z);
  float ancient=stratum(depth,8000.,15000.);
  float band=abs(fract((world.y-.26*world.x+grit.z*5.+slab.z*22.)/18.)-.5);
  bed+=ancient*(1.-smoothstep(.015,.083,band))*vec3(.11,.077,.034)*block.g*shadow;
  float abyss=smoothstep(14880.,15120.,depth);
  bed*=1.-abyss*(.18+.59*smoothstep(.35,.8,column.r));
  bed+=abyss*vec3(.062,.029,.16)*smoothstep(.59,.93,flake.r+grit.z)
     *smoothstep(.55,.89,column.g)*bevel;
  float clay=stratum(depth,600.,1300.);
  bed=mix(bed,lit*(.9+.9*grit.z)+mineral*.052*flake.r,clay*.68);
  float sediment=stratum(depth,1300.,2100.);
  float beddingHeight=world.y*.68+world.x*.07+slab.z*7.+grit.z;
  bed*=1.+sediment*(.17*sin(beddingHeight)+.23*sin(.39*beddingHeight));
  // Column faces, prism growth and magma share the host rock but
  // follow different cleavage directions and weathering patterns.
  float parting=smoothstep(.03,.16,column.b);
  vec3 pillar=vec3(.032,.039,.061)*(.3+.81*column.a+.31*column.g+grit.z)
    *(.24+.76*parting)*(.42+.58*shadow)*(.52+.48*rim);
  bed=mix(bed,pillar*(1.+lamp*1.6),basalt*.58);
  bed+=basalt*vec3(.027,.031,.048)*smoothstep(.68,.87,column.a)*parting*shadow;
  float glimmer=.68+.32*sin(airTime*1.3+column.r*11.);
  if(quartz>0.){
  vec4 needles=textureLod(fractures,mat2(1.34,.14,.72,.47)*world/182.+slab.xy*.005,clamp(log2(footprint*3.8),0.,4.));
  float geode=quartz*smoothstep(.55,.78,wear+.13*column.g+.05*slab.z);

  vec3 gem=mix(vec3(.045,.018,.137),vec3(.013,.24,.31),needles.r);
  bed+=gem*geode*glimmer*(.1+.75*needles.a)*smoothstep(.02,.18,needles.b);
  bed+=geode*vec3(.18,.37,.45)*smoothstep(.71,.96,needles.a)*needles.g;
  }
  float magma=volcanic*smoothstep(.64,.82,wear+column.r*.23+slab.z*.08);
  float pulse=.84+.16*sin(.033*world.x+airTime*1.8);
  bed+=magma*vec3(.92,.125,.012)*pulse*(.74*crack+.065+.07*chip.g)*shadow;
  bed+=abyss*vec3(.08,.036,.19)*glimmer*(1.-parting)*smoothstep(.45,.82,column.r);
  bed*=1.-sediment*.31*smoothstep(.55,.93,sin(.48*beddingHeight+column.b));
  bed+=ancient*vec3(.084,.056,.021)*smoothstep(.64,.81,wear)*bevel*shadow;
  lit=mix(lit,bed,intact);
  lit=mix(lit,mix(cliff,ledge,hard),shelf);
  lit*=1.-.68*smoothstep(.54,.87,pit)*(1.-smoothstep(.88,1.,pit));
  // Narrow, discontinuous shelves on the inside of a cut. Never grow
  // across a junction, where depth is one across the entire floor.
  float chipped=smoothstep(.35,.8,block.r+grit.z+.25*chip.g);
  float bench=1.-smoothstep(.045,.18,abs(pit-.79+chip.a*.125));
  lit+=hard*bench*chipped*rock*(.11+rim*.29+lamp*.42);
  // Mineral deposits follow selected joints, branching into fine cracks.
  float pocket=texture2D(fractures,fault*.39+.21).a;
  float ore=smoothstep(.53,.73,pocket+.18*slab.z);
  float vein=max(crack,small*.52*(1.-smoothstep(.12,.52,seam)));
  vec3 metal=mix(vec3(.82,.33,.09),vec3(.11,.67,.67),smoothstep(.56,.71,block.g));
  lit+=hard*ore*vein*metal*(.18+.82*chip.r)*(.38+rim+lamp)
        *(.055+.94*shelf)*(1.-floorMask);
  // The floor is farther from the chassis and receives a wider penumbra.
  vec2 shadowOffset=vec2(-1.6,4.2+pit*2.)*size/extent;
  float contact=texture2D(excavation,vUv+shadowOffset).g;
  lit*=1.-mix(.84*contact,.63*sqrt(contact),pit);
  // The cut lip catches the moving lamp while the recess receives
  // diffuse bounce from the opposite wall. Leave the actor layer clear.
  float depthFade=smoothstep(280.,1350.,world.y);
  float nearJaw=exp(-length(p)*.017);
  vec3 bounce=vec3(1.,.51,.19)*(.057+.065*pressure);
  lit+=bounce*(shelf*lamp*(.45+diffuse)+nearJaw*floorMask*.43);
  lit*=1.-.25*depthFade*floorMask*(1.-nearJaw);
  lit+=vec3(.002,.003,.006)*depthFade*shadow*(1.-nearJaw)*(.55+.45*rear.b);
  lit+=vec3(1.,.37,.07)*volcanic*heat*crack*.022*shadow;
  // The headlamp scatters through suspended fines. Keep the hot centre
  // narrow and let the existing relief occlude its wider reflected skirt.
  float along=dot(p,forward);
  float axial=side/(18.+max(0.,along)*.18);
  float core=exp(-axial*axial*3.8)*exp(-max(0.,along-17.)*.013);
  float shaft=lamp*(.19+.88*core)*(.82+.24*diffuse+.31*slab.z);
  float pool=nearJaw*nearJaw*(.12+.05*pressure);
  vec3 tungsten=mix(vec3(1.,.38,.094),vec3(1.,.71,.39),core);
  lit*=mix(vec3(1.),vec3(.76,.83,.94),depthFade*(1.-nearJaw));
  lit+=tungsten*(shaft+pool)*(.48+.52*hard)*(1.+.32*pressure);
  // Dust is visible inside a cut and in the headlamp. A long drifting
  // noise footprint softens the haze without changing the solid surface.
  float air=clamp(.72*floorMask+.69*lamp,0.,1.);
  vec2 drift=world*vec2(.004,.012)+vec2(.017,-.009)*airTime;
  float haze=texture2D(stone,drift).b;
  vec3 mist=mix(vec3(.09,.15,.25),vec3(.55,.17,.05),volcanic);
  mist=mix(mist,vec3(.06,.38,.42),quartz);
  lit+=mist*air*haze*(.16+.13*rearBlocks.a)*depthFade;
  if(airDetail>.4&&air>.01){
    // Sediment falls in cool air, spores and embers rise.
    vec2 gridPos=(world+vec2(airTime*1.6,airTime*mix(-6.,4.,volcanic+quartz)))/12.;
    gridPos=mat2(.91,.42,-.42,.91)*gridPos;
    gridPos.x+=.39*sin(gridPos.y*.73);
    vec2 id=floor(gridPos);
    vec3 hash=fract(id.xyx*vec3(.1031,.103,.0973));
    hash+=dot(hash,hash.yzx+33.33);
    vec3 rand=fract((hash.xxy+hash.yxx)*hash.zyx);
    vec2 q=fract(gridPos)-.18-.64*rand.xy;
    q.y+=volcanic*.13*sin(airTime*2.1+rand.x*6.);
    q.x+=.1*sin(airTime*1.7+rand.z*6.);
    float mote=1.-smoothstep(.012,.036+min(.08,footprint*.061),length(q));
    vec3 fleck=mix(vec3(.73,.59,.39),vec3(.12,.95,.8),quartz);
    lit+=mix(fleck,vec3(1.,.28,.046),volcanic)*mote*air*.68*smoothstep(.44,.91,rand.z);
  }
  // Local halo from the cutting arc, before the protected sprite pass.
  // Never apply bloom to labels, targeting indicators or the entire frame.
  float arcDist=length(p-forward*16.);
  float halo=exp(-arcDist*.028);
  float occlusion=clamp(.65*lip+.42*contact+.4*crack,0.,1.);
  vec2 edgeUV=vUv*2.-1.;
  float vignette=smoothstep(.43,1.81,dot(edgeUV,edgeUV));
  lit*=1.-.19*occlusion*hard-.22*vignette*depthFade;
  lit+=vec3(1.,.44,.105)*halo*(.071*pressure+.54*impulse)*(1.-.55*occlusion);
  // Lift warm highlights in the impact cone, cool the shadow side.
  float scatter=halo*(1.-occlusion)*impulse;
  lit+=vec3(.16,.073,.023)*scatter+vec3(.009,.013,.024)*depthFade*vignette;
  // Preserve daylight, luminous pickups and high-chroma warnings.
  float signal=max(max(base.g,base.b),base.r-.24);
  gl_FragColor=vec4(mix(base,lit,smoothstep(0.,6.,world.y)*(1.-smoothstep(.38,.95,signal))),1.);
  #include <colorspace_fragment>
}`
function grit() {
  const geo = new T.BufferGeometry()
  const seeds = new Float32Array(180 * 3)
  for (let i = 0; i < seeds.length; i++) seeds[i] = (Math.sin(i * 712.7) * 317.37) % 1
  geo.setAttribute('position', new T.BufferAttribute(seeds, 3))
  const mat = new T.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      pixels: { value: 1 },
      power: { value: 0 },
      heat: { value: 0 },
      strike: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float time,pixels,power,strike;
      varying float fade,chip;
      void main(){
        float t=fract(position.x+time*(1.25+abs(position.z)));
        chip=step(.66,abs(position.z));
        float side=sign(position.y);
        vec2 p=vec2(18.-t*(32.+30.*power+abs(position.z)*42.),side*(14.+abs(position.y)*42.*t*(1.-t)));
        p.y+=side*t*(10.+strike*17.)*abs(position.z);
        p.x-=strike*t*14.;
        vec4 point=modelViewMatrix*vec4(p,24.,1.);
        point.y-=t*t*mix(6.,31.,chip);
        gl_Position=projectionMatrix*point;
        gl_PointSize=clamp(pixels*(1.+abs(position.z)*2.)*(1.-t),1.,12.);
        fade=(1.-t)*(.35+abs(position.z)*.65);
        gl_PointSize*=mix(2.4,1.08,chip);
      }`,
    fragmentShader: `
      varying float fade,chip;
      uniform float heat;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float r=mix(length(q),abs(q.x)+abs(q.y)*.71,chip);
        vec3 dust=mix(vec3(.43,.26,.12),vec3(.27,.14,.12),heat);
        vec3 spark=mix(vec3(1.,.72,.24),vec3(1.,.19,.015),heat*(1.-fade));
        gl_FragColor=vec4(mix(dust,spark,chip),fade*mix(.24,1.,chip)*(1.-smoothstep(.34*chip,.5,r)));
        #include <colorspace_fragment>
      }`,
  })
  const points = new T.Points(geo, mat)
  points.frustumCulled = false
  return points
}

export function createQuarry(onLoss: () => void) {
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: false })
  const canvas = renderer.domElement
  canvas.id = 'quarry3d'
  const source = document.createElement('canvas').getContext('2d', { alpha: false })!
  const front = document.createElement('canvas').getContext('2d')!
  front.canvas.id = 'quarryFront'
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 500)
  camera.position.z = 200
  const paint = new T.CanvasTexture(source.canvas)
  paint.colorSpace = T.SRGBColorSpace
  paint.minFilter = T.LinearFilter
  paint.generateMipmaps = false
  // Draw interaction cues and actors in a separate plane behind the worm.
  // This keeps the displaced terrain from bending sprites or warning lanes.
  const actors = document.createElement('canvas').getContext('2d')!
  const animals = wildlife(scene, actors)
  const sprites = new T.CanvasTexture(actors.canvas)
  sprites.colorSpace = T.SRGBColorSpace
  sprites.minFilter = T.LinearFilter
  sprites.generateMipmaps = false
  function beginActors(stones: Game['materials']['stones']) {
    animals.begin(stones)
    actors.resetTransform()
    actors.clearRect(0, 0, actors.canvas.width, actors.canvas.height)
    actors.setTransform(source.getTransform())
    return actors
  }
  const cuts = document.createElement('canvas').getContext('2d', { alpha: false })!
  const excavation = new T.CanvasTexture(cuts.canvas)
  excavation.generateMipmaps = false
  excavation.minFilter = T.LinearFilter
  const pixels = new Uint8Array(512 * 512 * 4)
  const stone = new T.DataTexture(pixels, 512, 512)
  stone.generateMipmaps = true
  stone.minFilter = T.LinearMipmapLinearFilter
  stone.magFilter = T.LinearFilter
  stone.wrapS = stone.wrapT = T.RepeatWrapping
  const u = {
    fractures: { value: fractureAtlas() },
    paint: { value: paint },
    mineral: { value: new T.Color() },
    excavation: { value: excavation },
    texel: { value: new T.Vector2() },
    stone: { value: stone },
    reliefReady: { value: 0 },
    impulse: { value: 0 },
    airTime: { value: 0 },
    airDetail: { value: 1 },
    origin: { value: new T.Vector2() },
    extent: { value: new T.Vector2() },
    jaw: { value: new T.Vector2() },
    forward: { value: new T.Vector2() },
    size: { value: 1 },
    pressure: { value: 0 },
  }
  const layer = new T.Mesh(
    new T.PlaneGeometry(),
    new T.ShaderMaterial({
      uniforms: { ...u, sprites: { value: sprites } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 coord;
      void main(){
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      ${headlamp}
      uniform sampler2D sprites;
      uniform vec2 origin, extent, jaw;
      uniform float size;
      varying vec2 coord;
      void main(){
        vec4 paint=texture2D(sprites,coord);
        vec2 p=(origin-jaw+extent*vec2(coord.x,1.-coord.y))/size;
        // Limit bounce to midtones so emissive pickups and warning hues survive.
        float saturation=max(paint.r,max(paint.g,paint.b))-min(paint.r,min(paint.g,paint.b));
        float spill=beamAt(p)*(1.-smoothstep(.18,.52,saturation))*smoothstep(0.,6.,jaw.y);
        paint.rgb+=vec3(.77,.42,.16)*spill*(.14+sqrt(paint.rgb))*(1.-paint.rgb);
        gl_FragColor=paint;
        #include <colorspace_fragment>
      }`,
    }),
  )
  layer.renderOrder = -5
  layer.frustumCulled = false
  const ground = cutaway(u, fragmentShader)
  scene.add(ground.mesh, ground.rubble, layer)
  const key = new T.DirectionalLight(0xffeed2, 3.3)
  key.position.set(-2, 5, 4)
  const edge = new T.DirectionalLight(0x8bcfff, 1.65)
  edge.position.set(1, -4, 1)
  scene.add(key, edge, new T.HemisphereLight(0xfff6df, 0x8097bb, 0.7))
  const rigModel = machine(scene)
  const dust = grit()
  scene.add(dust)
  function draw(g: Game, view: View, rig: number, finishes: string[], reduce: boolean) {
    const { x, y, w, h, unit } = view
    const { m, size, drive } = g
    const head = m.points[0],
      neck = m.points[1]
    const angle = neck ? Math.atan2(neck.y - head.y, head.x - neck.x) : -m.angle
    // Keep coordinates small even in the Abyss. The head is the local origin.
    camera.left = (x - head.x) / size
    camera.right = camera.left + w / size
    camera.top = (head.y - y) / size
    animals.place(camera, unit * size)
    camera.bottom = camera.top - h / size
    camera.updateProjectionMatrix()
    u.origin.value.set(x, y)
    u.extent.value.set(w, h)
    u.jaw.value.set(head.x, head.y)
    u.forward.value.set(Math.cos(angle), -Math.sin(angle))
    u.size.value = size
    u.pressure.value = drive.pressure
    u.impulse.value = reduce ? 0 : Math.min(1, drive.cameraImpulse)
    u.airTime.value = reduce ? 0 : g.time
    u.airDetail.value = reduce ? 0 : graphics.current.detail
    layer.scale.set(w / size, h / size, 1)
    layer.position.set((camera.left + camera.right) / 2, (camera.top + camera.bottom) / 2, -32)
    sprites.needsUpdate = true
    const hasCuts = excavationMask(cuts, g, x, y, w, h)
    mineralAt(u.mineral.value, m.y)
    ground.update(w, h, graphics.current.detail, hasCuts)
    excavation.needsUpdate = true
    if (rockHeights && !u.reliefReady.value) {
      const field = rockHeights
      const encode = (v: number) => Math.max(0, Math.min(255, 128 + v))
      for (let j = 0; j < 512; j++)
        for (let i = 0; i < 512; i++) {
          const k = j * 512 + i
          pixels[4 * k] = encode((field[j * 512 + ((i + 1) & 511)] - field[j * 512 + ((i - 1) & 511)]) * 82)
          pixels[4 * k + 1] = encode((field[(k + 512) & 262143] - field[(k - 512) & 262143]) * 82)
          pixels[4 * k + 2] = encode((field[k] - 2.6) * 39)
          pixels[4 * k + 3] = 255
        }
      stone.needsUpdate = true
      u.reliefReady.value = 1
    }
    paint.needsUpdate = true
    rigModel.update(g, angle, rig, finishes, reduce)
    dust.visible = !reduce && g.time > 0 && m.y > 0
    dust.rotation.z = angle
    dust.geometry.setDrawRange(0, Math.floor((60 + 120 * drive.pressure) * graphics.current.detail))
    dust.material.uniforms.time.value = g.time
    dust.material.uniforms.pixels.value = unit * size
    dust.material.uniforms.power.value = drive.pressure
    dust.material.uniforms.strike.value = Math.min(1, drive.load)
    dust.material.uniforms.heat.value =
      T.MathUtils.smoothstep(m.y, 5450, 5650) * (1 - T.MathUtils.smoothstep(m.y, 7900, 8100))
    renderer.render(scene, camera)
    front.resetTransform()
    front.clearRect(0, 0, front.canvas.width, front.canvas.height)
    front.setTransform(unit, 0, 0, unit, -x * unit, -y * unit)
    return front
  }
  function resize(w: number, h: number) {
    // CanvasTexture storage is immutable once uploaded. Release the old
    // allocation before changing its dimensions on rotation or mode change.
    if (source.canvas.width !== w || source.canvas.height !== h) {
      paint.dispose()
      sprites.dispose()
    }
    ground.resize(w, h, graphics.current.detail)
    excavation.dispose()
    cuts.canvas.width = Math.ceil(w / 2)
    cuts.canvas.height = Math.ceil(h / 2)
    u.texel.value.set(1 / cuts.canvas.width, 1 / cuts.canvas.height)
    renderer.setSize(w, h, false)
    for (const ctx of [source, actors, front]) {
      ctx.canvas.width = w
      ctx.canvas.height = h
    }
  }
  canvas.addEventListener('webglcontextlost', onLoss)
  document.getElementById('scene')!.after(canvas, front.canvas)
  function dispose() {
    animals.dispose()
    canvas.removeEventListener('webglcontextlost', onLoss)
    canvas.remove()
    front.canvas.remove()
    for (const item of [
      rigModel,
      excavation,
      paint,
      stone,
      u.fractures.value,
      ground,
      layer.geometry,
      layer.material,
      sprites,
      dust.geometry,
      dust.material,
    ])
      item.dispose()
    renderer.dispose()
    if (!renderer.getContext().isContextLost()) renderer.forceContextLoss()
  }
  return { source, beginActors, draw, resize, dispose }
}
export type Quarry = ReturnType<typeof createQuarry>
