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
  const leafGeo = new T.IcosahedronGeometry(1, 1)
  const leaf = new T.MeshLambertMaterial({ flatShading: true })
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
    side: T.DoubleSide,
  })
  // Bake mullions, recessed windows and the retail floor once for the whole district.
  const fronts = (village ? [0, 1] : [0, 1, 2, 3]).map((style) => {
    const rows = metro ? 12 : town ? 4 : 2
    const map = texture(512, metro ? 1024 : 512, (c, w, h) => {
      const masonry = (
        ny
          ? ['#82888f', '#974d3b', '#d2c5aa', '#405772']
          : ['#dfccb0', '#a77057', '#e8ad73', '#8baaa6']
      )[style]
      c.fillStyle = dark ? '#373240' : masonry
      c.fillRect(0, 0, w, h)
      const storey = h / rows
      if (style === 1) {
        c.fillStyle = '#221b2728'
        for (let y = 0; y < h; y += 7) {
          c.fillRect(0, y, w, 1)
          for (let x = (y % 2) * 8; x < w; x += 16) c.fillRect(x, y, 1, 7)
        }
      }
      const columns = metro ? [8, 10, 7, 5][style] : town ? 5 + style : 4
      for (let j = 0; j < rows; j++) {
        const y = j * storey
        c.fillStyle = '#140f204a'
        c.fillRect(0, y, w, 6)
        c.fillStyle = '#fff1cf80'
        c.fillRect(0, y + 6, w, 3)
        for (let i = 0; i < columns; i++) {
          const col = w / columns,
            x = col * (i + 0.19),
            width = col * 0.62,
            top = y + storey * 0.22,
            high = storey * 0.59
          const lit = rand() < (dark ? 0.54 : 0.06)
          c.fillStyle = '#181925'
          c.fillRect(x - 4, top - 4, width + 8, high + 8)
          const gradient = c.createLinearGradient(0, top, 0, top + high)
          gradient.addColorStop(
            0,
            lit ? '#ffcb70' : dark ? '#26264a' : '#80a5b4',
          )
          gradient.addColorStop(1, lit ? '#ffedbd' : '#142134')
          c.fillStyle = gradient
          c.fillRect(x, top, width, high)
          c.fillStyle = '#132039b0'
          c.fillRect(x + width * 0.47, top, 3, high)
          c.fillRect(x, top + high * 0.45, width, 4)
          c.fillStyle = '#efe3ce'
          c.fillRect(x - 6, top + high + 2, width + 12, 5)
          if (village) {
            c.fillStyle = style ? '#4b6046' : '#374566'
            c.fillRect(x - 17, top, 13, high)
            c.fillRect(x + width + 4, top, 13, high)
          }
        }
      }
      if (village) {
        c.fillStyle = '#522f25'
        c.fillRect(w * 0.42, h * 0.62, w * 0.16, h * 0.38)
        c.fillStyle = '#ffcf74'
        c.fillRect(w * 0.445, h * 0.67, w * 0.11, h * 0.11)
      } else {
        const y = h - storey
        c.fillStyle = '#13273b'
        c.fillRect(0, y, w, storey)
        for (let i = 0; i < 11; i++) {
          c.fillStyle = dark ? '#b69265' : i % 2 ? '#56808a' : '#446075'
          c.fillRect(i * 47 + 2, y + storey * 0.26, 42, storey * 0.66)
          c.fillStyle = '#ffe4a7'
          c.fillRect(i * 47 + 4, y + storey * 0.31, 32, 3)
        }
        c.fillStyle = ['#145d51', '#a92d2c', '#15304a', '#995517'][style]
        c.fillRect(0, y, w, storey * 0.3)
        c.fillStyle = 'white'
        c.textAlign = 'center'
        c.font = 'bold ' + Math.floor(storey * 0.22) + 'px sans-serif'
        c.fillText(
          (ny
            ? [
                'G R A N D   H O T E L',
                'N Y C    D E L I',
                'P A R K    P L A Z A',
                'T H E A T R E',
              ]
            : town
              ? [
                  'M A R K E T',
                  'C O F F E E   &   P I E',
                  'B O O K S',
                  'B A K E R Y',
                ]
              : ['N E O N', 'A R C A D E', 'S T A T I O N', 'G A L L E R Y'])[
            style
          ],
          256,
          y + storey * 0.23,
        )
      }
    })
    map.anisotropy = 4
    return new T.MeshBasicMaterial({ map })
  })
  return function populate(start, add, beam) {
    function tree(s, x, h) {
      beam(trackPos(s, x, -0.4), trackPos(s, x, h * 0.78), h * 0.057, 0x4d3524)
      const tint = rand() > 0.55 ? 0x455d2a : 0x618148
      for (let n = -1; n <= 1; n++) {
        const radius = h * (0.25 + 0.07 * rand())
        add(
          leaf,
          trackPos(
            s + n * h * 0.13,
            x + n * 0.58,
            h * (0.84 - Math.abs(n) * 0.18),
          ),
          [radius, radius * 1.19, radius],
          tint,
          rand() * 6,
          leafGeo,
        )
      }
    }
    for (const side of [-1, 1]) {
      // Flat pedestrian edge, green plots, and inset driveways.
      for (let j = 0; j < 160; j += 8) {
        const s = start + j
        add(
          structure,
          trackPos(s, side * 27, -5.97),
          [32.5, 12, 10],
          village ? 0x768841 : 0x928b82,
          heading(s),
        )
        if (village) {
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
        const box = (m, x, y, z, w, h, d, col) =>
          add(m, trackPos(s + z, x * side, y), [w, h, d], col, angle)
        const style = village
          ? Number(rand() > 0.5)
          : Math.abs(Math.trunc(s / spacing) + (side > 0 ? 1 : 2) + kind) % 4
        if (village) {
          tree(s - 10, side * (15 + rand() * 6), 6 + rand() * 5)
          if (rand() < 0.22) continue
          const x = 23 + rand() * 10,
            h = 6 + rand() * 2,
            roof = style ? 0x883a2a : 0x475168
          box(fronts[style], x, h / 2 - 0.29, 0, 11, h, 12, 0xffffff)
          for (const flank of [-1, 1]) {
            const q = new T.Quaternion().setFromEuler(
              new T.Euler(0, angle, -flank * 0.46, 'YXZ'),
            )
            add(
              structure,
              trackPos(s, x * side + flank * 3, h + 0.99),
              [7, 0.42, 13.1],
              roof,
              q,
            )
          }
          box(brick, x + 3, h + 1.6, 2, 1, 4.1, 0.95, 0xa9a09b)
          add(
            plaster,
            trackPos(s, x * side, h - 0.51),
            [1, 1, 1],
            0xe9c698,
            angle,
            peak,
          )
          box(structure, x - 6, h * 0.44, 0, 1.55, 0.22, 4, roof)
          box(structure, x + 6, 1.4, 10, 6, 3, 5, 0x876048)
          box(structure, x + 6, 3.1, 10, 6.6, 0.36, 5.5, roof)
        } else {
          const h = metro ? 26 + rand() * 21 : 10 + rand() * 6
          const shopDepth = metro ? 18 : 13
          box(
            fronts[style],
            17 + shopDepth / 2,
            h / 2 - 0.25,
            0,
            shopDepth,
            h,
            18.6,
            0xffffff,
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
            3.56,
            0,
            1.8,
            0.28,
            17.3,
            style ? 0xb53c32 : 0x0b715e,
          )
          if (ny && style === 1) {
            // Stepped external fire escapes, inset window bays and cornices.
            for (let n = 2; n < 11; n++) {
              const y = (n * h) / 12
              box(structure, 16.22, y, 2, 1.75, 0.14, 5.1, 0x21232b)
              box(structure, 15.36, y + 0.86, 2, 0.1, 0.1, 5.1, 0x202128)
              const offset = n % 2 ? 2 : -2
              beam(
                trackPos(s + 2 + offset, side * 15.67, y),
                trackPos(s + 2 - offset, side * 15.67, y + h / 12),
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
            box(brick, 25, h + 0.71, 3, 1.1, 2.79, 1.3, 0xc8b0a1)
            box(structure, 24, h + 0.25, 0, 12.45, 0.55, 18.27, 0x755648)
          }
          if (j % 40 === 0) tree(s - 7, side * 14.9, 5.5 + rand() * 3.45)
        }
      }
    }
    if (start % 320 === 0) {
      const s = start + 61
      beam(trackPos(s, 10.9, 0.5), trackPos(s, 10.9, 7), 0.21, 0x222733)
      beam(trackPos(s, 10.9, 6.9), trackPos(s, 1, 6.9), 0.16, 0x222733)
      add(sign, trackPos(s, 5.9, 6), [7, 1.78, 1], 0xffffff, heading(s), plane)
    }
    if (!village)
      for (const pos of [40, 120]) {
        const s = start + pos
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
