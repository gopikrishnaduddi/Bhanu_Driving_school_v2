import fs from 'node:fs'
import assert from 'node:assert/strict'
const content = fs
  .readFileSync('src/strings.ts', 'utf8')
  .split('`')[1]
  .trim()
  .split('\n')
  .map((row) => row.split('|'))
const dict = new Set()
for (const row of content) {
  assert.equal(row.length, 5, 'Translations missing for ' + row[0])
  assert(row.every((field) => field.trim().length > 0))
  assert(!dict.has(row[0]), 'Duplicate ' + row[0])
  dict.add(row[0])
}
for (const f of fs.readdirSync('src').filter((n) => n.endsWith('.tsx'))) {
  const src = fs.readFileSync('src/' + f, 'utf8')
  for (const m of src.matchAll(/\bt\(["']([\w]+)["']\)/g))
    assert(dict.has(m[1]), 'Unknown translation ' + m[1])
}
const data = fs.readFileSync('public/alto.glb')
assert.equal(data.toString('ascii', 0, 4), 'glTF')
assert.equal(data.readUInt32LE(8), data.length)
const model = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8'))
const nodes = model.nodes.map((n) => n.name)
for (const n of [
  'DriverDoor',
  'PassengerDoor',
  'Steering',
  'Wiper0',
  'Wiper1',
  'MirrorR',
  'MirrorL',
  'Speed',
  'Tach',
  'Seatbelt',
  'FrontR',
  'FrontL',
  'RearR',
  'RearL',
  'WheelFrontR',
  'WheelFrontL',
  'WheelRearR',
  'WheelRearL',
  'Shifter',
]) {
  assert(nodes.includes(n), 'Missing articulated part ' + n)
}
for (const key of ['Headlight', 'Glass', 'Windshield', 'Dashboard', 'Left', 'Right', 'Pearl', 'Brakes']) {
  assert(
    model.materials.some((m) => m.name === key),
    'Missing dynamic material ' + key,
  )
}
for (const img of ['hero', 'seat', 'day', 'door', 'lesson', 'lesson2', 'metro'])
  assert(fs.statSync('public/images/' + img + '.jpg').size > 10000)
for (const rev of JSON.parse(fs.readFileSync('src/reviews.json', 'utf8')))
  assert(rev.quote?.length && rev.name?.length)
assert(!fs.readFileSync('index.html', 'utf8').includes('responsive-check'))
console.log(
  'Verified ' +
    dict.size +
    ' labels × 4 languages, 19 articulated car nodes, 8 dynamic materials and 7 images.',
)
