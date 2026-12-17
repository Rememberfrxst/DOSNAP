import { jumpDecks } from './decks.js'
import { districts } from './districts.js'
import winterRoad from '../art/asphalt_snow.webp'
import weatheredRoad from '../art/road_damaged_clean.webp'
import rockPhoto from '../art/rock_face_03.webp'
import masonry from '../art/red_bricks_04.webp'
import roadPhoto from '../art/asphalt_02.jpg'
import cliffPhoto from '../art/cliff_side.jpg'
import * as T from 'three'
import { center, height, heading, slope, finish, bend, stage } from './race.js'
const { sin, cos, PI } = Math
const textureLoader = new T.TextureLoader()
const asphalt = textureLoader.load(roadPhoto)
const cliffDiffuse = textureLoader.load(cliffPhoto)
const worn = textureLoader.load(weatheredRoad),
  frost = textureLoader.load(winterRoad)
const granite = textureLoader.load(rockPhoto),
  bricks = textureLoader.load(masonry)
const staticMaps = new Set([
  asphalt,
  cliffDiffuse,
  worn,
  frost,
  granite,
  bricks,
])
for (const map of staticMaps) {
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
}
cliffDiffuse.repeat.set(3, 2)
granite.repeat.set(2, 2)
bricks.repeat.set(2, 3)
bricks.colorSpace = T.SRGBColorSpace

let seed = 982
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
export function texture(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
export function plane(map, w, h, parent, x, y, z, flat = false) {
  const obj = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  )
  if (flat) obj.rotation.x = -PI / 2
  parent.add(obj)
  obj.position.set(x, y, z)
  return obj
}
export function trackPos(s, x = 0, y = 0) {
  const k = slope(s),
    offset = x / Math.sqrt(1 + k * k)
  return new T.Vector3(center(s) + offset, height(s) + y, -s + offset * k)
}
const vertex = `
varying vec3 pos;
varying vec2 vUv;
void main(){
  pos=(modelMatrix*vec4(position,1.)).xyz;
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`
const common = `
varying vec3 pos;
varying vec2 vUv;
uniform float time;
uniform sampler2D grain;
uniform sampler2D asphalt;
uniform vec3 headlights;
uniform vec3 facing;
float noise(vec2 p){return texture2D(grain,p/512.).r;}
vec3 sun=normalize(vec3(.84,.209,-1.));
uniform vec3 haze;
uniform float night;
uniform float rain;
uniform float snow;
uniform float urban;
uniform float country;
uniform sampler2D surfaceMap;
uniform float routeLength;
uniform float tubeOffset;
uniform float noon;
uniform vec3 horizon;
uniform vec3 zenith;
float sq(float x){return x*x;}
`
function shader(code, uniforms) {
  return new T.ShaderMaterial({
    vertexShader: vertex,
    uniforms,
    side: T.DoubleSide,
    fragmentShader: common + code,
  })
}
const skyCode = `
void main(){
 vec3 d=normalize(pos-cameraPosition);
 float h=max(d.y,0.);
 float r=length(d-sun);
 vec3 c=mix(horizon,zenith,smoothstep(.02,.52,h));
 vec2 uv=d.xz/(h+.04)*vec2(6.,18.)+vec2(time*.065,0.);
 float n=noise(uv)*.45+noise(uv*2.27)*.28+noise(uv*5.1)*.16+noise(uv*13.)*.09;
 c=mix(c,mix(vec3(1.,.875,.83),vec3(1.),noon),smoothstep(.41,.69,n)*smoothstep(.05,.26,h)*.59*(1.-night));
 c+=vec3(1.,.58,.245)*.114/(r+.067)*(1.-night)*(1.-rain)*(1.-.66*noon);
 c=mix(c,vec3(1.,1.,.89),(1.-smoothstep(.048,.050,r))*(1.-rain));
 if(night>.5)c+=step(.996,noise(floor(d.xy*900.)+.5))*smoothstep(.13,.5,h);
 c=mix(c,haze,1.-smoothstep(0.,.104,h));
 gl_FragColor=vec4(c,1.);
}`
const seaCode = `
void main(){
 vec3 d=normalize(pos-cameraPosition);
 vec2 p=pos.xz*vec2(.68,4.);
 float a=noise(p+time*.55)*.66+noise(p*2.4-time*.72)*.34;
 float r=abs(d.x-sun.x);
 vec3 c=mix(vec3(.07,.27,.40),vec3(.69,.55,.62),smoothstep(-.45,.0,d.y));
 c+=.22*(a-.42)+vec3(1.,.62,.35)*pow(a,3.)*.55/(r+.035);
 gl_FragColor=vec4(mix(c*(1.-night*.73),haze,smoothstep(130.,800.,distance(pos,cameraPosition))),1.);
}`
const roadCode = `
void main(){
 vec3 d=normalize(pos-cameraPosition);
 float dist=distance(pos,cameraPosition);
 float x=abs(vUv.x),s=vUv.y;
 vec2 uv=vUv;
 vec3 aggregate=texture2D(asphalt,uv*.155).rgb;
 vec3 overlay=texture2D(surfaceMap,uv*.081).rgb;
 float grit=texture2D(grain,uv*.18,-1.5).r;
 float wet=noise(uv*vec2(1.98,.55))*.64+noise(uv*vec2(9.,1.9))*.36;
 float fine=noise(uv*37.);
 float tracks=smoothstep(.68,.99,cos((x-1.55)*3.625));
 vec3 c=mix(vec3(.173,.174,.197),vec3(.246,.25,.285),wet);
 c+=(aggregate-.347)*.68+.096*(grit-.5)+.06*(fine-.5)-tracks*.031;
 c*=.9+.19*texture2D(asphalt,uv.yx*.054).g;
 float shoulder=smoothstep(7.65,10.18,x);
 c+=(overlay.r-.44)*(.16+.12*country)*(1.-snow);
 c*=1.-.12*max(0.,cos(x*2.41))*smoothstep(.25,.74,wet);
 c=mix(c,vec3(.77,.84,.96)*(.58+.45*overlay.r),snow*clamp(smoothstep(.38,.89,wet+overlay.r*.28)+shoulder*.65,0.,1.));
 c=mix(c,vec3(.61,.48,.3),country*shoulder*wet*.44);
 if(urban>.5){
    float block=mod(s+uv.x*.61,80.);
    float shadow=smoothstep(1.,4.,block)*(1.-smoothstep(54.,59.,block));
    c*=1.-.32*shadow*(1.-night);
    // Soft shafts of sunlight between buildings, cooler shadows along the kerb.
    float bay=smoothstep(.53,.92,cos(.31416*(s+uv.x*.32)));
    c+=vec3(.138,.108,.068)*bay*(.24+.76*shoulder)*(1.-night)*(1.-rain);
    float broken=wet*.19+fine*.065;
    float reflected=pow(.5+.5*cos(uv.x*2.3+.32+broken),4.);
    float glazing=.5+.5*cos(s*2.9+broken*8.);
    c+=vec3(.26,.46,.57)*(rain+.48*night)*reflected*glazing*wet*wet;
    c*=1.-.27*shoulder;
    c+=vec3(.1,.48,.45)*rain*wet*.36*pow(.5+.5*cos(s*.07854),4.);
 }
 // Repaired seams, lamp shadows and expansion joints.
 float crack=abs(mod(x+.16*noise(uv*.61)+.052*fine,4.3)-2.15);
 c*=1.-.27*(1.-smoothstep(.008,.03,crack))*(1.-smoothstep(2.,37.,dist));
 c*=1.-.22*(1.-smoothstep(0.,.052,abs(mod(s,31.)-15.5)));
 float shade=abs(mod(s-uv.x*.89+9.6,32.)-16.);
 c*=1.-.23*(1.-smoothstep(.06,.22,shade))*smoothstep(2.,9.,x)*(1.-rain);
 float light=pow(max(0.,dot(d.xz,sun.xz)),23.);
 c+=vec3(1.,.53,.27)*(light*.55+.055)*smoothstep(.23,.88,wet+fine*.16)*(1.-night)*(1.-rain)*(1.-.67*noon);
 c+=horizon*(.24+.29*rain)*pow(1.-abs(d.y),11.);
 c*=1.-night*.54;
 float lamp=pow(max(0.,1.-abs(8.-x)*.31),3.)*(.5+.5*cos((s+5.)*.19635));
 c+=mix(vec3(1.,.69,.37),vec3(.27,.73,1.),night)*lamp*(rain+night)*(.27+.35*wet);
 vec3 lightDelta=pos-headlights;
 float ahead=dot(lightDelta,facing);
 float across=abs(dot(lightDelta,vec3(-facing.z,0.,facing.x)));
 float beam=1.-smoothstep(.4,1.65+.21*max(ahead,0.),abs(across-.94));
 c+=vec3(.4,.41,.46)*(night+rain*.38)*beam*smoothstep(1.8,4.,ahead)*(1.-smoothstep(8.,49.,ahead));
 float line=1.-smoothstep(.057,.091,abs(mod(x+2.6,5.2)-2.6));
 float markings=max(line*step(mod(s,11.),4.)*step(x,9.),1.-smoothstep(.075,.11,abs(x-9.92)));
 c=mix(c,vec3(.96,.951,.87),markings*(.54+grit*.38)*(1.-smoothstep(60.,160.,dist)));
 if(urban>.5){
   float crosswalk=mod(s,80.);
   if(crosswalk>34.&&crosswalk<37.8&&x<9.6)c=mix(c,vec3(.93,.91,.85),(.42+.43*grit)*step(mod(uv.x,1.45),.79));
   if(crosswalk>32.5&&crosswalk<32.97)c=mix(c,vec3(.9),.7);
   if(x<.32)c=mix(c,vec3(1.,.68,.05),step(.089,x)*.88);
   if(crosswalk>17.&&crosswalk<23.){
     float lane=abs(mod(uv.x,5.2)-2.6);
     float arrow=crosswalk<20.?step(lane,.16):step(lane,(23.-crosswalk)*.31);
     c=mix(c,vec3(.9),arrow*(.53+.24*grit));
   }
 }
 // Shoulder paint, worn curb blocks, grid slots and timing lines.
 float edge=1.-smoothstep(.071,.106,abs(x-9.52));
 c=mix(c,vec3(1.,.71,.14),edge*(.58+grit*.34));
 if(x>10.12)c=mix(vec3(.96,.95,.84),vec3(.86,.104,.052),step(mod(s,5.),2.5))*(.65+.36*grit);
 if(s>-4.&&s<44.){
  float box=abs(mod(uv.x+2.6,5.2)-2.6);
  float along=mod(s+8.,10.);
  float grid=max(step(box,1.46)*step(along,.18),step(abs(box-1.41),.06)*step(along,2.2));
  c=mix(c,vec3(1.,.968,.865),grid*(.46+grit*.43));
 }
 // Approach chevrons and staggered finish-line stripes.
 float toFinish=routeLength-s;
 if(toFinish>4. && toFinish<82. && x>7.55 && x<9.3){
    float dash=mod(toFinish-(x-7.55)*1.35,6.);
    c=mix(c,vec3(1.,.72,.19),.88*step(dash,1.65));
 }
 if(abs(s-routeLength)<1.4){
  c=mix(c,vec3(mod(floor(uv.x/.7)+floor((s-routeLength)/.7),2.)),.79);
 }
 float gate=abs(mod(s+routeLength*.125,routeLength*.25)-routeLength*.125);
 if(s>60.&&s<routeLength-50.&&gate<4.)c+=vec3(.03,.92,1.)*(1.-smoothstep(.05,.22,gate)+.15*exp(-gate))*wet;
 float section=mod(s-tubeOffset,1280.);
 float roof=step(s-section,routeLength-175.)*smoothstep(5.,19.,section)*(1.-smoothstep(141.,155.,section));
 c*=1.-.56*roof;
 c+=roof*vec3(.082,.43,.62)*(.2+.8*pow(.5+.5*cos(section*.3927),3.))*wet;
 c+=roof*beam*(1.-smoothstep(6.,37.,ahead))*smoothstep(1.8,4.,ahead)*.34;

 c*=1.-.49*smoothstep(9.25,10.65,x);
 gl_FragColor=vec4(mix(c,haze,smoothstep(65.,420.,dist)),1.);
}`
export function world(scene) {
  seed = 982 + stage.id * 7303
  const { sky: weather, land } = stage
  const night = weather === 'night',
    rain = weather === 'rain',
    snow = land === 'snow',
    city = land === 'city' || land === 'nyc',
    street = city || land === 'town',
    mountain = land === 'mountain' || snow,
    desert = land === 'desert',
    woods = land === 'pine' || mountain
  const rgb = (hex) => new T.Color(hex).convertLinearToSRGB()
  const palette = {
    day: [0xbce6ff, 0x2268ac],
    sunset: [0xff995e, 0x383864],
    rain: [0xbdc6cf, 0x233649],
    night: [0x713268, 0x040824],
    gold: [0xffbc77, 0x3e779f],
  }[weather]
  scene.fog = new T.FogExp2(stage.fog, rain ? 0.0045 : 0.0031)
  const grain = texture(512, 512, (c, w, h) => {
    let data = c.createImageData(w, h)
    for (let i = 0; i < data.data.length; i += 4) {
      data.data[i] = rand() * 255
      data.data[i + 3] = 255
    }
    c.putImageData(data, 0, 0)
  })
  grain.colorSpace = T.NoColorSpace
  grain.wrapS = grain.wrapT = T.RepeatWrapping
  const uniforms = {
    asphalt: { value: asphalt },
    headlights: { value: new T.Vector3() },
    facing: { value: new T.Vector3() },
    time: { value: 0 },
    grain: { value: grain },
    haze: { value: rgb(stage.fog) },
    horizon: { value: rgb(palette[0]) },
    zenith: { value: rgb(palette[1]) },
    night: { value: +night },
    rain: { value: +rain },
    snow: { value: +snow },
    urban: { value: +street },
    country: { value: +(land === 'village' || desert) },
    surfaceMap: { value: snow ? frost : worn },
    routeLength: { value: finish },
    tubeOffset: { value: city ? 320 : woods ? 480 : desert ? 640 : 800 },
    noon: { value: +(weather === 'day') },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(1200, 48, 24),
    shader(skyCode, uniforms),
  )
  const sea = new T.Mesh(
    new T.PlaneGeometry(2600, 2600),
    shader(seaCode, uniforms),
  )
  sea.rotation.x = -PI / 2
  // Let opaque geometry populate the depth buffer before shading the horizon.
  sky.renderOrder = 2
  sea.renderOrder = 1
  scene.add(sky, sea)
  const roadMat = shader(roadCode, uniforms)
  const cube = new T.BoxGeometry(),
    structure = new T.MeshLambertMaterial()
  const luminous = new T.MeshBasicMaterial()
  const palm = texture(512, 512, (c) => {
    const trunk = c.createLinearGradient(230, 0, 275, 0)
    trunk.addColorStop(0, '#171727')
    trunk.addColorStop(0.63, '#47323a')
    trunk.addColorStop(1, '#957261')
    c.fillStyle = trunk
    c.beginPath()
    c.moveTo(263, 512)
    c.quadraticCurveTo(283, 340, 254, 177)
    c.lineTo(239, 177)
    c.quadraticCurveTo(262, 335, 233, 512)
    c.fill()
    for (let i = 0; i < 36; i++) {
      const y = 192 + i * 9
      c.fillStyle = '#150e173d'
      c.fillRect(244 + 9 * sin(i * 0.108), y, 14, 3)
    }
    for (let j = 0; j < 18; j++) {
      const extent = 105 + rand() * 139
      const height = 125 + rand() * 244
      const arc = 94 + rand() * 94
      c.save()
      c.translate(246, 178)
      c.scale(j % 2 ? 1 : -1, 1)
      c.rotate(-1.03 + rand() * 1.32)
      for (let i = 0; i < 54; i++) {
        const t = i / 54,
          x = extent * t,
          y = height * t * t - arc * t * 1.65
        const len = (26 + rand() * 48) * Math.pow(sin(t * PI), 0.75)
        c.fillStyle = ['#23342b', '#1c2c29', '#3e5131', '#2e4335', '#50613c'][
          Math.floor(rand() * 5)
        ]
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + 7, y - 2)
        c.quadraticCurveTo(x + 12, y + len * 0.29, x + len * 0.41, y + len)
        c.lineTo(x + 3, y + len * 0.28)
        c.fill()
      }
      c.restore()
    }
  })
  const palmMat = new T.MeshBasicMaterial({
    map: palm,
    alphaTest: 0.32,
    side: T.DoubleSide,
  })
  const windowMap = texture(256, 1024, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h)
    g.addColorStop(
      0,
      night ? '#372646' : rain ? '#708290' : city ? '#b1dbef' : '#ad7f95',
    )
    g.addColorStop(0.43, city && !night ? '#53778e' : '#544768')
    g.addColorStop(1, '#26263f')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < h; j += 18)
      for (let i = 0; i < w; i += 14) {
        c.fillStyle =
          rand() < (night ? 0.36 : 0.105)
            ? rand() > 0.55
              ? '#ffcf87'
              : '#99d6ff'
            : '#27294988'
        c.fillRect(i, j, 12, 12)
        c.fillStyle = '#12152775'
        c.fillRect(i, j + 11, 13, 4)
        c.fillStyle = '#171c2b'
        c.fillRect(i + 5, j, 1, 12)
        if (rand() > 0.6) c.fillRect(i, j, 13, 5)
        if (i % 42 === 0) c.fillRect(i, j, 2, 18)
      }
  })
  const towers = new T.MeshBasicMaterial({ map: windowMap })
  // Cutout branches on two intersecting planes preserve the tree silhouette at speed.
  const needles = woods
    ? texture(384, 768, (c) => {
        c.fillStyle = '#47392a'
        c.fillRect(185, 100, 14, 668)
        c.lineCap = 'round'
        for (let i = 0; i < 240; i++) {
          const r = i / 240,
            y = 635 - 618 * r,
            w = (1 - r) * 134 + 6
          const reach = (i % 2 ? 1 : -1) * w * (0.35 + rand() * 0.81)
          const lift = rand() * 34 - 22
          const shade = rand()
          c.strokeStyle =
            shade > 0.7 ? '#3d5b48' : shade > 0.3 ? '#1f4535' : '#153131'
          c.lineWidth = 8
          c.beginPath()
          c.moveTo(192, y)
          c.quadraticCurveTo(
            192 + reach * 0.5,
            y + 36,
            192 + reach,
            y + lift + 35,
          )
          c.stroke()
          for (let j = 0; j < 21; j++) {
            const a = j / 21,
              x = 192 + reach * a,
              v = y + 72 * a * (1 - a) + (lift + 35) * a * a
            c.strokeStyle =
              snow && j % 3 !== 0
                ? shade > 0.4
                  ? '#eefaff'
                  : '#a9bccf'
                : shade > 0.52
                  ? '#396347'
                  : '#243b30'
            c.lineWidth = 2 + rand() * 6
            c.beginPath()
            c.moveTo(x, v)
            c.lineTo(
              x + Math.sign(reach) * (rand() * 16 + 7),
              v - 10 + rand() * 28,
            )
            c.stroke()
          }
        }
      })
    : null
  const fir = new T.MeshBasicMaterial({
      map: needles,
      alphaTest: 0.39,
      side: T.DoubleSide,
    }),
    stone = new T.MeshLambertMaterial({
      map: mountain ? granite : cliffDiffuse,
      flatShading: true,
    })
  const foliage = new T.PlaneGeometry(),
    boulder = new T.DodecahedronGeometry(1, 1)
  // Snow settles on upward-facing rock and on exposed upper ridges.
  function snowCover(material) {
    if (!snow) return material
    material.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec2 vIce;\n' +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `
        #include <worldpos_vertex>
        vec4 point=vec4(transformed,1.);
        #ifdef USE_INSTANCING
         point=instanceMatrix*point;
        #endif
        vIce=vec2((modelMatrix*point).y,normal.y);
      `,
        )
      shader.fragmentShader =
        'varying vec2 vIce;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
        #include <map_fragment>
        float cover=smoothstep(20.,72.,vIce.x+27.*vIce.y+diffuseColor.r*13.);
        diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.5,.86,1.34),vec3(.72,.85,1.)*(.64+diffuseColor.r*.38),cover);
      `,
        )
    }
    return material
  }
  snowCover(stone)
  const populate = districts({
    texture,
    trackPos,
    structure,
    luminous,
    towers,
    bricks,
    rand,
  })
  const decks = jumpDecks(scene, stage, trackPos, texture)
  const rotors = new Set()
  const flagTex = texture(128, 512, (c, w, h) => {
    c.fillStyle = '#121225'
    c.fillRect(0, 0, w, h)
    c.fillStyle = night ? '#73f8ff' : '#d6fc34'
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.moveTo(0, i * 32)
      c.lineTo(w, i * 32 + 34)
      c.lineTo(w, i * 32 + 53)
      c.lineTo(0, i * 32 + 19)
      c.fill()
    }
    c.translate(86, 303)
    c.rotate(-Math.PI / 2)
    c.font = 'italic 900 75px sans-serif'
    c.textAlign = 'center'
    c.fillText('DOSNAP', 0, 0)
  })
  const flagMat = new T.MeshBasicMaterial({ map: flagTex, side: T.DoubleSide })
  const chunks = new Map()
  const shared = new Set()
  scene.userData.trackResources = shared
  const batches = new Map(),
    matrix = new T.Matrix4(),
    rot = new T.Quaternion(),
    tint = new T.Color()
  const up = new T.Vector3(0, 1, 0),
    forward = new T.Vector3(0, 0, 1),
    delta = new T.Vector3(),
    mid = new T.Vector3(),
    scale = new T.Vector3()
  function grow(buf) {
    const next = new Float32Array(buf.length * 2)
    next.set(buf)
    return next
  }
  function buildSection(start) {
    // Rebuild the same scenery on restarts, independent of render distance.
    seed = 982 + stage.id * 7303 + (start + 160) * 131

    const group = new T.Group()
    scene.add(group)
    chunks.set(start, group)
    // Reuse packed transform buffers across road sections. No Matrix4, Color
    // or Quaternion allocations per beam, window, post or balcony.
    for (const batch of batches.values()) batch.count = batch.small.count = 0
    const detailMeshes = (group.userData.details = [])
    function buffer() {
      return {
        count: 0,
        matrices: new Float32Array(16 * 32),
        colors: new Float32Array(3 * 32),
      }
    }
    function add(material, p, size, color, rotation, geo = cube) {
      let batch = batches.get(material)
      if (!batch) {
        batch = { geo, ...buffer(), small: buffer() }
        batches.set(material, batch)
      }
      // Put small ornaments last. Reducing the submitted instance count
      // removes distant posts and shop details without a second draw call.
      if (geo === cube && Math.max(size[0], size[1], size[2]) < 3)
        batch = batch.small
      const i = batch.count++
      if (i * 16 >= batch.matrices.length) {
        batch.matrices = grow(batch.matrices)
        batch.colors = grow(batch.colors)
      }
      const q =
        rotation instanceof T.Quaternion
          ? rotation
          : rot.setFromAxisAngle(up, rotation || 0)
      matrix
        .compose(p, q, scale.fromArray(size))
        .toArray(batch.matrices, 16 * i)
      tint.set(color).toArray(batch.colors, 3 * i)
    }
    function beam(a, b, w, color, mat = structure, h = w) {
      delta.subVectors(b, a)
      const length = delta.length() + 0.025
      add(
        mat,
        mid.lerpVectors(a, b, 0.5),
        [w, h, length],
        color,
        rot.setFromUnitVectors(forward, delta.normalize()),
      )
    }
    const coords = [],
      uv = [],
      index = []
    for (let s = start; s <= start + 160; s += 2) {
      let i = coords.length / 3
      for (let side of [-1, 1]) {
        coords.push(...trackPos(s, 10.95 * side).toArray())
        uv.push(10.95 * side, s)
        if (s === start + 160) continue
        const edge = (ds, y) => trackPos(s + ds, side * 10.8, y)
        if (s % 4 === 0)
          beam(
            edge(0, 0.31),
            edge(4, 0.31),
            0.42,
            street ? 0x888887 : snow ? 0xd8e8fa : 0x46415a,
            structure,
            0.66,
          )
        if (s % 4 === 0)
          beam(edge(0, 0.72), edge(4, 0.72), 0.22, 0x171729, structure, 0.119)
        if (s % 6 === 0)
          beam(edge(0, 0.62), edge(2, 0.62), 0.447, 0xffb675, luminous, 0.063)
        if (s % 8 === 0) {
          add(
            luminous,
            trackPos(s, side * 9.72, 0.028),
            [0.117, 0.035, 0.255],
            0xffdd8d,
            heading(s),
          )
          add(
            structure,
            edge(0, 0.54),
            [0.256, 0.7, 0.16],
            0x292631,
            heading(s),
          )
        }
        if (s % (land === 'village' ? 96 : 32) === 0) {
          beam(edge(0, 0), edge(0, 8), 0.14, 0x24243a)
          beam(edge(0, 8), trackPos(s, side * 8, 8.58), 0.135, 0x24243a)
          beam(
            trackPos(s, side * 9.6, 8.2),
            trackPos(s, side * 8, 8.54),
            0.14,
            0xfff3d7,
            luminous,
          )
        }
        if (
          s % 12 === 0 &&
          Math.abs(bend(s)) > 0.0013 &&
          Math.sign(bend(s)) === side
        ) {
          for (let sign of [-1, 1])
            beam(
              trackPos(s, side * 9.96, 1.56),
              trackPos(s, side * 10.62, 1.56 + sign * 0.59),
              0.2,
              0xdfff24,
              luminous,
            )
        }
      }
      if (s < start + 160) index.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
    }
    let geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(index)
    group.add(new T.Mesh(geo, roadMat))
    // Open-sided galleries with repeating trusses and illuminated ribs.
    if (start < finish - 175 && start % 1280 === uniforms.tubeOffset.value) {
      for (let j = 8; j <= 152; j += 8) {
        const s = start + j
        add(
          structure,
          trackPos(s, 0, 10.25),
          [26, 0.88, 9.9],
          0x272537,
          heading(s),
        )
        for (const side of [-1, 1]) {
          beam(
            trackPos(s, side * 11.35, -0.8),
            trackPos(s, side * 11.35, 8),
            0.61,
            0x333145,
          )
          beam(
            trackPos(s, side * 11.35, 8),
            trackPos(s, side * 7, 10),
            0.59,
            0x353143,
          )
          beam(
            trackPos(s, side * 10.96, 0.77),
            trackPos(s, side * 10.96, 7.8),
            0.11,
            night ? 0xff378c : 0x81e8ff,
            luminous,
          )
        }
        if (j % 16 === 0)
          beam(
            trackPos(s, -10, 9.18),
            trackPos(s, 10, 9.18),
            0.26,
            0x80ecff,
            luminous,
          )
      }
    }
    if (start >= 0 && start < finish) {
      for (const side of [-1, 1])
        for (let j = 4; j < 52; j += street || land === 'village' ? 26 : 12) {
          const s = start + j
          if (start !== 0 && start % 480 !== 0 && finish - s > 90) continue
          const post = trackPos(s, side * 11.24, 0)
          beam(post, trackPos(s, side * 11.24, 5.2), 0.065, 0x1e2432)
          add(
            flagMat,
            trackPos(s, side * 11.76, 3.14),
            [1.06, 4.16, 1],
            0xffffff,
            heading(s) - side * 0.42,
            foliage,
          )
        }
    }
    // Wind power stations above the coastal cliffs and desert plains.
    if (!street && !woods && start >= 0 && start % 480 === 320) {
      const s = start + 86,
        x = 61
      const hub = trackPos(s, x, 43)
      beam(trackPos(s, x, -28), hub, 1.37, 0xe4dfdb)
      const rotor = new T.Group()
      rotor.position.copy(hub)
      rotor.rotation.order = 'YXZ'
      rotor.rotation.y = heading(s) - 0.36
      group.add(rotor)
      rotors.add(rotor)
      for (let i = 0; i < 3; i++) {
        const blade = new T.Mesh(cube, structure)
        blade.scale.set(0.83, 22, 0.34)
        blade.rotation.z = (i * 2 * PI) / 3
        blade.position.set(
          -sin(blade.rotation.z) * 11,
          cos(blade.rotation.z) * 11,
          1.1,
        )
        rotor.add(blade)
      }
    }
    const bridge =
      land === 'palm'
        ? [0, 160, 1600, 1760, 3360, 3520].includes(start)
        : land === 'city' && start % 1120 === 640
    if (bridge) {
      const s = start + 78
      for (let side of [-1, 1]) {
        const top = trackPos(s, side * 8.5, 40)
        beam(trackPos(s, side * 13, -23), top, 1.64, 0x954151, structure, 2.15)
        beam(
          trackPos(s, side * 11.99, 0),
          trackPos(s, side * 7.59, 40),
          0.113,
          0xffc382,
          luminous,
        )
        for (let j = 1; j <= 9; j++)
          for (let dir of [-1, 1]) {
            beam(
              trackPos(s, side * (8.5 + j * 0.1), 40 - j * 1.6),
              trackPos(s + dir * (j * 7 + 5), side * 11.3, 0.5),
              0.108,
              0xe7cad1,
            )
          }
      }
      for (let h of [29, 36])
        beam(
          trackPos(s, -9, h),
          trackPos(s, 9, h),
          1.4,
          0xb44649,
          structure,
          1.85,
        )
    } else if (woods || desert) {
      for (const side of [-1, 1]) {
        for (let k = 0; k < 16; k++) {
          const s = start + k * 10
          const color = snow ? 0xe2edff : desert ? 0xac5b36 : 0x3b5631
          add(
            structure,
            trackPos(s, side * 42, -14.5),
            [61, 28, 17],
            color,
            heading(s),
          )
          const size = 5 + rand() * 11
          add(
            stone,
            trackPos(s, side * (22 + rand() * 23), -1),
            [size * 0.68, size * (desert ? 1.62 : 0.85), size],
            desert ? 0xff9063 : snow ? 0xe8f8ff : 0xa49b94,
            rand() * 3,
            boulder,
          )
          if (snow) {
            add(
              structure,
              trackPos(s, side * 13, 0.1),
              [4, 1.05, 12],
              0xe7f4ff,
              heading(s),
            )
          }
          if (mountain && k % 2 === 0) {
            const ridge = trackPos(s, side * (46 + rand() * 24), 10)
            const h = 30 + rand() * 40
            add(
              stone,
              ridge,
              [22, h, 22],
              snow ? 0xcddcf4 : 0xbba7a0,
              rand() * 3,
              boulder,
            )
            if (snow)
              add(
                stone,
                ridge.clone().add(new T.Vector3(0, h * 0.75, 0)),
                [16, h * 0.38, 16],
                0xffffff,
                rand() * 2,
                boulder,
              )
          }
          if (desert && k % 4 === 0) {
            const h = 22 + rand() * 39
            const p = trackPos(s, side * (65 + rand() * 55), h / 2 - 15)
            for (let j = 0; j < 5; j++)
              add(
                structure,
                p.clone().add(new T.Vector3(0, (j - 2) * h * 0.2, 0)),
                [47 - j * 4, h * 0.215, 42 - j * 3],
                j % 2 ? 0xae5230 : 0xcf7646,
                0.3,
              )
          }
          if (woods)
            for (let j = 0; j < 3; j++) {
              const h = 5 + rand() * 16
              const base = trackPos(
                s + rand() * 10,
                side * (14 + rand() * 37),
                -1,
              )
              const angle = rand() * 3
              for (let n = 0; n < 2; n++)
                add(
                  fir,
                  base.clone().add(new T.Vector3(0, h * 0.48, 0)),
                  [h * 0.52, h, 1],
                  j === 1 ? 0xccccee : 0xffffff,
                  angle + PI * 0.5 * n,
                  foliage,
                )
            }
        }
      }
    } else if (populate) {
      populate(start, add, beam)
    } else {
      for (let i = 0; i < 16; i++) {
        const s = start + rand() * 160,
          side = rand() > 0.6 ? 1 : -1,
          H = 10 + rand() * 13
        const base = trackPos(s, side * (15 + rand() * 8), -1)
        // Anchor each palm in a raised embankment that reaches below sea level.
        add(
          structure,
          base.clone().add(new T.Vector3(0, -13, 0)),
          [7, 26, 12],
          0x44384e,
          heading(s),
        )
        add(
          structure,
          base.clone().add(new T.Vector3(0, 0.12, 0)),
          [7.1, 0.34, 12.1],
          0x514453,
          heading(s),
        )
        add(
          palmMat,
          base.clone().add(new T.Vector3(0, H / 2 - 0.55, 0)),
          [H, H, 1],
          0xffffff,
          heading(s) + rand() - 0.5,
          foliage,
        )
      }
    }
    if (city || land === 'palm')
      for (let i = 0; i < 20; i++) {
        const s = start + rand() * 160,
          side = start < 0 || (start > 2800 && start < 3300) ? 1 : -1
        const H = 24 + rand() ** 3 * 103,
          w = 9 + rand() * 22
        const p = trackPos(
          s,
          side * ((bridge ? 109 : 46) + rand() * 126),
          H / 2 - 17,
        )
        add(towers, p, [w, H, w], 0xffffff, rand() * 0.8)
        if (H > 81)
          beam(
            p.clone().add(new T.Vector3(0, H / 2, 0)),
            p.clone().add(new T.Vector3(0, H / 2 + 10, 0)),
            0.36,
            0x201d36,
          )
      }
    // Outlying islands have continuous profiles across chunk boundaries.
    if (!city)
      for (let side of [-1, 1])
        for (let layer of [0, 1]) {
          const verts = [],
            edgeUV = [],
            faces = []
          for (let i = 0; i <= 40; i++) {
            const s = start + i * 4,
              u = s * 0.013 + side * 12 + layer * 45
            const h =
              (mountain ? 112 : woods ? 74 : 24) +
              (mountain ? 52 * sin(u * 0.72) + 14 * sin(u * 3.9) : 0) +
              layer * 31 +
              14 * sin(u) +
              9 * sin(3 * u) +
              6 * sin(6 * u) +
              3 * sin(11 * u) +
              1.8 * sin(36 * u)
            const x = side * (211 + layer * 124 + 51 * sin(u * 0.43))
            verts.push(x, h, -s, x - side * (24 + 11 * sin(u * 5)), -5, -s)
            edgeUV.push(s / 87, 0.04, s / 87, 1.12)
            let k = i * 2
            if (i < 40) faces.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
          }
          const cliff = new T.BufferGeometry()
          cliff.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
          cliff.setAttribute('uv', new T.Float32BufferAttribute(edgeUV, 2))
          cliff.setIndex(faces)
          cliff.computeVertexNormals()
          group.add(
            new T.Mesh(
              cliff,
              snowCover(
                new T.MeshLambertMaterial({
                  map: mountain ? granite : cliffDiffuse,
                  color: snow
                    ? 0xffffff
                    : woods
                      ? 0x8a9d84
                      : desert
                        ? 0xdc8468
                        : layer
                          ? 0xab7f93
                          : 0x815781,
                  side: T.DoubleSide,
                  flatShading: true,
                }),
              ),
            ),
          )
        }
    for (const [mat, { geo, matrices, colors, count, small }] of batches) {
      const total = count + small.count
      if (!total) continue
      shared.add(geo)
      shared.add(mat)
      if (mat.map && !staticMaps.has(mat.map)) shared.add(mat.map)
      const m = new T.InstancedMesh(geo, mat, total)
      m.instanceMatrix.array.set(matrices.subarray(0, count * 16))
      const rgb = new Float32Array(total * 3)
      rgb.set(colors.subarray(0, count * 3))
      if (small.count) {
        m.instanceMatrix.array.set(
          small.matrices.subarray(0, small.count * 16),
          count * 16,
        )
        rgb.set(small.colors.subarray(0, small.count * 3), count * 3)
        m.computeBoundingSphere()
        detailMeshes.push({ m, count, total })
      }
      m.instanceColor = new T.InstancedBufferAttribute(rgb, 3)
      group.add(m)
    }
    group.updateMatrixWorld(true)
    group.traverse((node) => {
      if (!rotors.has(node)) node.matrixAutoUpdate = false
    })
  }
  function stream(s, distance) {
    const first = Math.max(-160, Math.floor((s - 80) / 160) * 160)
    const last = Math.min(
      Math.floor((finish + 200) / 160) * 160,
      Math.floor((s + distance + 90) / 160) * 160,
    )
    for (const [start, group] of chunks) {
      if (start >= first && start <= last) continue
      group.traverse((o) => {
        rotors.delete(o)
        if (o.isInstancedMesh) o.dispose()
        if (o.isMesh && !o.isInstancedMesh && o.geometry !== cube) {
          o.geometry.dispose()
          if (o.material !== roadMat) o.material.dispose()
        }
      })
      group.removeFromParent()
      chunks.delete(start)
    }
    for (let start = first; start <= last; start += 160) {
      if (!chunks.has(start)) buildSection(start)
      const section = chunks.get(start)
      section.visible = start < s + distance
      const close = start - s < distance * 0.36
      if (section.userData.close !== close) {
        section.userData.close = close
        for (const { m, count, total } of section.userData.details)
          m.count = close ? total : count
      }
    }
  }
  // Waterfront district across the starting bay
  const district = new T.InstancedMesh(cube, towers, 26)
  const tower = new T.Object3D()
  for (let i = 0; i < 26; i++) {
    const w = 7 + rand() * 12,
      h = 17 + rand() ** 3 * 48
    tower.scale.set(w, h, w)
    tower.position.set(173 + rand() * 44, h / 2, 42 - i * 5)
    tower.rotation.y = rand() * 0.65
    tower.updateMatrix()
    district.setMatrixAt(i, tower.matrix)
  }
  if (city || land === 'palm') scene.add(district)
  const banner = texture(1024, 128, (c) => {
    c.fillStyle = '#111020'
    c.fillRect(0, 0, 1024, 128)
    c.fillStyle = '#d4ff31'
    c.font = 'italic 900 90px sans-serif'
    c.textAlign = 'center'
    c.fillText('FINISH', 512, 97)
    for (let i = 0; i < 32; i++)
      if (i < 10 || i > 21)
        for (let j = 0; j < 4; j++)
          if ((i + j) % 2) c.fillRect(32 * i, j * 32, 32, 32)
  })
  const end = new T.Group()
  end.position.copy(trackPos(finish))
  end.rotation.y = heading(finish)
  scene.add(end)
  plane(banner, 22, 2.75, end, 0, 6, 0)
  for (let side of [-1, 1]) {
    const pole = new T.Mesh(cube, structure)
    pole.scale.set(0.42, 7, 0.48)
    pole.position.set(side * 10.6, 3.5, 0)
    end.add(pole)
  }
  const gates = []
  for (let j = 1; j < 4; j++) {
    const gate = new T.Group(),
      s = (finish * j) / 4
    gate.position.copy(trackPos(s))
    gate.rotation.y = heading(s)
    gates.push({ gate, s })
    const panel = texture(1024, 96, (c, w, h) => {
      c.fillStyle = '#101225'
      c.fillRect(0, 0, w, h)
      c.fillStyle = '#86faff'
      c.fillRect(0, h - 6, w, 6)
      c.font = 'italic 900 60px sans-serif'
      c.textAlign = 'center'
      c.fillText('GATE   0' + j + '     /     ' + j * 25 + '%', w / 2, 71)
      for (let x of [40, 266, 760, 986]) {
        c.fillStyle = '#d6ff37'
        c.beginPath()
        c.moveTo(x - 32, 26)
        c.lineTo(x + 32, 26)
        c.lineTo(x, 65)
        c.fill()
      }
    })
    const sign = plane(panel, 21.6, 1.91, gate, 0, 6.52, 0)
    sign.material.transparent = false
    sign.material.depthWrite = true
    for (const side of [-1, 1]) {
      const mast = new T.Mesh(cube, structure)
      mast.position.set(side * 10.66, 3.2, 0)
      mast.scale.set(0.36, 6.41, 0.47)
      gate.add(mast)
    }
    scene.add(gate)
  }
  // Local weather volume travels with the race camera.
  let drops, initial
  if (rain || snow) {
    const vertices = []
    for (let i = 0; i < 720; i++) {
      const x = (rand() - 0.5) * 34,
        y = rand() * 19,
        z = -rand() * 33
      vertices.push(x, y, z)
      if (rain) vertices.push(x + 0.065, y - 0.72, z + 0.18)
    }
    initial = vertices
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    drops = snow
      ? new T.Points(
          geometry,
          new T.PointsMaterial({
            size: 0.057,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
          }),
        )
      : new T.LineSegments(
          geometry,
          new T.LineBasicMaterial({
            transparent: true,
            opacity: 0.24,
            depthWrite: false,
            color: 0xddeeff,
          }),
        )
    scene.add(drops)
  }
  return (cam, s, time, distance, car) => {
    uniforms.headlights.value.copy(trackPos(s, car.x))
    const yaw = heading(s) - car.yaw
    uniforms.facing.value.set(-sin(yaw), 0, -cos(yaw))
    if (drops) {
      drops.position.copy(cam.position)
      drops.position.y -= 9
      drops.rotation.y = heading(s)
      const attr = drops.geometry.attributes.position,
        a = attr.array
      for (let i = 1; i < a.length; i += 3) {
        a[i] =
          rain && i % 6 === 4
            ? a[i - 3] - 0.72
            : (initial[i] - ((time * (snow ? 2.3 : 31)) % 19) + 19) % 19
      }
      attr.needsUpdate = true
    }
    district.visible = s < 240
    stream(s, distance)
    decks(s)
    for (const rotor of rotors)
      if (rotor.parent.visible) rotor.rotation.z = time * 0.67
    for (const g of gates) g.gate.visible = g.s > s - 15 && g.s < s + distance
    end.visible = s > finish - distance
    sky.position.copy(cam.position)
    sea.position.z = -s
    uniforms.time.value = time
  }
}

export function disposeTrack(group) {
  const resources = group.userData.trackResources || new Set()
  group.traverse((obj) => {
    if (obj.isInstancedMesh) resources.add(obj)
    if (obj.geometry) resources.add(obj.geometry)
    if (obj.material) {
      resources.add(obj.material)
      if (obj.material.map && !staticMaps.has(obj.material.map))
        resources.add(obj.material.map)
      if (obj.material.uniforms?.grain)
        resources.add(obj.material.uniforms.grain.value)
    }
  })
  for (const r of resources) r.dispose()
  group.removeFromParent()
}
