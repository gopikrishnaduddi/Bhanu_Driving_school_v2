// Original right-hand-drive training hatchback. Dimensions in metres, front faces -Z.
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { writeFileSync } from 'node:fs'
const V = (...p) => new T.Vector3(...p),
  PI = Math.PI,
  clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
function mat(name, color, metalness = 0.1, roughness = 0.42, emissive = 0) {
  return Object.assign(
    new T.MeshStandardMaterial({ color, metalness, roughness, emissive, side: T.DoubleSide }),
    { name },
  )
}
const white = mat('Pearl', 0xf1f2f1, 0.37, 0.22),
  rubber = mat('Rubber', 0x141516, 0, 0.86),
  k = mat('Trim', 0x080c10, 0.29, 0.32),
  dark = mat('Graphite', 0x20262a, 0.18, 0.43),
  chair = mat('Cloth', 0x282b2b, 0.01, 0.8),
  chrome = mat('Chrome', 0xcdcec9, 0.86, 0.13),
  silver = mat('Alloy', 0xb1b3b4, 0.66, 0.35),
  gold = mat('TrimLine', 0xd9af5f, 0.6, 0.26),
  stop = mat('Brakes', 0xdd0001, 0.27, 0.15, 0xa20700),
  head = mat('Headlight', 0xfff6df, 0.12, 0.12, 0xffda98),
  L = mat('Left', 0xdb6004, 0.2, 0.22),
  R = mat('Right', 0xdb6004, 0.2, 0.22),
  hud = mat('Dashboard', 0x09e99a, 0.2, 0.18, 0x00f98e),
  glass = mat('Glass', 0x1c2e37, 0.35, 0.08),
  wind = glass.clone(),
  mirror = mat('Mirror', 0xabc2bd, 0.88, 0.08),
  plates = mat('Plates', 0xfaf8ee, 0.05, 0.3)
Object.assign(glass, { transparent: true, opacity: 0.57, depthWrite: false })
Object.assign(wind, { name: 'Windshield', transparent: true, opacity: 0.33, depthWrite: false })
const car = new T.Group()
car.name = 'Alto'
function group(p, name, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  o.name = name
  o.position.set(x, y, z)
  p.add(o)
  return o
}
function geo(p, g, m, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  p.add(o)
  return o
}
function box(p, m, w, h, d, x, y, z, r = 0) {
  return geo(p, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), m, x, y, z)
}
function oval(p, m, w, h, d, x, y, z) {
  const o = geo(p, new T.SphereGeometry(1, 24, 12), m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
function cyl(p, m, r, h, x, y, z, ax = 'y', n = 32) {
  const o = geo(p, new T.CylinderGeometry(r, r, h, n), m, x, y, z)
  if (ax == 'x') o.rotation.z = PI / 2
  if (ax == 'z') o.rotation.x = PI / 2
  return o
}
function ring(p, m, r, w, x, y, z, ax = 'z', rad = 44) {
  let o = geo(p, new T.TorusGeometry(r, w, 8, rad), m, x, y, z)
  if (ax === 'x') o.rotation.y = PI / 2
  return o
}
function grid(p, m, nu, nv, fn) {
  let a = [],
    idx = []
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      a.push(...fn(i / nu, j / nv))
      const b = i * (nv + 1) + j
      if (i * j) idx.push(b - nv - 2, b - 1, b, b, b - nv - 1, b - nv - 2)
    }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(a, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return geo(p, g, m)
}
function tube(p, m, pts, r = 0.01, closed = false) {
  let ln = new T.CatmullRomCurve3(
    pts.map((pt) => V(...pt)),
    closed,
  )
  return geo(p, new T.TubeGeometry(ln, Math.max(6, Math.ceil(pts.length * 1.5)), r, 5, closed), m)
}
const lin = (a, b, t) => a + (b - a) * t,
  seq = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n))
function sign(p, x, y, z, w, dir = 1) {
  const sc = w / 10
  const pts = [
    [-4, 2],
    [0, 5],
    [4, 2.6],
    [2.5, 1.4],
    [0, 2.8],
    [-1.2, 2],
    [4, -1.9],
    [0, -5],
    [-4, -2.5],
    [-2.5, -1.25],
    [0, -2.7],
    [1.1, -2],
  ]
  const sh = new T.Shape(pts.map(([u, v]) => new T.Vector2(-u * sc * dir, v * sc)))
  geo(
    p,
    new T.ExtrudeGeometry(sh, {
      depth: 0.003,
      bevelEnabled: true,
      bevelSegments: 2,
      bevelSize: sc * 0.2,
      bevelThickness: 0.002,
    }),
    chrome,
    x,
    y,
    z,
  )
}
// lofted bonnet and tail, rounded over the wheel wells
const shoulder = (z) =>
  z < -0.76 ? 0.939 - 0.162 * ((z + 0.76) / 0.99) ** 2 : 0.939 + (0.088 * (z + 0.76)) / 2.48
const breadth = (z) =>
  0.758 -
  0.035 * (Math.abs(z) / 1.76) ** 2 -
  0.2 * clamp((-1.39 - z) / 0.36) ** 2.6 -
  0.121 * clamp((z - 1.47) / 0.24) ** 2.4
const side = (z, y) =>
  breadth(z) +
  0.017 * Math.exp(-((y - 0.78) ** 2) / 0.004) +
  0.014 * Math.sin((y - 0.26) * 5) -
  0.03 * clamp((0.4 - y) / 0.19) -
  0.011 * clamp((y - 0.87) / 0.08)
const arch = (z) => Math.min(Math.abs(z + 1.1), Math.abs(z - 1.19))
const lower = (z) => (arch(z) < 0.332 ? 0.277 + Math.sqrt(0.332 ** 2 - arch(z) ** 2) : 0.22)
function sidepatch(p, s, a, b, steps) {
  grid(p, white, steps, 20, (u, v) => {
    let z = lin(a, b, u),
      y = lin(lower(z), shoulder(z), v)
    return [s * side(z, y), y, z]
  })
}
for (const s of [-1, 1]) {
  sidepatch(car, s, -1.75, -0.71, 100)
  sidepatch(car, s, 0.236, 1.71, 142)
  box(car, white, 0.108, 0.093, 1.69, 0.69 * s, 0.225, 0.044, 0.032)
  box(car, k, 0.098, 0.04, 1.73, 0.688 * s, 0.178, 0.045, 0.014)
  for (let z0 of [-1.1, 1.19]) {
    for (let e of [1, -1]) {
      let z = z0 + 0.332 * e
      box(car, k, 0.205, 0.07, 0.02, s * 0.629, 0.25, z)
    }
    grid(car, rubber, 32, 1, (u, v) => {
      let z = z0 - 0.332 * Math.cos(u * PI),
        y = 0.277 + 0.332 * Math.sin(u * PI)
      return [s * (side(z, y) - v * 0.242), y, z]
    })
    grid(car, white, 42, 4, (u, v) => {
      const r = 0.333 + v * 0.034,
        z = z0 - r * Math.cos(u * PI),
        y = 0.277 + r * Math.sin(u * PI)
      return [s * (side(z, y) + 0.002 + Math.sin(v * PI) * 0.007), y, z]
    })
  }
  // rocker line, bumper seams
  tube(
    car,
    k,
    seq(20, (t) => {
      let z = 0.24 + t * 0.803,
        y = 0.285 + 0.57 * clamp((t - 0.72) / 0.28) ** 1.4
      return [s * (side(z, y) + 0.002), y, z]
    }),
    0.003,
  )
  tube(
    car,
    k,
    [
      [side(1.04, 0.82) * s, 0.82, 1.04],
      [0.749 * s, 0.933, 1.12],
      [0.731 * s, 1.02, 1.135],
    ],
    0.003,
  )
}
box(car, k, 1.08, 0.115, 3.28, 0, 0.242, 0, 0.044)
box(car, dark, 1.32, 0.056, 1.62, 0, 0.292, 0.037, 0.021)
box(car, k, 1.25, 0.6, 0.08, 0, 0.587, -0.716, 0.02)
const cap = (z, k) => {
  let x = k * side(z, shoulder(z))
  return [x, shoulder(z) + 0.042 * (1 - k * k) + 0.018 * Math.sin(k * PI) ** 2, z]
}
grid(car, white, 37, 40, (u, v) => cap(lin(-1.75, -0.754, u), v * 2 - 1))
for (const s of [1, -1])
  tube(
    car,
    dark,
    seq(23, (u) => {
      let [x, y, z] = cap(lin(-1.743, -0.81, u), s * (0.74 + 0.13 * u))
      return [x, y + 0.001, z]
    }),
    0.0028,
  )
function face(z, x, y) {
  return z + Math.sign(z) * (0.037 * (1 - (x / 0.74) ** 2) + 0.022 * Math.sin((y - 0.23) * 5))
}
for (const z of [-1.75, 1.71]) {
  for (let s of [-1, 1])
    grid(car, white, 5, 20, (u, v) => {
      let y = lin(0.22, shoulder(z), v),
        x = s * side(z, y)
      return [x - u * s * 0.002, y, lin(z, face(z, x, y), u)]
    })
  grid(car, white, 30, 19, (u, v) => {
    let t = 2 * u - 1,
      y = lin(0.22, cap(z, t)[1], v),
      x = t * side(z, Math.min(y, shoulder(z)))
    return [x, y, face(z, x, y)]
  })
}
grid(car, white, 25, 10, (u, v) => {
  const x = (u * 2 - 1) * side(-1.75, shoulder(-1.75)),
    y = cap(-1.75, u * 2 - 1)[1]
  return [x, y + 0.009 * Math.sin(v * PI), lin(-1.75, face(-1.75, x, y), v)]
})
// Piano black grille with three cross bars and honeycomb inlet
const grille = (m, yl, yh, wl, wh, d) => {
  grid(car, m, 32, 8, (u, v) => {
    let x = (2 * u - 1) * lin(wl, wh, v),
      y = lin(yl, yh, v)
    return [x, y, face(-1.75, x, y) - d]
  })
}
grille(k, 0.289, 0.534, 0.413, 0.336, 0.005)
grille(k, 0.645, 0.763, 0.322, 0.38, 0.006)
for (let i = 0; i < 6; i++) {
  let y = 0.315 + i * 0.039,
    w = 0.392 - i * 0.012
  grille(dark, y, y + 0.01, w, w - 0.004, 0.009)
}
for (let i = 0; i < 3; i++)
  grille(
    i == 2 ? chrome : dark,
    0.655 + i * 0.042,
    0.669 + i * 0.042,
    0.317 + i * 0.018,
    0.324 + i * 0.018,
    0.012,
  )
sign(car, 0, 0.707, -1.829, 0.113)
box(car, k, 0.47, 0.127, 0.024, 0, 0.509, -1.817, 0.009)
box(car, plates, 0.452, 0.11, 0.009, 0, 0.509, -1.832, 0.005)
for (let s of [-1, 1]) {
  // wraparound lamps
  let pt = (u, v, extra) => {
    const t = 0.318 + 0.293 * u + (0.013 + 0.038 * u) * v,
      x = s * t,
      y = 0.626 + 0.046 * u + v * (0.128 + 0.033 * Math.sin(PI * u)) + 0.01 * (u - 0.5) ** 2
    return [x, y, -1.819 + 0.044 * u + 0.044 * u * u + extra - 0.016 * Math.sin(PI * v)]
  }
  grid(car, k, 20, 8, (u, v) => pt(u, v, -0.003))
  grid(car, silver, 20, 8, (u, v) => pt(0.02 + 0.96 * u, 0.044 + 0.9 * v, -0.008))
  grid(car, head, 20, 8, (u, v) => pt(0.045 + 0.76 * u, 0.14 + 0.7 * v, -0.014))
  grid(car, s > 0 ? R : L, 8, 6, (u, v) => pt(0.85 + 0.093 * u, 0.16 + 0.63 * v, -0.016))
  let lamp = oval(car, head, 0.092, 0.058, 0.039, 0.459 * s, 0.717, -1.801)
  lamp.rotation.y = -s * 0.57
  const bezel = ring(car, chrome, 0.062, 0.007, 0.452 * s, 0.716, -1.825)
  bezel.scale.x = 1.36
  bezel.rotation.y = -s * 0.57
  box(car, k, 0.13, 0.12, 0.032, 0.482 * s, 0.399, -1.784, 0.04).rotation.y = -s * 0.18
  cyl(car, silver, 0.047, 0.055, 0.484 * s, 0.396, -1.79, 'z').rotation.z = s * 0.55
  oval(car, head, 0.037, 0.034, 0.012, 0.485 * s, 0.396, -1.816)
  oval(car, s === 1 ? R : L, 0.009, 0.019, 0.044, 0.772 * s, 0.803, -0.821)
}
// cabin, windscreen, roof and rear glass
const topSpan = (v) => 0.706 - 0.112 * v
const pane = (t, v) => [
  topSpan(v) * t,
  0.944 + 0.499 * v + 0.021 * (1 - t * t),
  -0.768 + 0.604 * v - 0.079 * (1 - t * t) - 0.028 * Math.sin(v * PI),
]
grid(car, wind, 22, 12, (u, v) => pane(2 * u - 1, v))
for (let i of [0, 1])
  tube(
    car,
    k,
    seq(15, (u) => pane(2 * u - 1, i)),
    0.019,
  )
grid(car, white, 24, 24, (u, v) => {
  let t = u * 2 - 1
  return [
    t * (0.603 + 0.012 * Math.sin(v * PI)),
    1.444 + 0.043 * (1 - t * t) + 0.037 * Math.sin(PI * v),
    -0.167 + v * 1.505 - (1 - t * t) * 0.085 * (1 - v),
  ]
})
const hatch = (t, v) => [
  t * (0.612 - 0.061 * v),
  1.041 + 0.402 * v + 0.017 * (1 - t * t),
  1.725 - 0.37 * v - 0.048 * v * v - 0.041 * t * t,
]
grid(car, white, 16, 5, (u, v) => {
  let t = 2 * u - 1,
    x = side(1.71, shoulder(1.71)) * t,
    y = cap(1.71, t)[1],
    b = hatch(t, 0)
  return [lin(x, b[0], v), lin(y, b[1], v), lin(face(1.71, x, y), b[2], v)]
})
grid(car, glass, 16, 8, (u, v) => hatch(2 * u - 1, v))
for (let i of [0, 1])
  tube(
    car,
    k,
    seq(12, (u) => hatch(2 * u - 1, i)),
    0.017,
  )
box(car, white, 1.22, 0.055, 0.172, 0, 1.447, 1.324, 0.025)
box(car, stop, 0.44, 0.021, 0.028, 0, 1.425, 1.407, 0.009)
box(car, k, 1.254, 0.086, 0.093, 0, 0.224, 1.701, 0.04)
box(car, dark, 0.59, 0.165, 0.036, 0, 0.555, 1.783, 0.018)
box(car, plates, 0.45, 0.11, 0.02, 0, 0.56, 1.808, 0.01)
box(car, k, 0.226, 0.035, 0.025, 0, 0.683, 1.778, 0.012)
sign(car, 0, 0.837, 1.773, 0.119, -1)
for (let s of [-1, 1]) {
  grid(car, k, 11, 4, (u, v) => {
    const a = pane(s, u),
      b = [a[0] - 0.006 * s, a[1], a[2] + 0.115]
    return [lin(a[0], b[0], v), a[1], lin(a[2], b[2], v)]
  })
  const A = seq(8, (u) => pane(s, u))
  tube(car, white, A, 0.042)
  tube(
    car,
    k,
    A.map(([x, y, z]) => [x * 0.948, y, z + 0.008]),
    0.023,
  )
  tube(
    car,
    white,
    [
      [s * 0.589, 1.437, -0.165],
      [s * 0.598, 1.459, 0.22],
      [s * 0.6, 1.457, 0.76],
      [s * 0.606, 1.436, 1.32],
    ],
    0.035,
  )
  tube(
    car,
    k,
    [
      [s * 0.536, 1.472, -0.142],
      [s * 0.537, 1.498, 0.51],
      [s * 0.544, 1.475, 1.309],
    ],
    0.005,
  )
  const sx = (z, y) => s * (side(z, shoulder(z)) - (y - shoulder(z)) * 0.3)
  const point = (z, y, eps = 0) => [sx(z, y) + s * eps, y, z]
  tube(car, white, [point(0.241, 0.951), point(0.241, 1.2), point(0.241, 1.423)], 0.039)
  tube(car, k, [point(0.271, 0.958, 0.005), point(0.271, 1.384, 0.005)], 0.022)
  const rearEnd = (t) => 1.158 + 0.025 * Math.sin(PI * t) - 0.023 * t
  const win = (u, v) =>
    point(lin(0.281, rearEnd(v), u), lin(shoulder(lin(0.281, rearEnd(v), u)), 1.397 - 0.019 * u, v))
  grid(car, glass, 13, 8, win)
  for (let i of [0, 1]) {
    tube(
      car,
      k,
      seq(9, (v) => win(i, v)),
      0.016,
    )
    tube(
      car,
      k,
      seq(9, (u) => win(u, i)),
      0.018,
    )
  }
  tube(car, k, [win(0.8, 0), win(0.8, 1)], 0.011)
  grid(car, white, 10, 20, (u, v) => {
    const z = lin(rearEnd(v), 1.711 - 0.37 * v, u),
      y = lin(shoulder(z), 1.439, v)
    return [sx(z, y) - s * 0.03 * u * v, y, z]
  })
  tube(
    car,
    white,
    seq(13, (v) => hatch(s, v)),
    0.046,
  )
  grid(car, stop, 11, 11, (u, v) => {
    const x = s * (0.458 + 0.198 * u - 0.026 * v),
      y = 0.715 + 0.136 * v + 0.113 * u * v
    return [x, y, face(1.71, x, y) + 0.017]
  })
  box(car, stop, 0.057, 0.193, 0.167, 0.688 * s, 0.859, 1.591, 0.023).rotation.y = -s * 0.44
  box(car, s > 0 ? R : L, 0.153, 0.039, 0.04, 0.598 * s, 0.756, 1.754, 0.017).rotation.y = s * 0.23
  box(car, stop, 0.102, 0.032, 0.042, 0.513 * s, 0.364, 1.758, 0.014)
  // Independent door pivots. All panel geometry is expressed in car coordinates before rebasing.
  const pivot = group(car, s > 0 ? 'DriverDoor' : 'PassengerDoor', s * 0.743, 0, -0.711)
  const door = group(pivot, 'panel', -s * 0.743, 0, 0.711)
  sidepatch(door, s, -0.71, 0.236, 23)
  grid(door, dark, 1, 10, (u, v) => [s * (0.699 - 0.013 * v), 0.289 + 0.638 * v, -0.709 + 0.943 * u])
  box(door, chair, 0.045, 0.265, 0.69, s * 0.676, 0.646, -0.169, 0.02)
  box(door, k, 0.108, 0.071, 0.395, s * 0.651, 0.6, -0.2, 0.03)
  box(door, chrome, 0.015, 0.025, 0.122, s * 0.645, 0.788, -0.496, 0.006)
  tube(
    door,
    hud,
    [
      [s * 0.681, 0.846, -0.669],
      [s * 0.661, 0.837, -0.31],
      [s * 0.669, 0.81, 0.21],
    ],
    0.003,
  )
  for (let z of [-0.71, 0.235]) {
    grid(door, k, 2, 16, (u, v) => {
      let y = lin(0.223, shoulder(z), v)
      return [s * lin(0.685, side(z, y), u), y, z]
    })
    tube(
      door,
      k,
      seq(12, (v) => [s * (side(z, lin(0.237, shoulder(z), v)) + 0.001), lin(0.237, shoulder(z), v), z]),
      0.0035,
    )
  }
  const front = (u, v) => {
    let z = lin(-0.711 + 0.557 * v, 0.186, u)
    return point(z, lin(shoulder(z), 1.391 + 0.013 * u, v))
  }
  grid(door, glass, 16, 8, front)
  grid(door, k, 12, 4, (u, v) => {
    const pt = front(u, 1)
    return [pt[0] - s * 0.011 * v, pt[1] + 0.059 * v, pt[2]]
  })
  grid(door, dark, 16, 9, (u, v) => [
    s * (0.677 + 0.01 * Math.sin(v * PI)),
    0.295 + v * 0.63,
    -0.702 + 0.929 * u,
  ])
  grid(car, k, 10, 3, (u, v) => {
    const pt = win(u, 1)
    return [pt[0] - s * 0.021 * v, pt[1] + 0.079 * v, pt[2]]
  })
  for (let i of [0, 1]) {
    tube(
      door,
      k,
      seq(10, (v) => front(i, v)),
      0.017,
    )
    tube(
      door,
      k,
      seq(10, (u) => front(u, i)),
      0.017,
    )
  }
  tube(
    door,
    white,
    seq(8, (v) => front(1, v)),
    0.023,
  )
  for (let z of [0.088, 1.018]) {
    const target = z < 0.2 ? door : car
    oval(target, dark, 0.008, 0.037, 0.081, (side(z, 0.851) + 0.003) * s, 0.851, z)
    box(target, white, 0.033, 0.035, 0.165, (side(z, 0.863) + 0.011) * s, 0.865, z, 0.015)
  }
  const mp = group(door, s > 0 ? 'MirrorR' : 'MirrorL', s * 0.757, 1.019, -0.577)
  box(mp, k, 0.133, 0.041, 0.079, s * 0.032, -0.042, 0, 0.016)
  box(mp, dark, 0.204, 0.115, 0.119, s * 0.109, 0.011, 0, 0.051)
  box(mp, mirror, 0.17, 0.084, 0.013, s * 0.107, 0.01, 0.058, 0.006)
  // seats
  for (let z of [0.05, 0.91]) {
    box(car, chair, 0.5, 0.135, 0.471, s * 0.352, 0.429, z, 0.065)
    box(car, chair, 0.47, 0.57, 0.14, s * 0.352, 0.727, z + 0.22, 0.068).rotation.x = 0.218
    box(car, dark, 0.278, 0.169, 0.117, s * 0.352, 1.12, z + 0.308, 0.052)
    for (let x of [-1, 1]) {
      cyl(car, silver, 0.009, 0.112, s * 0.352 + x * 0.073, 1.012, z + 0.283)
      tube(
        car,
        rubber,
        [
          [s * 0.352 + x * 0.182, 0.508, z + 0.123],
          [s * 0.352 + x * 0.182, 0.736, z + 0.146],
          [s * 0.352 + x * 0.133, 0.923, z + 0.196],
        ],
        0.013,
      )
    }
  }
  // Wheel with alloy spokes and tread grooves
  for (const z of [-1.1, 1.19]) {
    const knuckle = group(car, (z < 0 ? 'Front' : 'Rear') + (s > 0 ? 'R' : 'L'), s * 0.67, 0.285, z)
    const wh = group(knuckle, 'Wheel' + knuckle.name)
    cyl(wh, rubber, 0.281, 0.149, 0, 0, 0, 'x', 56)
    for (let i of [-1, 1]) ring(wh, rubber, 0.228, 0.054, i * 0.034, 0, 0, 'x')
    for (let i = -2; i <= 2; i++) ring(wh, k, 0.28, 0.0025, i * 0.025, 0, 0, 'x')
    ring(wh, dark, 0.229, 0.005, 0.088 * s, 0, 0, 'x')
    cyl(wh, k, 0.183, 0.023, 0.084 * s, 0, 0, 'x')
    cyl(wh, chrome, 0.134, 0.008, 0.092 * s, 0, 0, 'x')
    ring(wh, silver, 0.169, 0.009, 0.099 * s, 0, 0, 'x')
    for (let i = 0; i < 10; i++) {
      const a = i * PI * 0.2
      box(
        wh,
        silver,
        0.016,
        0.13,
        0.031,
        0.105 * s,
        Math.cos(a) * 0.103,
        Math.sin(a) * 0.103,
        0.007,
      ).rotation.x = a + 0.125
    }
    cyl(wh, silver, 0.058, 0.028, 0.106 * s, 0, 0, 'x')
    cyl(wh, chrome, 0.026, 0.011, 0.123 * s, 0, 0, 'x')
    for (let i = 0; i < 4; i++)
      cyl(
        wh,
        k,
        0.006,
        0.011,
        0.122 * s,
        Math.cos(i * PI * 0.5) * 0.042,
        Math.sin(i * PI * 0.5) * 0.042,
        'x',
        10,
      )
  }
}
// Tailgate lining and cabin carpet
box(car, dark, 1.24, 0.78, 0.055, 0, 0.609, 1.541, 0.017)
box(car, k, 1.39, 0.067, 1.84, 0, 0.267, 0.07, 0.024)
box(car, dark, 1.35, 0.13, 0.117, 0, 0.369, -0.688, 0.022)
// Cockpit
box(car, dark, 1.39, 0.31, 0.397, 0, 0.756, -0.592, 0.09)
box(car, k, 1.378, 0.09, 0.371, 0, 0.894, -0.602, 0.04)
box(car, k, 1.334, 0.038, 0.15, 0, 0.929, -0.694, 0.019)
box(car, dark, 0.23, 0.326, 0.197, 0, 0.543, -0.432, 0.031)
box(car, k, 0.233, 0.302, 0.112, 0, 0.748, -0.414, 0.035)
box(car, dark, 0.208, 0.133, 0.08, 0, 0.78, -0.38, 0.008)
box(car, hud, 0.153, 0.031, 0.019, 0, 0.788, -0.335, 0.006)
for (let i = -1; i <= 1; i++) {
  cyl(car, k, 0.026, 0.03, 0.069 * i, 0.679, -0.349, 'z')
  ring(car, chrome, 0.023, 0.003, 0.069 * i, 0.679, -0.333)
}
for (let x of [-0.585, -0.075, 0.075, 0.602]) {
  cyl(car, k, 0.055, 0.036, x, 0.876, -0.411, 'z')
  ring(car, chrome, 0.05, 0.004, x, 0.876, -0.385)
  for (let i = -2; i <= 2; i++) box(car, dark, 0.082, 0.006, 0.008, x, 0.876 + i * 0.016, -0.389)
}
for (const s of [-1, 1])
  tube(
    car,
    hud,
    [
      [s * 0.138, 0.829, -0.408],
      [s * 0.377, 0.832, -0.389],
      [s * 0.625, 0.802, -0.411],
      [s * 0.668, 0.787, -0.419],
    ],
    0.004,
  )
oval(car, k, 0.204, 0.117, 0.101, 0.342, 0.891, -0.451)
for (const x of [0.25, 0.423]) {
  cyl(car, k, 0.079, 0.041, x, 0.893, -0.351, 'z')
  ring(car, hud, 0.074, 0.0025, x, 0.893, -0.327)
  for (let i = 0; i < 13; i++) {
    const a = -0.61 + (i * (PI + 1.22)) / 12
    box(
      car,
      plates,
      0.003,
      0.009,
      0.003,
      x + Math.cos(a) * 0.063,
      0.893 + Math.sin(a) * 0.063,
      -0.326,
    ).rotation.z = a - PI / 2
  }
  const needle = group(car, x < 0.3 ? 'Tach' : 'Speed', x, 0.893, -0.321)
  box(needle, stop, 0.004, 0.071, 0.003, 0, 0.023, 0)
}
box(car, hud, 0.058, 0.025, 0.01, 0.34, 0.841, -0.325, 0.004)
const wheel = group(car, 'Steering', 0.34, 0.79, -0.208)
ring(wheel, k, 0.177, 0.018, 0, 0, 0)
ring(wheel, gold, 0.166, 0.002, 0, 0, 0.012)
box(wheel, dark, 0.168, 0.111, 0.069, 0, 0, 0, 0.033)
for (let a of [0, PI / 2, -PI / 2]) {
  box(wheel, dark, 0.041, 0.125, 0.035, Math.sin(a) * 0.106, -Math.cos(a) * 0.106, 0, 0.017).rotation.z = a
  box(wheel, chrome, 0.02, 0.081, 0.007, Math.sin(a) * 0.108, -Math.cos(a) * 0.108, 0.018, 0.002).rotation.z =
    a
}
sign(wheel, 0, 0, 0.037, 0.052, -1)
box(car, k, 0.184, 0.094, 0.6, 0, 0.367, -0.049, 0.03)
const gear = group(car, 'Shifter', 0, 0.395, -0.186)
cyl(gear, silver, 0.013, 0.21, 0, 0.115, 0)
oval(gear, k, 0.036, 0.041, 0.036, 0, 0.221, 0)
box(car, chrome, 0.041, 0.003, 0.041, 0, 0.26, 0)
const belt = group(car, 'Seatbelt', 0.594, 1.171, 0.223)
box(belt, rubber, 0.049, 0.872, 0.024, 0, -0.433, 0, 0.005)
box(belt, chrome, 0.041, 0.04, 0.029, 0, -0.86, 0)
box(car, k, 0.284, 0.09, 0.047, 0, 1.341, -0.395, 0.023)
box(car, mirror, 0.268, 0.077, 0.011, 0, 1.341, -0.375, 0.005)
for (let i = 0; i < 2; i++) {
  const wiper = group(car, 'Wiper' + i, -0.088 + i * 0.526, 0.965, -0.806 + i * 0.04)
  box(wiper, k, 0.451, 0.011, 0.016, -0.189, 0.014, 0)
}
// Batch meshes by material within each articulated assembly to keep draw calls low.
function batch(obj) {
  let chunks = new Map()
  for (let child of [...obj.children]) {
    if (!child.isMesh) {
      batch(child)
      continue
    }
    child.updateMatrix()
    let g = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone()
    g.applyMatrix4(child.matrix)
    g.deleteAttribute('uv')
    if (!chunks.has(child.material)) chunks.set(child.material, [])
    chunks.get(child.material).push(g)
    obj.remove(child)
  }
  for (const [m, geos] of chunks) geo(obj, mergeVertices(mergeGeometries(geos), 0.00001), m)
}
batch(car)
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend?.()
  }
}
writeFileSync('public/alto.glb', new Uint8Array(await new GLTFExporter().parseAsync(car, { binary: true })))
