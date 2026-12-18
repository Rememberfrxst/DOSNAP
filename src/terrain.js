import relief from '../art/ridges.webp'
import * as T from 'three'

// Positions are continuous across 160 m cells. The two sides follow different
// ridgelines so the driver can see out across the valley between rock cuts.
function noise(x) {
  const i = Math.floor(x),
    f = x - i
  const hash = (n) => {
    const a = Math.sin(n * 78.233) * 43758.5453
    return a - Math.floor(a)
  }
  return T.MathUtils.lerp(hash(i), hash(i + 1), f * f * (3 - 2 * f))
}
function ridge(u) {
  return (
    0.48 * noise(u) +
    0.27 * noise(u * 2.8) +
    0.14 * noise(u * 7) +
    0.08 * noise(u * 22) +
    0.03 * noise(u * 54)
  )
}
function surface(rows, columns, point) {
  const xyz = [],
    uv = [],
    indices = []
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j < columns; j++) {
      const [x, y, z, u, v] = point(i, j)
      xyz.push(x, y, z)
      uv.push(u, v)
      if (i === rows || j === columns - 1) continue
      const k = i * columns + j
      indices.push(k, k + columns, k + 1, k + 1, k + columns, k + columns + 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
export function terrain(scene, stage, light, rock, trackPos, haze) {
  const { land, sky } = stage
  const snow = land === 'snow',
    pine = land === 'pine'
  const alpine = snow || land === 'mountain' || pine
  const desert = land === 'desert'
  const sunset = sky === 'gold' || sky === 'sunset'
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      rock: { value: rock },
      sun: { value: light.direction },
      haze: { value: haze },
      key: {
        value: new T.Color(sunset ? 0xffa672 : 0xfff4df).convertLinearToSRGB(),
      },
      base: {
        value: new T.Color(
          desert ? 0xbd7044 : alpine ? 0x746f69 : 0x595564,
        ).convertLinearToSRGB(),
      },
      snowLine: {
        value: snow ? 8 : land === 'mountain' ? 74 : pine ? 113 : 10000,
      },
      forest: { value: +alpine },
    },
    vertexShader: `
      varying vec3 p, smoothNormal;
      varying vec2 v;
      varying float height;
      void main(){
        p=(modelMatrix*vec4(position,1.)).xyz;
        v=uv; height=position.y; smoothNormal=normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform vec3 sun,haze,key,base;
      uniform sampler2D rock;
      uniform float snowLine,forest;
      varying vec3 p, smoothNormal;
      varying vec2 v;
      varying float height;
      void main(){
        vec3 face=normalize(cross(dFdx(p),dFdy(p)));
        vec3 n=normalize(face*.26+smoothNormal*(gl_FrontFacing?.74:-.74));
        float dist=distance(p,cameraPosition);
        float steep=abs(n.y);
        float seams=texture2D(rock,v*.31).r;
        float grit=texture2D(rock,v*1.37).r;
        float strata=clamp(.31+seams*1.05+.98*(grit-.38),.28,1.46);
        vec3 pigment=mix(base,vec3(.20,.31,.15),forest*smoothstep(.47,.89,steep)*(1.-smoothstep(25.,57.,height)));
        float cover=smoothstep(-8.,12.,height-snowLine+38.*(steep-.62)+34.*(seams-.52)+18.*(grit-.5));
        cover*=smoothstep(.08,.63,steep+seams*.55+grit*.39-.26);
        vec3 stone=mix(pigment*strata,vec3(.91,.94,.98)*(.89+.12*strata),cover);
        float light=max(0.,dot(n,sun));
        vec3 c=stone*(vec3(.44,.53,.68)+key*(.07+.81*light));
        c+=vec3(.03,.04,.06)*smoothstep(.35,.93,steep);
        float depth=.79*smoothstep(68.,635.,dist);
        gl_FragColor=vec4(mix(c,haze,depth),1.);
      }`,
  })
  // Distant relief is lit from the same direction as the drivable mesh.
  // A compact normal/depth strip replaces thousands of far ridge triangles.
  const reliefMap = new T.TextureLoader().load(relief)
  reliefMap.wrapS = T.RepeatWrapping
  const extent = alpine
    ? pine
      ? 0.68
      : snow
        ? 0.96
        : 0.77
    : desert
      ? 0.48
      : land === 'village'
        ? 0.32
        : 0.245
  const peaks = surface(128, 2, (i, j) => {
    const a = (i * Math.PI * 2) / 128
    return [
      Math.sin(a) * 740,
      (0.355 * j - 0.045) * 740 * extent,
      -Math.cos(a) * 740,
      i / 128 + stage.zone * 0.124,
      j,
    ]
  })
  const farMaterial = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: {
      ...material.uniforms,
      relief: { value: reliefMap },
      frost: { value: snow ? 1 : land === 'mountain' ? 0.61 : pine ? 0.27 : 0 },
    },
    vertexShader: `
      varying vec2 tex,dir;
      void main(){
        tex=uv;
        dir=position.xz/740.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D relief;
      uniform vec3 sun,haze,key,base;
      uniform float frost;
      varying vec2 tex,dir;
      void main(){
        vec4 m=texture2D(relief,tex);
        if(m.a<.48)discard;
        float dx=m.r*2.-1.;
        float back=sqrt(max(0.,1.-dx*dx-m.g*m.g));
        vec2 lateral=vec2(-dir.y,dir.x)*dx-dir*back;
        vec3 n=normalize(vec3(lateral.x,m.g,lateral.y));
        float facing=max(0.,dot(n,sun));
        float snow=smoothstep(.89,1.15,tex.y*.58+frost*.69+n.y*.43)*min(frost*3.,1.);
        vec3 crag=mix(base*.70,vec3(.89,.93,1.),snow);
        vec3 c=crag*(vec3(.42,.55,.71)+key*facing*.87);
        float mist=.21+.40*m.b+.22*(1.-smoothstep(.12,.69,tex.y));
        gl_FragColor=vec4(mix(c,haze,mist),1.);
      }`,
  })
  const range = new T.Mesh(peaks, farMaterial)
  range.renderOrder = 1
  scene.add(range)
  scene.userData.trackResources.add(reliefMap)
  const move = (camera) => range.position.copy(camera.position)
  function slopes(start, group) {
    if (!alpine) return
    const distances = [10.5, 14, 21, 29, 40, 61, 90, 136]
    const geometry = surface(32, distances.length * 2, (i, j) => {
      const side = j < distances.length ? -1 : 1
      const col = side < 0 ? distances.length - 1 - j : j - distances.length
      const s = start + i * 5
      const u = s / 126 + side * 41 + stage.id * 5
      const rise = ridge(u)
      const face = (side < 0 ? 0.14 : 0.43) + 0.24 * Math.sin(s * 0.009 + side)
      const rough = noise(u * 39 + col * 0.98) - 0.5
      const x = distances[col] + (col > 2 ? rough * 6 : 0)
      const steep = (pine ? 0.51 : 0.74) * (0.19 + face) * (0.15 + rise * 1.14)
      const y =
        col === 0
          ? -1.1
          : col === 1
            ? -0.61
            : (Math.min(x, 85) - 16) * steep * (0.84 + rough * 0.42) +
              Math.sin(u * 24 + col) * 1.25 -
              (col === 7 ? 14 : 0)
      const p = trackPos(s, side * Math.min(x, 19), y)
      p.x += side * Math.max(0, x - 19)
      return [p.x, p.y, p.z, s / 12, (x * 0.28 + y * 0.77) / 9]
    })
    group.add(new T.Mesh(geometry, material))
  }
  return { move, slopes, material }
}
