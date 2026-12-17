import * as T from 'three'

// One shared deck texture. Only nearby ramps enter the render list.
export function jumpDecks(group, stage, trackPos, texture) {
  const paint = texture(384, 1024, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, w, 0)
    for (const [t, col] of [
      [0, '#060d21'],
      [0.2, '#732456'],
      [0.5, '#352449'],
      [0.8, '#732456'],
      [1, '#060d21'],
    ])
      grd.addColorStop(t, col)
    c.fillStyle = grd
    c.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 12) {
      c.fillStyle = '#120f278a'
      c.fillRect(0, y, w, 6)
      c.fillStyle = '#ffffff35'
      c.fillRect(0, y, w, 2)
    }
    for (const x of [6, w - 32]) {
      c.fillStyle = '#0c1127'
      c.fillRect(x, 0, 26, h)
      for (let y = 0; y < h; y += 62) {
        c.fillStyle = '#ffc949'
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + 26, y + 13)
        c.lineTo(x + 26, y + 43)
        c.lineTo(x, y + 30)
        c.fill()
      }
    }
    c.fillStyle = '#6ffaff'
    c.fillRect(35, 0, 7, h)
    c.fillRect(w - 42, 0, 7, h)
    c.fillRect(0, 0, w, 16)
    c.lineJoin = 'round'
    for (let i = 0; i < 5; i++) {
      const y = 62 + i * 193
      c.beginPath()
      c.moveTo(59, y + 112)
      c.lineTo(w / 2, y)
      c.lineTo(w - 59, y + 112)
      c.strokeStyle = '#fc398c'
      c.lineWidth = 60
      c.stroke()
      c.strokeStyle = '#fff6ec'
      c.lineWidth = 28
      c.stroke()
    }
  })
  paint.anisotropy = 4
  const deck = new T.MeshBasicMaterial({ map: paint, side: T.DoubleSide })
  const side = new T.MeshBasicMaterial({ color: 0x351b39, side: T.DoubleSide })
  const boards = stage.ramps.map((r) => {
    const vertices = [],
      uv = [],
      indices = [],
      edge = [],
      wall = []
    const steps = 16
    for (let i = 0; i <= steps; i++) {
      const u = i / steps,
        s = r.s - r.run * (1 - u),
        lift = r.rise * u * (0.4 + 0.6 * u)
      for (const sign of [-1, 1]) {
        const x = r.x + sign * r.width * 0.5
        const top = trackPos(s, x, 0.043 + lift)
        vertices.push(top.x, top.y, top.z)
        uv.push(sign < 0 ? 0 : 1, u)
        edge.push(top.x, top.y, top.z, top.x, top.y - lift - 0.13, top.z)
      }
      const k = i * 2
      if (i < steps) {
        indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
        for (const j of [k * 2, k * 2 + 2])
          wall.push(j, j + 1, j + 4, j + 1, j + 5, j + 4)
      } else {
        const j = k * 2
        wall.push(j, j + 1, j + 2, j + 1, j + 3, j + 2)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setIndex(indices)
    const board = new T.Mesh(geo, deck)
    const skirt = new T.BufferGeometry()
    skirt.setAttribute('position', new T.Float32BufferAttribute(edge, 3))
    skirt.setIndex(wall)
    board.add(new T.Mesh(skirt, side))
    group.add(board)
    return board
  })
  return (s) => {
    for (let i = 0; i < boards.length; i++) {
      const ahead = stage.ramps[i].s - s
      boards[i].visible = ahead >= -28 && ahead < 335
    }
  }
}
