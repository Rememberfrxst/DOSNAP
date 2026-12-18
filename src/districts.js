import homes from '../art/homes.webp'
import shops from '../art/highstreet.webp'
import offices from '../art/avenue.webp'
import evening from '../art/afterdark.webp'
import roofTiles from '../art/clay_roof_tiles_02.webp'
import lawn from '../art/leafy_grass.webp'
import concrete from '../art/concrete_pavement.webp'
import canopy from '../art/sycamore.webp'
import * as T from 'three'
import { heading, stage } from './race.js'

// One material per repeated shape, batched by the track builder in 160 m cells.
export function districts({
  texture,
  trackPos,
  structure,
  luminous,
  towers,
  bricks,
  light,
  cast,
  rand,
}) {
  const { land, sky, kind } = stage
  const village = land === 'village',
    town = land === 'town',
    ny = land === 'nyc',
    dark = sky === 'night'
  const leafy = town || village,
    metro = ny || land === 'city'
  if (!leafy && !metro) return null
  // Decode only this route's atlas. disposeTrack releases its GPU resources.
  const loader = new T.TextureLoader()
  function surface(image, x = 1, y = 1) {
    const map = loader.load(image)
    map.colorSpace = T.SRGBColorSpace
    if (x !== 1 || y !== 1) {
      map.wrapS = map.wrapT = T.RepeatWrapping
      map.repeat.set(x, y)
    }
    map.anisotropy = 4
    return map
  }
  const leaf = new T.MeshBasicMaterial({
    map: surface(canopy),
    alphaTest: 0.4,
    side: T.DoubleSide,
  })
  const ground = new T.MeshLambertMaterial({
    map: village ? surface(lawn, 6, 2) : surface(concrete, 7, 2),
  })
  const tiles = leafy
    ? new T.MeshLambertMaterial({ map: surface(roofTiles, 2, 4) })
    : null
  const fronts = new T.MeshBasicMaterial({
    map: surface(village ? homes : town ? shops : dark ? evening : offices),
  })
  // Instance R/G select a quadrant of the atlas. B sets individual exposure.
  // Bake shadows and glazing details once instead of drawing every window.
  fronts.onBeforeCompile = (shader) => {
    shader.uniforms.keyDirection = { value: light.direction }
    shader.uniforms.direct = { value: dark ? 0 : sky === 'rain' ? 0.15 : 1 }
    shader.vertexShader =
      'uniform vec3 keyDirection; uniform float direct; varying vec2 pane;\n' +
      shader.vertexShader
        .replace(
          '#include <uv_vertex>',
          `
      #include <uv_vertex>
      vMapUv=(.006+vMapUv*.988+instanceColor.rg)*.5;
    `,
        )
        .replace(
          '#include <color_vertex>',
          `
      vec3 axis=normalize(mat3(instanceMatrix)*normal);
      float sunlit=max(0.,dot(axis,keyDirection));
      vec3 ray=normalize(cameraPosition-(instanceMatrix*vec4(position,1.)).xyz);
      float grazing=1.-abs(dot(ray,axis));
      pane=vec2(uv.y,grazing*grazing*direct);
      vec3 warm=vec3(1.24,1.03,.79)*sunlit;
      vec3 indirect=vec3(.59,.68,.83)+.17*uv.y;
      vColor=mix(vec3(.89),indirect+warm,direct)*instanceColor.b*(.73+.27*uv.y);
    `,
        )
    shader.fragmentShader =
      'varying vec2 pane;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      // Sky catches the cooler glazed portions of the atlas at grazing angles.
      float glass=smoothstep(.012,.11,diffuseColor.b-diffuseColor.r);
      diffuseColor.rgb+=glass*pane.y*mix(vec3(.032,.054,.07),vec3(.19,.28,.34),pane.x);
    `,
      )
  }
  const exposure = dark
    ? 0.93
    : sky === 'rain'
      ? 0.72
      : sky === 'gold'
        ? 1.17
        : 1.08
  const facade = (style) =>
    new T.Color(style % 2, 1 - (style >> 1), exposure * (0.86 + 0.24 * rand()))
  const shadeMap = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 1, 64, 64, 64)
    g.addColorStop(0, '#161324b0')
    g.addColorStop(0.6, '#16132480')
    g.addColorStop(1, '#16132400')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  const shade = new T.MeshBasicMaterial({
    transparent: true,
    map: shadeMap,
    depthWrite: false,
  })
  const flat = new T.Quaternion().setFromAxisAngle(
    new T.Vector3(1, 0, 0),
    -Math.PI / 2,
  )
  const plane = new T.PlaneGeometry()
  const gable = new T.Shape()
  gable.moveTo(-5.5, 0)
  gable.lineTo(0, 2.8)
  gable.lineTo(5.5, 0)
  const peak = new T.ExtrudeGeometry(gable, {
    depth: 12,
    bevelEnabled: false,
  }).translate(0, 0, -6)
  const plaster = new T.MeshLambertMaterial()
  const brick = new T.MeshLambertMaterial({ map: bricks })
  const foliage = village
    ? new T.MeshLambertMaterial({ map: surface(lawn, 2, 1) })
    : null
  const sign = new T.MeshBasicMaterial({
    map: texture(512, 128, (c, w, h) => {
      c.fillStyle = ny ? '#10674d' : '#193455'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#f2f9e6'
      c.lineWidth = 4
      c.strokeRect(5, 5, w - 10, h - 10)
      c.fillStyle = 'white'
      c.font = 'bold 54px sans-serif'
      c.textAlign = 'center'
      c.fillText(
        ny
          ? ['W 34 ST', '5 AVE', 'BROADWAY', 'WEST 42 ST', 'MIDTOWN'][kind]
          : stage.course.toUpperCase(),
        220,
        84,
        364,
      )
      c.lineWidth = 8
      c.beginPath()
      c.moveTo(449, 98)
      c.lineTo(449, 30)
      c.moveTo(422, 59)
      c.lineTo(449, 30)
      c.lineTo(476, 59)
      c.stroke()
    }),
  })
  return function populate(start, add, beam) {
    function tree(s, x, h) {
      cast(s, x, h, h * 0.32, 0.88, true)
      const angle = heading(s) + rand() * 0.7
      const tint = dark ? 0x505466 : rand() > 0.55 ? 0xd2d999 : 0xacc398
      for (let i = 0; i < 2; i++)
        add(
          leaf,
          trackPos(s, x, h * 0.5 - 0.08),
          [h * 0.85, h, 1],
          tint,
          angle + i * Math.PI * 0.5,
          plane,
        )
      add(
        shade,
        trackPos(s, x, 0.19),
        [h * 0.88, h * 0.72, 1],
        0xffffff,
        flat,
        plane,
      )
    }
    for (const side of [-1, 1]) {
      // Flat pedestrian edge, green plots, and inset driveways.
      for (let j = 0; j < 160; j += 8) {
        const s = start + j
        add(
          ground,
          trackPos(s, side * 27, -5.92),
          [32.5, 12, 9.25],
          village ? 0xa1b877 : 0xdad4cb,
          heading(s),
        )
        if (village) {
          if (j % 32 === 16) continue
          beam(
            trackPos(s, side * 12, 0.76),
            trackPos(s + 8, side * 12, 0.76),
            0.105,
            0xf2e0bb,
          )
          beam(
            trackPos(s, side * 12, -0.4),
            trackPos(s, side * 12, 1.15),
            0.156,
            0xf2e0bb,
          )
        }
      }
      const spacing = village ? 32 : 20
      for (let j = 0; j < 160; j += spacing) {
        const s = start + j + spacing * 0.5
        const angle = heading(s)
        // Place details in the same local frame as the wall even on bends.
        function point(x, y, z) {
          const base = trackPos(s, x * side, y)
          base.z -= z * Math.cos(angle)
          base.x -= z * Math.sin(angle)
          return base
        }
        const box = (m, x, y, z, w, h, d, col) =>
          add(m, point(x, y, z), [w, h, d], col, angle)
        const style = village
          ? Math.floor(rand() * 4)
          : Math.abs(Math.trunc(s / spacing) + (side > 0 ? 1 : 2) + kind) % 4
        if (village) {
          tree(s - 10, side * (15 + rand() * 6), 7 + rand() * 6)
          // Terraced gardens, hedge breaks, orchard trees behind the houses.
          tree(s + 4, side * 36, 12 + rand() * 8)
          for (const z of [-9, 9]) {
            box(foliage, 13.7, 0.6, z, 1.27, 1.3, 10.7, 0x87a467)
            if (style % 2) box(brick, 13, 0.32, z, 0.44, 0.72, 11, 0xaf9e87)
          }
          if (rand() < 0.095) {
            for (let t = -7; t < 10; t += 8)
              tree(s + t, side * 23, 9 + rand() * 7)
            continue
          }
          const x = 21 + rand() * 6,
            h = 5.6 + rand() * 2.1,
            roof = [0xb95736, 0x445472, 0x784435, 0x616866][style]
          cast(s, side * (x - 5.5), h + 1, 6.4)
          box(fronts, x, h / 2 - 0.29, 0, 11, h, 12, facade(style))
          for (const flank of [-1, 1]) {
            const q = new T.Quaternion().setFromEuler(
              new T.Euler(0, angle, -flank * 0.46, 'YXZ'),
            )
            add(
              tiles,
              trackPos(s, x * side + flank * 3, h + 0.99),
              [7, 0.42, 13.1],
              style % 2 ? 0x8ca4b1 : 0xffb89c,
              q,
            )
          }
          // Exposed rafters, gable trim, an attic vent and chimney crown.
          const trim = style === 2 ? 0x573d32 : 0xf5eddb
          for (const e of [-1, 1]) {
            beam(
              point(x + 5.74 * e, h - 0.38, -6.33),
              point(x, h + 2.55, -6.33),
              0.22,
              trim,
            )
            box(structure, x + e * 5.6, h - 0.31, 0, 0.33, 0.28, 12.5, trim)
          }
          box(structure, x, h + 0.65, -6.02, 1.52, 1.36, 0.17, trim)
          box(structure, x, h + 0.65, -6.15, 1.28, 1.1, 0.12, 0x203343)
          box(structure, x, h + 0.65, -6.24, 0.09, 1.05, 0.08, trim)
          box(structure, x, h + 0.65, -6.24, 1.28, 0.09, 0.08, trim)
          box(brick, x + 3, h + 1.6, 2, 1, 4.1, 0.95, 0xa9a09b)
          box(structure, x + 3, h + 3.69, 2, 1.3, 0.28, 1.26, 0x4a3939)
          box(brick, x, 0.15, 0, 11.23, 0.72, 12.24, 0x957964)
          if (style === 1 || style === 3) {
            // A smaller wing breaks up the otherwise symmetrical footprint.
            box(fronts, x + 3, 2.03, -7.4, 9, 4.7, 6.2, facade((style + 1) % 4))
            box(tiles, x + 3, 4.48, -7.4, 9.66, 0.46, 6.71, roof)
            box(structure, x + 3, 4.12, -10.63, 9.4, 0.19, 0.2, trim)
          }
          add(
            plaster,
            trackPos(s, x * side, h - 0.51),
            [1, 1, 1],
            0xe9c698,
            angle,
            peak,
          )
          // Covered entry with steps, white painted columns and garden path.
          box(structure, x - 6.55, 3.03, 0, 2.52, 0.24, 4.6, roof)
          box(brick, x - 6.62, 0.3, 0, 2.57, 0.47, 4.5, 0xe1c9af)
          box(structure, x - 8, 0.21, 0, 0.51, 0.26, 3.48, 0xcabda9)
          box(structure, (x + 3.6) / 2, 0.1, 0, x - 18.4, 0.11, 2.3, 0xc8b5a0)
          for (const edge of [-1, 1]) {
            box(
              structure,
              x - 7.38,
              1.66,
              edge * 1.8,
              0.18,
              2.82,
              0.18,
              0xfff7dc,
            )
            box(
              structure,
              x - 7.38,
              0.57,
              edge * 1.8,
              0.41,
              0.81,
              0.41,
              0xd5b999,
            )
            box(
              structure,
              x - 5.7,
              0.54,
              edge * 4.47,
              0.6,
              0.56,
              2.49,
              0x405128,
            )
            box(
              structure,
              x - 5.7,
              0.92,
              edge * 4.47,
              0.55,
              0.22,
              2.44,
              style % 2 ? 0xc94142 : 0xffc341,
            )
          }
          box(structure, 12.25, 0.68, -2.09, 0.15, 1.3, 0.15, 0x55433a)
          box(structure, 12.25, 1.42, -2.09, 0.58, 0.34, 0.36, 0xb73b30)
          if (j % 64 === 0) tree(s + 9, side * (x + 6), 11 + rand() * 4)
          box(structure, x + 6, 1.4, 10, 6, 3, 5, 0x876048)
          box(structure, x + 6, 3.1, 10, 6.6, 0.36, 5.5, roof)
        } else {
          // Side streets and recessed courtyards interrupt the main frontage.
          const setback =
            (Math.abs(Math.floor(s / 20)) + (side > 0 ? 1 : 3) + kind) % 7 === 0
          if (setback) {
            tree(s - 5, side * 15, 8.6)
            tree(s + 5, side * 16, 7.2)
            box(
              fronts,
              33,
              metro ? 14 : 5,
              0,
              12,
              metro ? 29 : 11,
              19,
              facade(style),
            )
            box(structure, 26, 1.35, 0, 0.45, 2.7, 18.6, 0x59524c)
            box(ground, 20, 0.16, 0, 16, 0.16, 16, 0xd5c8bc)
            continue
          }
          const h = metro ? 23 + rand() * 25 : 10 + rand() * 6
          cast(s, side * 17, h, 9.3)
          const shopDepth = metro ? 18 : 13
          box(
            fronts,
            17 + shopDepth / 2,
            h / 2 - 0.25,
            0,
            shopDepth,
            h,
            18.6,
            facade(style),
          )
          box(
            structure,
            17 + shopDepth / 2,
            h - 0.2,
            0,
            shopDepth + 0.64,
            0.62,
            19.1,
            0xd9c5a9,
          )
          box(
            structure,
            16.3,
            (h * 0.72) / (metro ? 11 : 4) - 0.25,
            0,
            1.8,
            0.28,
            17.3,
            style ? 0xb53c32 : 0x0b715e,
          )
          const storey = h / (metro ? 11 : 4)
          // Projecting display cases, recessed bases and stone window bays.
          box(structure, 16.84, 0.24, 0, 0.48, 0.4, 18.65, 0x585153)
          for (const edge of [-1, 1]) {
            box(
              structure,
              16.8,
              storey * 0.46,
              edge * 8.8,
              0.55,
              storey * 0.96,
              0.54,
              0xd7c9b0,
            )
            box(
              luminous,
              16.64,
              storey * 0.6,
              edge * 4.7,
              0.18,
              0.09,
              7.7,
              dark ? 0xffce84 : 0xe1d8c7,
            )
          }
          if (town) {
            // Sloping canvas awning, projecting valance and contrasting stripes.
            const cloth = [0x19624d, 0xa43224, 0x294d70, 0xa46b29][style]
            const canopyH = storey * 0.79
            const tilt = new T.Quaternion().setFromEuler(
              new T.Euler(0, angle, side * 0.22, 'YXZ'),
            )
            add(
              structure,
              point(15.97, canopyH, 0),
              [2.25, 0.14, 16.8],
              cloth,
              tilt,
            )
            box(structure, 14.9, canopyH - 0.32, 0, 0.13, 0.29, 16.8, cloth)
            if (style !== 2)
              for (let k = -7; k <= 7; k++) {
                add(
                  structure,
                  point(15.97, canopyH + 0.08, k * 1.1),
                  [2.25, 0.038, 0.43],
                  0xf5eacb,
                  tilt,
                )
              }
            // Projecting balconies, wrought iron balconies and hanging business signs.
            for (const edge of [-1, 1]) {
              const z = 4.64 * edge
              box(structure, 16.2, storey - 0.25, z, 1.73, 0.21, 7.6, 0xe6d8bc)
              for (const y of [0.12, 0.79])
                box(structure, 15.4, storey + y, z, 0.08, 0.09, 7.6, 0x23262d)
              for (let n = -3; n <= 3; n++)
                box(
                  structure,
                  15.39,
                  storey + 0.28,
                  z + n * 1.18,
                  0.07,
                  1.04,
                  0.062,
                  0x252733,
                )
              box(structure, 16.1, storey + 0.13, z, 1.03, 0.56, 3.32, 0x556237)
              box(
                structure,
                16.1,
                storey + 0.49,
                z,
                0.88,
                0.2,
                3.05,
                style % 2 ? 0xd93e42 : 0xf5ce4a,
              )
            }
            box(structure, 15.7, 3.4, 7.89, 2.75, 0.12, 0.14, 0x303430)
            box(
              structure,
              14.85,
              2.69,
              7.89,
              1.38,
              1.28,
              0.24,
              [0x275548, 0xb84726, 0x273958, 0x754a34][style],
            )
            box(luminous, 14.84, 2.63, 7.75, 0.77, 0.12, 0.05, 0xffcd76)
          }
          if (metro && style !== 3) {
            const edgeColor = style === 1 ? 0x956e5b : 0xcac1ad
            for (const floor of [1, 3, 7, 10]) {
              box(
                structure,
                16.79,
                floor * storey - 0.28,
                0,
                0.6,
                0.31,
                18.86,
                edgeColor,
              )
            }
            if (style === 0)
              for (const z of [-8.9, -3.08, 3.08, 8.9])
                box(
                  structure,
                  16.7,
                  h * 0.51,
                  z,
                  0.79,
                  h * 0.98,
                  0.62,
                  0xd1cabe,
                )
          }
          if (ny && style === 1) {
            // Stepped external fire escapes, inset window bays and cornices.
            for (let n = 2; n < 11; n++) {
              const y = (n * h) / 11
              box(structure, 16.22, y, 2, 1.75, 0.14, 5.1, 0x21232b)
              box(structure, 15.36, y + 0.86, 2, 0.1, 0.1, 5.1, 0x202128)
              const offset = n % 2 ? 2 : -2
              beam(
                trackPos(s + 2 + offset, side * 15.67, y),
                trackPos(s + 2 - offset, side * 15.67, y + h / 11),
                0.17,
                0x222127,
              )
              for (const z of [-0.4, 2, 4.4])
                box(structure, 15.36, y + 0.43, z, 0.085, 0.86, 0.085, 0x202128)
            }
          }
          if (ny && style === 2)
            for (let k = -2; k <= 2; k++)
              box(
                structure,
                16.74,
                h * 0.51,
                k * 3.7,
                0.52,
                h * 0.96,
                0.43,
                0xc5bda4,
              )
          if (metro) {
            const height = 35 + rand() * 90,
              tint = dark ? 0xaab4ce : 0xd1deee
            box(towers, 29, h + height * 0.5, 0, 18, height, 17.7, tint)
            box(structure, 29, h + height, 0, 18.6, 0.95, 18.3, 0xb6afaa)
            if (ny && j % 60 === 0) {
              for (let level = 0; level < 3; level++) {
                const span = 15 - level * 4.1
                box(
                  towers,
                  29,
                  h + height + level * 7 + 3.5,
                  0,
                  span,
                  7,
                  span,
                  0xfce5ba,
                )
              }
              box(structure, 29, h + height + 29, 0, 0.54, 20, 0.54, 0xc5bdab)
              box(luminous, 29, h + height + 39, 0, 0.83, 0.83, 0.83, 0xff4530)
            }
            if (!ny) {
              box(
                luminous,
                16.76,
                h * 0.52,
                8,
                0.26,
                h,
                0.23,
                style ? 0xff4e94 : 0x47f7ff,
              )
              box(luminous, 16.76, 4.2, 0, 0.22, 0.24, 17.7, 0x70faff)
            }
            if (ny && (j + 20) % 60 === 0) {
              // Roof light and glasshouse of a taxi parked behind the race barrier.
              box(structure, 12.54, 0.72, 1, 2, 0.9, 4.55, 0xffae0a)
              box(structure, 12.54, 1.38, 1, 1.83, 0.56, 2.57, 0x142335)
              box(structure, 12.54, 1.7, 1, 1.84, 0.12, 2.55, 0xffca21)
              box(luminous, 12.54, 1.89, 1, 0.7, 0.27, 0.38, 0xfff5ae)
              for (const z of [-0.45, 2.45])
                box(structure, 12.54, 0.42, z, 2.07, 0.64, 0.76, 0x11131e)
            }
          } else {
            // Gables close the gap beneath the pitched, tiled roofs.
            add(
              plaster,
              point(23.5, h - 0.34, 0),
              [1.19, 0.87, 1.54],
              0xd7bc95,
              angle,
              peak,
            )
            box(brick, 25, h + 0.71, 3, 1.1, 2.79, 1.3, 0xc8b0a1)
            if (style === 1 || style === 3) {
              for (const z of [-6, 0, 6]) {
                box(fronts, 19.45, h + 0.47, z, 3.45, 2.36, 3.4, facade(style))
                box(tiles, 19.45, h + 1.74, z, 3.88, 0.28, 3.85, 0xa07c62)
              }
            }
            for (const flank of [-1, 1]) {
              const q = new T.Quaternion().setFromEuler(
                new T.Euler(0, angle, -flank * side * 0.335, 'YXZ'),
              )
              add(
                tiles,
                point(23.5 + flank * 3.25, h + 0.98, 0),
                [7.46, 0.31, 19.48],
                style === 2 ? 0xa8b2b6 : 0xffc6a9,
                q,
              )
            }
            box(structure, 23.5, h + 2.1, 0, 0.5, 0.35, 19.46, 0x7a4b37)
          }
          if (j % 40 === 0) tree(s - 6.9, side * 13.97, 6.9 + rand() * 3.75)
        }
      }
    }
    // Keep gantries and lights out of the airborne path and finish orbit.
    const overheadClear = (s) =>
      s < stage.length - 12 &&
      !stage.ramps.some((r) => s > r.s - 9 && s < r.s + 155)
    if (start % 320 === 0 && overheadClear(start + 61)) {
      const s = start + 61
      beam(trackPos(s, 10.9, 0.5), trackPos(s, 10.9, 7), 0.21, 0x222733)
      beam(trackPos(s, 10.9, 6.9), trackPos(s, 1, 6.9), 0.16, 0x222733)
      // A solid back keeps the lettering out of reverse camera views.
      add(
        structure,
        trackPos(s + 0.1, 5.9, 6),
        [7, 1.78, 0.13],
        0x48515c,
        heading(s),
      )
      add(sign, trackPos(s, 5.9, 6), [7, 1.78, 1], 0xffffff, heading(s), plane)
    }
    if (!village)
      for (const pos of [40, 120]) {
        const s = start + pos
        if (!overheadClear(s)) continue
        beam(trackPos(s, -11, 0), trackPos(s, -11, 7.56), 0.26, 0xe2ab33)
        beam(trackPos(s, -11, 7.56), trackPos(s, 7.2, 7.56), 0.16, 0x464342)
        for (const x of [-6, 0, 6]) {
          add(
            structure,
            trackPos(s, x, 6.68),
            [0.62, 1.76, 0.65],
            0xe3a02e,
            heading(s),
          )
          for (let j = 0; j < 3; j++)
            add(
              luminous,
              trackPos(s - 0.38, x, 6.14 + j * 0.53),
              [0.35, 0.35, 0.13],
              j ? 0x202131 : 0x21ffac,
              heading(s),
            )
        }
      }
  }
}
