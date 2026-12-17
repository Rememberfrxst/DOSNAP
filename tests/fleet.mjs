import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const meshes = new Set()
for (const model of ['r6', 's8', 'vela', 'avant', 'rossa', 'iron', 'nova']) {
  const file = readFileSync('art/' + model + '.glb')
  assert.equal(file.toString('ascii', 0, 4), 'glTF')
  assert.equal(file.readUInt32LE(8), file.length)
  const manifest = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)))
  const body = manifest.nodes.find((n) => n.name === 'part_body')
  const wheels = manifest.nodes.filter((n) => n.name.startsWith('part_wheel'))
  assert.equal(wheels.length, 4)
  assert.ok(wheels.every((w) => w.mesh !== body.mesh))
  assert.equal(new Set(wheels.map((w) => w.translation.join(','))).size, 4)
  const materials = manifest.meshes[body.mesh].primitives.map(
    (p) => manifest.materials[p.material].name,
  )
  for (const name of ['led', 'paint', 'glass', 'white'])
    assert.ok(materials.includes(name))
  const hash = createHash('sha256')
    .update(file.subarray(28 + file.readUInt32LE(12)))
    .digest('hex')
  meshes.add(hash)
}
assert.equal(meshes.size, 7)
console.log('Seven distinct chassis, each with four independent wheels')
