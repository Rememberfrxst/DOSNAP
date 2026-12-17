import * as T from 'three'
import { center, height, heading, finish, bend } from './race.js'
const { sin, cos, PI } = Math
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
  return new T.Vector3(
    center(s) + x * cos(heading(s)),
    height(s) + y,
    -s - x * sin(heading(s)),
  )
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
float noise(vec2 p){return texture2D(grain,p/512.).r;}
vec3 sun=normalize(vec3(.84,.209,-1.));
vec3 haze=vec3(1.,.669,.57);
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
 vec3 c=mix(vec3(1.,.55,.4),vec3(1.,.69,.46),smoothstep(0.,.13,h));
 c=mix(c,vec3(.63,.48,.68),smoothstep(.09,.35,h));
 c=mix(c,vec3(.11,.23,.48),smoothstep(.26,.76,h));
 vec2 uv=d.xz/(h+.04)*vec2(5.,16.);
 float n=noise(uv)*.5+noise(uv*2.6)*.29+noise(uv*6.)*.15;
 c=mix(c,vec3(1.,.765,.715),smoothstep(.47,.66,n)*smoothstep(.09,.29,h)*.46);
 c+=vec3(1.,.61,.25)*.13/(r+.12);
 c=mix(c,vec3(1.,1.,.885),1.-smoothstep(.068,.070,r));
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
 gl_FragColor=vec4(mix(c,haze,smoothstep(130.,800.,distance(pos,cameraPosition))),1.);
}`
const roadCode = `
void main(){
 vec3 d=normalize(pos-cameraPosition);
 float dist=distance(pos,cameraPosition);
 float x=abs(vUv.x),s=vUv.y;
 float n=noise(vUv*64.)*.6+noise(vUv*24.)*.4;
 float grit=texture2D(grain,vUv*.19,-1.25).r;
 float wet=noise(vUv*vec2(4.,.55))*.7+noise(vUv*vec2(11.,1.9))*.3;
 float line=1.-smoothstep(.052,.095,abs(mod(x+2.6,5.2)-2.6));
 vec3 c=mix(vec3(.084,.085,.14),vec3(.30,.28,.38),wet);
 c+=.22*(n-.5)+.12*(grit-.5);
 c-=.058*smoothstep(.68,.97,cos(x*2.42));
 float light=pow(max(0.,dot(d.xz,sun.xz)),23.);
 c+=vec3(1.,.47,.22)*(light*.54+.065)*smoothstep(.23,.74,wet+n*.16);
 c+=vec3(.26,.22,.23)*pow(1.-abs(d.y),10.);
 float markings=max(line*step(mod(s,11.),4.)*step(x,9.),1.-smoothstep(.075,.11,abs(x-9.92)));
 c=mix(c,vec3(1.,.93,.82),markings*(.62+n*.37)*(1.-smoothstep(60.,160.,dist)));
 if(x>10.15)c=mix(vec3(.16,.14,.22),vec3(1.,.35,.12),step(mod(s,6.),3.))*(.74+.4*n);
 gl_FragColor=vec4(mix(c,haze,smoothstep(65.,420.,dist)),1.);
}`
export function world(scene) {
  scene.fog = new T.FogExp2(0xffb39b, 0.0031)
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
  const uniforms = { time: { value: 0 }, grain: { value: grain } }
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
    c.fillStyle = '#1b1a32'
    for (let j = 0; j < 13; j++) {
      c.save()
      c.translate(252, 203)
      c.rotate((j - 6) * 0.39)
      let size = 124 + rand() * 110
      for (let i = 0; i < 75; i++) {
        let t = i / 75,
          x = t * size,
          y = -90 * t + 174 * t * t,
          len = sin(t * PI) * 43
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + 4, y)
        c.lineTo(x + 11, y + len)
        c.fill()
      }
      c.restore()
    }
    c.beginPath()
    c.moveTo(260, 510)
    c.quadraticCurveTo(290, 377, 257, 192)
    c.lineTo(246, 192)
    c.quadraticCurveTo(268, 377, 233, 510)
    c.fill()
  })
  const palmMat = new T.MeshBasicMaterial({
    map: palm,
    alphaTest: 0.32,
    side: T.DoubleSide,
  })
  const windowMap = texture(128, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h)
    g.addColorStop(0, '#ad7f95')
    g.addColorStop(0.43, '#544768')
    g.addColorStop(1, '#26263f')
    c.fillStyle = g
    c.fillRect(0, 0, w, h)
    for (let j = 0; j < h; j += 9)
      for (let i = 0; i < w; i += 9) {
        c.fillStyle = rand() < 0.14 ? '#ffce92' : '#27294988'
        c.fillRect(i, j, 7, 5)
      }
  })
  const towers = new T.MeshBasicMaterial({ map: windowMap })
  const chunks = []
  for (let start = -160; start < finish + 200; start += 160) {
    const group = new T.Group()
    scene.add(group)
    chunks.push({ start, group })
    const batches = new Map()
    function add(material, p, size, color, rotation, geo = cube) {
      if (!batches.has(material)) batches.set(material, { geo, items: [] })
      const q =
        rotation instanceof T.Quaternion
          ? rotation
          : new T.Quaternion().setFromAxisAngle(
              new T.Vector3(0, 1, 0),
              rotation || 0,
            )
      batches
        .get(material)
        .items.push([
          new T.Matrix4().compose(p, q, new T.Vector3(...size)),
          new T.Color(color),
        ])
    }
    function beam(a, b, w, color, mat = structure, h = w) {
      const delta = b.clone().sub(a)
      add(
        mat,
        a.clone().lerp(b, 0.5),
        [w, h, delta.length() + 0.025],
        color,
        new T.Quaternion().setFromUnitVectors(
          new T.Vector3(0, 0, 1),
          delta.normalize(),
        ),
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
        beam(edge(0, 0.31), edge(2, 0.31), 0.42, 0x46415a, structure, 0.66)
        beam(edge(0, 0.72), edge(2, 0.72), 0.22, 0x171729, structure, 0.119)
        if (s % 6 === 0)
          beam(edge(0, 0.62), edge(2, 0.62), 0.447, 0xffb675, luminous, 0.063)
        if (s % 32 === 0) {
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
          Math.abs(bend(s)) > 0.004 &&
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
    const bridge = [0, 160, 1600, 1760, 3360, 3520].includes(start)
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
          new T.PlaneGeometry(),
        )
      }
    }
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
    for (let side of [-1, 1])
      for (let layer of [0, 1]) {
        const verts = [],
          faces = []
        for (let i = 0; i <= 40; i++) {
          const s = start + i * 4,
            u = s * 0.013 + side * 12 + layer * 45
          const h =
            24 +
            layer * 31 +
            14 * sin(u) +
            9 * sin(3 * u) +
            6 * sin(6 * u) +
            3 * sin(11 * u) +
            1.8 * sin(36 * u)
          const x = side * (211 + layer * 124 + 51 * sin(u * 0.43))
          verts.push(x, h, -s, x - side * (24 + 11 * sin(u * 5)), -5, -s)
          let k = i * 2
          if (i < 40) faces.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
        }
        const cliff = new T.BufferGeometry()
        cliff.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
        cliff.setIndex(faces)
        cliff.computeVertexNormals()
        group.add(
          new T.Mesh(
            cliff,
            new T.MeshLambertMaterial({
              color: layer ? 0x986e84 : 0x503e69,
              side: T.DoubleSide,
              flatShading: true,
            }),
          ),
        )
      }
    for (let [mat, { geo, items }] of batches) {
      let m = new T.InstancedMesh(geo, mat, items.length)
      items.forEach(([matrix, color], i) => {
        m.setMatrixAt(i, matrix)
        m.setColorAt(i, color)
      })
      group.add(m)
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
  chunks[1].group.add(district)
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
  return (cam, s, time, distance) => {
    sky.position.copy(cam.position)
    sea.position.z = -s
    uniforms.time.value = time
    for (let c of chunks)
      c.group.visible = c.start > s - 420 && c.start < s + distance
  }
}
