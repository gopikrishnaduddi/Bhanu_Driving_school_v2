import * as T from 'three'
import { sim } from './sim'
// Compact depth-buffer renderer for browsers with a disabled WebGL context.
// It takes the same Three.js camera, articulated meshes and lighting state as the GPU path.
const byte = (f: number) => Math.min(255, Math.max(f, 0))
const mvp = new T.Matrix4(),
  nrm = new T.Matrix3(),
  view = new T.Matrix4(),
  tmp = new T.Vector3()
const srgb = new T.Color()
const PI = Math.PI
type Surface = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
export class SoftwareRenderer {
  domElement: HTMLCanvasElement
  private g: CanvasRenderingContext2D
  private img!: ImageData
  private color!: Uint32Array
  private depth!: Float32Array
  private w = 1
  private h = 1
  private dpr = 1
  private projected = new Float32Array(256 * 1024)
  private now = 0
  private lastMode = ''
  private front: T.Vector3[] = []
  private decal?: Uint8ClampedArray
  constructor(el: HTMLCanvasElement) {
    this.domElement = el
    this.g = el.getContext('2d', { alpha: true })!
  }
  setPixelRatio(n: number) {
    this.dpr = n
  }
  setSize(w: number, h: number) {
    const scale = Math.min(1.6, Math.max(w < 700 ? 1.15 : 0.91, this.dpr), Math.sqrt(1090000 / (w * h)))
    this.w = Math.max(1, Math.round(w * scale))
    this.h = Math.max(1, Math.round(h * scale))
    this.domElement.width = this.w
    this.domElement.height = this.h
    this.domElement.style.width = '100%'
    this.domElement.style.height = '100%'
    this.img = this.g.createImageData(this.w, this.h)
    this.color = new Uint32Array(this.img.data.buffer)
    this.depth = new Float32Array(this.w * this.h)
    this.now = 0
  }
  render(scene: T.Scene, camera: T.PerspectiveCamera) {
    if (!this.img || !sim.ready || sim.mode === 'off') return
    const now = performance.now()
    if (now - this.now < 33 && this.lastMode === sim.mode) return
    this.now = now
    this.lastMode = sim.mode
    scene.updateMatrixWorld()
    camera.updateMatrixWorld()
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.depth.fill(0)
    this.color.fill(0)
    const road = scene.getObjectByName('Avenue')
    if (road?.visible) {
      const mat = (road.getObjectByName('Asphalt') as T.Mesh).material as T.ShaderMaterial
      this.floor(camera, mat.uniforms.offset.value)
    }
    const translucent: Surface[] = []
    this.front = []
    scene.traverseVisible((item) => {
      if (item instanceof T.Sprite) {
        const v = tmp.setFromMatrixPosition(item.matrixWorld).project(camera)
        if (v.z < 1 && v.z > 0) this.front.push(v.clone())
      }
      if (!(item instanceof T.Mesh)) return
      const m = item.material as T.MeshStandardMaterial
      if (m.transparent) translucent.push(item as Surface)
      else if (m.name !== 'streetFloor') this.draw(item as Surface, camera)
    })
    for (const mesh of translucent) this.draw(mesh, camera)
    this.g.putImageData(this.img, 0, 0)
    for (const v of this.front) {
      const x = Math.round(((v.x + 1) * this.w) / 2),
        y = Math.round(((1 - v.y) * this.h) / 2)
      const at = this.depth[y * this.w + x]
      if (!at || at > (1 - v.z) / 0.024 + 0.023) continue
      const r = this.h * (sim.horn ? 0.21 : 0.135)
      const grad = this.g.createRadialGradient(x, y, 0, x, y, r)
      grad.addColorStop(0, '#fffadcce')
      grad.addColorStop(0.34, '#ffd69946')
      grad.addColorStop(1, '#ffa45100')
      this.g.fillStyle = grad
      this.g.fillRect(x - r, y - r, r * 2, r * 2)
    }
  }
  // Intersect camera rays with the asphalt. The normal geometry pass writes the
  // curb, signals, traffic, parking bays and buildings back into this depth buffer.
  private floor(cam: T.PerspectiveCamera, offset: number) {
    const W = this.w,
      H = this.h,
      rot = cam.matrixWorld.elements,
      K = (2 * Math.tan((cam.fov * PI) / 360)) / H
    const ax = K * rot[0],
      az = K * rot[2],
      eye = cam.position,
      day = sim.day
    for (let y = 0; y < H; y++) {
      const py = (H * 0.5 - y) * K
      const invZ = (rot[9] - rot[5] * py) / eye.y
      if (invZ < 0.013) continue
      const dist = 1 / invZ,
        fade = Math.min(1, Math.max(0, (dist - 16) / 55))
      const stepX = ax * dist,
        stepZ = az * dist
      const sx = eye.x + (rot[4] * py - rot[8]) * dist - stepX * W * 0.5
      const sz = eye.z + (rot[6] * py - rot[10]) * dist - stepZ * W * 0.5 + offset
      for (let x = 0; x < W; x++) {
        const idx = y * W + x
        const xw = sx + x * stepX,
          zw = sz + x * stepZ
        const a = Math.abs(xw),
          s = (Math.imul(Math.floor(xw * 27), 15487) ^ Math.imul(Math.floor(zw * 86), 75653)) & 255
        const d = day ? 98 : 20,
          albedo = d + (s / 255 - 0.52) * 14
        let r = albedo + fade * 33,
          g = albedo + 10 + fade * 50,
          b = albedo + 11 + fade * 44
        if (!day && a > 2.4 && a < 6) {
          const gl = Math.max(0, 1 - Math.abs(a - 4.74)) * Math.abs((zw % 9) / 9 - 0.5) * (20 + s * 0.91)
          const em = Math.max(0, 1 - Math.abs(a - 3.72) * 2) * (11 + s * 0.23)
          r += gl
          g += gl * 0.74 + em
          b += em * 0.54 + gl * 0.12
        }
        if (Math.abs(a - 2) < 0.05 && Math.abs(zw % 6) < 2.6) {
          r += 90
          g += 85
          b += 75
        }
        if (Math.abs(xw - 1.32) < 0.04 || Math.abs(a - 5.89) < 0.045) {
          r = 210
          g = 169
          b = 76
        }
        this.color[idx] = 0xff000000 | (b << 16) | (g << 8) | r
        this.depth[idx] = invZ
      }
    }
  }
  private draw(obj: Surface, cam: T.PerspectiveCamera) {
    const g = obj.geometry,
      m = obj.material,
      name = m.name,
      geometry = g.attributes.position.array,
      normal = g.attributes.normal.array,
      vs = g.attributes.color?.array
    const ids = g.index?.array
    if (!ids) return
    const uv = g.attributes.uv?.array
    const shade = m.transparent && m.map,
      brand = !m.transparent && !!m.map
    if (brand && !this.decal)
      this.decal = (m.map!.image as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, 512, 128).data
    const W = this.w,
      H = this.h
    const env =
      name === 'Pearl' ||
      name === 'Alloy' ||
      name === 'Mirror' ||
      name === 'Chrome' ||
      name === 'Windshield' ||
      name === 'Glass'
    const glass = name === 'Windshield' || name === 'Glass'
    const metal = name === 'Chrome' || name === 'Mirror' || name === 'Alloy'
    const basic = !m.isMeshStandardMaterial
    const mc = srgb.copy(m.color).convertLinearToSRGB()
    const red = mc.r * 255,
      green = mc.g * 255,
      blue = mc.b * 255
    const e = m.emissive,
      em = e ? e.r + e.g + e.b : 0
    const er = e ? e.r * 220 * m.emissiveIntensity : 0,
      eg = e ? e.g * 220 * m.emissiveIntensity : 0,
      eb = e ? e.b * 220 * m.emissiveIntensity : 0
    const col = this.color,
      depth = this.depth
    const mat = mvp.multiplyMatrices(view, obj.matrixWorld).elements
    const nx = nrm.getNormalMatrix(obj.matrixWorld).elements
    const mw = obj.matrixWorld.elements
    if (this.projected.length < geometry.length * 2) this.projected = new Float32Array(geometry.length * 2)
    const p = this.projected
    let any = false
    for (let i = 0, j = 0; i < geometry.length; i += 3, j += 6) {
      const x = geometry[i],
        y = geometry[i + 1],
        z = geometry[i + 2]
      const w = mat[3] * x + mat[7] * y + mat[11] * z + mat[15]
      if (w < 0.013 || w > 135) {
        p[j + 2] = 0
        continue
      }
      any = true
      const f = 1 / w
      p[j] = (1 + (mat[0] * x + mat[4] * y + mat[8] * z + mat[12]) * f) * W * 0.5
      p[j + 1] = (1 - (mat[1] * x + mat[5] * y + mat[9] * z + mat[13]) * f) * H * 0.5
      p[j + 2] = f
      if ((shade || brand) && uv) {
        p[j + 3] = uv[(i / 3) * 2]
        p[j + 4] = uv[(i / 3) * 2 + 1]
        p[j + 5] = 0
        continue
      }
      if (basic) {
        p[j + 3] = vs ? Math.sqrt(vs[i]) * 255 : red
        p[j + 4] = vs ? Math.sqrt(vs[i + 1]) * 255 : green
        p[j + 5] = vs ? Math.sqrt(vs[i + 2]) * 255 : blue
        continue
      }
      let a = normal[i],
        b = normal[i + 1],
        c = normal[i + 2]
      let l = nx[0] * a + nx[3] * b + nx[6] * c,
        h = nx[1] * a + nx[4] * b + nx[7] * c,
        t = nx[2] * a + nx[5] * b + nx[8] * c
      let dx = cam.position.x - (mw[0] * x + mw[4] * y + mw[8] * z + mw[12]),
        dy = cam.position.y - (mw[1] * x + mw[5] * y + mw[9] * z + mw[13]),
        dz = cam.position.z - (mw[2] * x + mw[6] * y + mw[10] * z + mw[14])
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz)
      dx *= inv
      dy *= inv
      dz *= inv
      let facing = l * dx + h * dy + t * dz
      if (facing < 0) {
        facing = -facing
        l = -l
        h = -h
        t = -t
      }
      const rim = 1 - Math.min(1, facing),
        ry = 2 * facing * h - dy
      const bounce = 0.22 * Math.max(0, l * 0.8 - t * 0.6)
      const diffuse =
        0.49 + 0.43 * Math.max(0, h * 0.72 - l * 0.43 - t * 0.52) + 0.16 * h + bounce + (sim.day ? 0.12 : 0)
      const v = env ? (metal ? 0.57 + 0.37 * Math.sin(ry * 5) : 0.93) : 1
      const strip = env
        ? Math.max(0, 1 - Math.abs(ry - 0.28) * 10) * 0.19 +
          Math.max(0, 1 - Math.abs(ry + 0.41) * 18) * 0.23 +
          rim * rim * 0.37
        : 0.029 * rim
      const spec = strip * (metal ? 320 : glass ? 120 : 205)
      const channel = env && !sim.day ? Math.max(0, 1 - Math.abs(ry - 0.088) * 13) * 0.2 : 0
      const attenuation = em && name === 'Dashboard' ? 0.37 : 1
      p[j + 3] = byte(red * diffuse * v * attenuation + er + spec)
      p[j + 4] = byte(green * (diffuse + 0.02) * v * attenuation + eg + spec + channel * 240)
      p[j + 5] = byte(blue * diffuse * v * attenuation + eb + spec * 0.88 + channel * 131)
    }
    if (!any) return
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i] * 6,
        b = ids[i + 1] * 6,
        c = ids[i + 2] * 6
      const az = p[a + 2],
        bz = p[b + 2],
        cz = p[c + 2]
      if (!(az * bz * cz)) continue
      const ax = p[a],
        ay = p[a + 1],
        bx = p[b],
        by = p[b + 1],
        cx = p[c],
        cy = p[c + 1]
      let l = Math.max(0, Math.ceil(Math.min(ax, bx, cx))),
        r = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx)))
      if (l > r) continue
      let u = Math.max(0, Math.ceil(Math.min(ay, by, cy))),
        d = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)))
      if (u > d) continue
      const d1 = by - cy,
        d2 = cx - bx,
        d3 = cy - ay,
        d4 = ax - cx,
        area = d1 * d4 - d2 * d3
      if (Math.abs(area) < 0.02) continue
      const k = 1 / area,
        A = d1 * k,
        B = d2 * k,
        C = d3 * k,
        D = d4 * k
      for (let y = u; y <= d; y++) {
        let lo = l,
          hi = r
        const g1 = B * (y - cy) - A * cx,
          g2 = D * (y - cy) - C * cx,
          g3 = 1 - g1 - g2
        if (A > 0) lo = Math.max(lo, Math.ceil(-g1 / A))
        else if (A < 0) hi = Math.min(hi, Math.floor(-g1 / A))
        else if (g1 < 0) continue
        if (C > 0) lo = Math.max(lo, Math.ceil(-g2 / C))
        else if (C < 0) hi = Math.min(hi, Math.floor(-g2 / C))
        else if (g2 < 0) continue
        const F = -A - C
        if (F > 0) lo = Math.max(lo, Math.ceil(-g3 / F))
        else if (F < 0) hi = Math.min(hi, Math.floor(-g3 / F))
        else if (g3 < 0) continue
        for (let x = lo; x <= hi; x++) {
          const loc = y * W + x
          const a1 = A * x + g1,
            b1 = C * x + g2,
            c1 = 1 - a1 - b1
          const z = az * a1 + bz * b1 + cz * c1
          if (z <= depth[loc]) continue
          let rc = p[a + 3] * a1 + p[b + 3] * b1 + p[c + 3] * c1,
            gc = p[a + 4] * a1 + p[b + 4] * b1 + p[c + 4] * c1,
            bc = p[a + 5] * a1 + p[b + 5] * b1 + p[c + 5] * c1
          let opacity = m.opacity
          if (shade || brand) {
            const U = (p[a + 3] * a1 * az + p[b + 3] * b1 * bz + p[c + 3] * c1 * cz) / z,
              V = (p[a + 4] * a1 * az + p[b + 4] * b1 * bz + p[c + 4] * c1 * cz) / z
            if (shade) {
              const r2 = (U - 0.5) ** 2 + (V - 0.5) ** 2
              if (r2 > 0.25) continue
              opacity *= Math.min(1, (0.25 - r2) * 5.7)
              rc = red
              gc = green
              bc = blue
            } else {
              rc =
                gc =
                bc =
                  this.decal![(Math.min(127, Math.floor((1 - V) * 128)) * 512 + Math.floor(U * 512)) * 4]
            }
          }
          if (opacity < 1) {
            const under = col[loc],
              mix = ((1 - opacity) * (under >>> 24)) / 255
            const alpha = opacity + mix
            rc = (rc * opacity + (under & 255) * mix) / alpha
            gc = (gc * opacity + ((under >> 8) & 255) * mix) / alpha
            bc = (bc * opacity + ((under >> 16) & 255) * mix) / alpha
            opacity = alpha
          }
          col[loc] = ((opacity * 255) << 24) | (bc << 16) | (gc << 8) | (rc | 0)
          depth[loc] = z
        }
      }
    }
  }
}
