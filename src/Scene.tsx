import { SoftwareRenderer } from './SoftwareRenderer'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { Component, ReactNode, Suspense, useEffect, useMemo, useRef } from 'react'
import * as T from 'three'
import { sim, reduce, paints, smooth, can3d } from './sim'
import { lightMap, streets } from './world'
const pi = Math.PI,
  damp = T.MathUtils.damp,
  lerp = T.MathUtils.lerp
function plate() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#e9e7db'
  g.fillRect(0, 0, 512, 128)
  g.fillStyle = '#0c1212'
  g.font = 'bold 65px sans-serif'
  g.textAlign = 'center'
  g.fillText('SRI BHANU', 256, 89)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
function buildCar(root: T.Group) {
  const o: Record<string, T.Object3D> = {},
    m: Record<string, T.MeshStandardMaterial> = {}
  root.traverse((n) => {
    if (n.name) o[n.name] = n
    if (n instanceof T.Mesh) {
      const a = n.material as T.MeshStandardMaterial
      m[a.name] = a
      a.envMapIntensity = a.name === 'Chrome' ? 2.6 : 1.1
      if (a.transparent) a.depthWrite = false
    }
  })
  const ink = plate()
  for (const [z, angle, y] of [
    [-1.838, pi, 0.509],
    [1.82, 0, 0.56],
  ]) {
    const label = new T.Mesh(new T.PlaneGeometry(0.446, 0.106), new T.MeshBasicMaterial({ map: ink }))
    label.position.set(0, y, z)
    label.rotation.y = angle
    root.add(label)
  }
  const map = lightMap()
  const glows = [-1, 1].map((s) => {
    const flare = new T.Sprite(
      new T.SpriteMaterial({
        map,
        color: '#ffedc5',
        opacity: 0.48,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    flare.position.set(s * 0.46, 0.718, -1.85)
    flare.scale.set(0.78, 0.47, 1)
    root.add(flare)
    const beam = new T.Mesh(
      new T.PlaneGeometry(1.6, 4),
      new T.MeshBasicMaterial({
        map,
        color: '#ffdd9f',
        transparent: true,
        opacity: 0.36,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    beam.rotation.x = -pi / 2
    beam.position.set(s * 0.68, 0.017, -3.28)
    root.add(beam)
    return { flare, beam }
  })
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3.22, 6.01),
    new T.MeshBasicMaterial({ map, color: 'black', transparent: true, opacity: 0.97, depthWrite: false }),
  )
  shadow.rotation.x = -pi / 2
  shadow.position.y = 0.012
  root.add(shadow)
  const normal = new T.Group()
  normal.add(root)
  // The glTF root is a fixed local frame. Keep wheels against the road during suspension travel.
  const springs = [o.FrontR, o.FrontL, o.RearR, o.RearL]
  return { o, m, glows, root, normal, springs }
}
type Point = [number, number, number]
const vec = (...v: Point) => new T.Vector3(...v)
const entry = new T.CatmullRomCurve3(
  [
    [3.19, 1.46, -3.9],
    [3.25, 1.39, -1.17],
    [2.55, 1.39, 0.57],
    [1.61, 1.38, 0.57],
    [1.16, 1.29, 0.23],
    [0.802, 1.214, 0.044],
    [0.519, 1.168, 0.028],
    [0.341, 1.157, 0.088],
  ].map((p) => vec(...(p as Point))),
)
const look = new T.CatmullRomCurve3(
  [
    [0, 0.755, 0],
    [0.34, 0.792, -0.166],
    [0.6, 0.859, -0.116],
    [0.435, 0.812, -0.157],
    [0.34, 0.874, -0.31],
    [0.26, 0.909, -0.457],
    [0.263, 0.986, -0.656],
    [0.34, 1.001, -0.75],
  ].map((p) => vec(...(p as Point))),
)
function Setup({ quality, onReady }: { quality: number; onReady: () => void }) {
  const model = useGLTF('/alto.glb')
  const car = useMemo(() => buildCar(model.scene.clone(true)), [model])
  const [wet, day] = useLoader(T.TextureLoader, ['/images/metro.jpg', '/images/day.jpg'])
  const env = useMemo(
    () =>
      [wet, day].map((t) => {
        const a = t.clone()
        a.colorSpace = T.SRGBColorSpace
        a.mapping = T.EquirectangularReflectionMapping
        a.needsUpdate = true
        return a
      }),
    [wet, day],
  )
  const strip = useMemo(() => streets(), [])
  const { gl, scene } = useThree()
  const key = useRef<T.DirectionalLight>(null!),
    rim = useRef<T.DirectionalLight>(null!),
    fill = useRef<T.HemisphereLight>(null!)
  const motion = useMemo(
    () => ({
      time: 0,
      doors: 0,
      lastRoad: 0,
      turn: 0,
      spring: 0,
      travel: 0,
      theta: -0.88,
      alt: 0.27,
      view: 0,
      zoom: 1,
      loaded: false,
      previous: '',
      park: 0,
    }),
    [],
  )
  useEffect(() => {
    const lost = (e: Event) => {
      e.preventDefault()
      sim.failed = true
    }
    const dom = gl.domElement
    dom.addEventListener('webglcontextlost', lost)
    return () => dom.removeEventListener('webglcontextlost', lost)
  }, [gl])
  useFrame(({ camera, size, clock }, dt) => {
    const a = motion,
      sec = clock.elapsedTime,
      cam = camera as T.PerspectiveCamera
    if (sim.mode === 'off' && a.loaded) return
    const { m, o, root, normal, glows, springs } = car
    const intro = sim.mode === 'intro',
      road = sim.mode === 'road',
      garage = sim.mode === 'garage',
      t = sim.intro
    if (intro && (t < 5.9 || t > 12.46) && a.loaded) return
    dt = Math.min(0.1, dt)
    a.time += dt
    const v = a.time,
      stageChanged = sim.mode !== a.previous
    if (stageChanged) {
      a.previous = sim.mode
      a.lastRoad = sim.road
      a.doors = 0
      a.view = 0
      a.park = 0
      a.turn = 0
    }
    const daylight = !intro && sim.day
    scene.environment = env[+daylight]
    fill.current.intensity = daylight ? 2.15 : 1.29
    key.current.intensity = daylight ? 3.6 : 2.02
    rim.current.intensity = daylight ? 1.6 : 2.8
    const isDriving = garage && sim.engine && sim.gear !== 0 && !sim.doors,
      inside = garage && sim.interior
    const street = road || isDriving || (garage && Math.abs(sim.speed) > 1)
    const spd = sim.gear < 0 ? -9 : sim.gear * 8
    const target = sim.engine ? (isDriving ? spd * (sim.accelerate ? 1.87 : 1) : 0) : 0
    sim.speed = damp(sim.speed, garage ? target : 0, 3, dt)
    sim.rpm = damp(
      sim.rpm,
      sim.engine ? 790 + (Math.abs(sim.speed) * 83) / Math.max(1, sim.gear) + (sim.accelerate ? 2570 : 0) : 0,
      5,
      dt,
    )
    const d = road ? sim.road - a.lastRoad : (sim.speed / 3.6) * dt
    a.lastRoad = sim.road
    if (!intro) a.travel += d
    a.park = damp(a.park, road && sim.lesson === 2 ? 1 : 0, 2.7, dt)
    const parking = a.park
    strip.root.visible = street
    if (street) strip.update(v, a.travel)
    normal.position.set(parking * -3.91, 0, 0)
    normal.rotation.y = -Math.sin(parking * pi) * 0.57
    a.spring = damp(
      a.spring,
      street ? Math.sin(a.travel * 1.19) * 0.006 + Math.sin(a.travel * 3.41) * 0.002 : 0,
      9,
      dt,
    )
    root.position.y = a.spring
    a.turn = damp(
      a.turn,
      garage ? sim.wheel : road ? 0.11 * Math.sin(a.travel / 9) + Math.sin(parking * pi * 2) * 0.8 : 0,
      8,
      dt,
    )
    for (let i = 0; i < 4; i++) {
      springs[i].position.y = 0.285 - a.spring
      if (i < 2) springs[i].rotation.y = -a.turn * 0.52
      o['Wheel' + springs[i].name].rotation.x = -a.travel / 0.285
    }
    o.Steering.rotation.set(-0.277, 0, -a.turn * 3.86)
    let opening = garage && sim.doors ? 1 : 0
    if (intro) opening = smooth(7.7, 9.2, t) * (1 - smooth(10.95, 11.87, t))
    a.doors = intro ? opening : damp(a.doors, opening, 5, dt)
    o.DriverDoor.rotation.y = a.doors * 1.21
    o.PassengerDoor.rotation.y = garage ? -a.doors * 1.14 : 0
    o.MirrorR.rotation.y = damp(o.MirrorR.rotation.y, garage ? sim.mirror * 0.84 : 0, 6, dt)
    o.MirrorL.rotation.y = -o.MirrorR.rotation.y
    o.Seatbelt.rotation.z = damp(o.Seatbelt.rotation.z, garage && sim.belt ? -0.58 : 0, 8, dt)
    o.Seatbelt.rotation.x = damp(o.Seatbelt.rotation.x, garage && sim.belt ? 0.31 : 0, 8, dt)
    o.Shifter.rotation.x = damp(
      o.Shifter.rotation.x,
      garage && sim.gear ? (sim.gear % 2 ? -0.231 : 0.231) : 0,
      10,
      dt,
    )
    o.Shifter.rotation.z = damp(
      o.Shifter.rotation.z,
      garage && sim.gear ? (sim.gear < 0 ? -0.3 : sim.gear < 3 ? 0.23 : sim.gear > 4 ? -0.23 : 0) : 0,
      10,
      dt,
    )
    const w =
      (garage && sim.wipers) || intro || (road && sim.rain)
        ? (1 - Math.cos((intro ? t : v) * 4.62)) * 0.57
        : 0
    for (let i = 0; i < 2; i++) {
      const item = o['Wiper' + i]
      item.rotation.order = 'XZY'
      item.rotation.x = 0.896
      item.rotation.z = -w
    }
    o.Tach.rotation.z = 2.1 - (garage ? sim.rpm / 1650 : 1.65)
    o.Speed.rotation.z = 2.1 - (garage ? Math.abs(sim.speed) / 42 : 1.19)
    const lamps = intro || sim.lights,
      blink = sec % 1 < 0.52
    m.Pearl.color.set(paints[intro ? 0 : sim.paint])
    m.Headlight.emissiveIntensity = lamps ? 2.3 : 0
    m.Headlight.color.set(lamps ? '#ffefcd' : '#69685f')
    m.Brakes.emissiveIntensity = street ? 1.86 : 0.68
    m.Dashboard.emissiveIntensity = intro || road || sim.engine ? 1.65 : 0.41
    m.Left.emissive.set(blink && garage && [1, 3].includes(sim.signal) ? '#ff8401' : 'black')
    m.Right.emissive.set(blink && garage && [2, 3].includes(sim.signal) ? '#ff8401' : 'black')
    m.Windshield.opacity = inside || (intro && t > 9.4) ? 0.08 : 0.49
    for (const { flare, beam } of glows) {
      flare.visible = beam.visible = lamps && !daylight && !inside && quality > 1 && (!intro || t < 8.32)
      flare.material.opacity = 0.47 + (sim.horn ? 0.39 : 0)
    }
    const ratio = size.width / size.height,
      pad = Math.max(1, 1.39 / ratio),
      mobile = ratio < 1
    let pos = vec(0, 0, 0),
      targetPos = vec(0, 0.745, 0),
      fov = 36
    if (intro) {
      const r = smooth(6, 11.65, t)
      entry.getPoint(r, pos)
      look.getPoint(r, targetPos)
      const extra = 1 + (pad - 1) * (1 - smooth(7.15, 9.4, t))
      pos.x *= extra
      pos.z *= extra
      fov = lerp(34, 82, smooth(7, 11.3, t))
    } else if (road) {
      const dist = 5.6 * (mobile ? 1.43 : 1),
        side = mobile ? 0 : 1.32
      fov = mobile ? 58 : 48
      const phase = sim.roadView
      if (phase === 1) {
        pos.set(0.346 - 3.91 * parking, 1.127, 0.101)
        targetPos.set(0.3 - 3.91 * parking, 0.934, -0.95)
        fov = 84
      } else if (phase === 2) {
        pos.set(0.15 - 3.91 * parking, 9.74, 4.32)
        targetPos.set(0.15 - 3.91 * parking, 0.06, -1.13)
        fov = 58
      } else {
        const sway = reduce ? 0 : Math.sin(a.travel * 0.05) * 0.58
        pos.set(lerp(-1.42 + sway, -3.86, parking), lerp(2.18, 10.8, parking), lerp(dist, 4.65, parking))
        targetPos.set(lerp(-side, -3.86 - side, parking), mobile ? 1.035 : 0.34, -0.7)
      }
    } else {
      const theta =
        sim.heading + (sim.automatic && !reduce && !inside && !isDriving ? 0.17 * Math.sin(v * 0.54) : 0)
      a.theta = damp(a.theta, theta, 11, dt)
      a.alt = damp(a.alt, sim.elevation, 10, dt)
      a.zoom = damp(a.zoom, sim.zoom, 10, dt)
      const radius = (mobile ? 4.6 : 5.16) * Math.max(1, 1.29 / ratio) * a.zoom
      pos.set(
        Math.sin(a.theta) * radius * Math.cos(a.alt),
        0.68 + radius * Math.sin(a.alt),
        -Math.cos(a.theta) * radius * Math.cos(a.alt),
      )
      fov = mobile ? 42 : 34
      a.view = damp(a.view, inside ? 1 : 0, 9, dt)
      if (a.view > 0.001) {
        pos.lerp(vec(0.338, 1.135, 0.096), a.view)
        targetPos.lerp(vec(0.319 + Math.sin(sim.pan), 0.803 + sim.pitch, 0.068 - Math.cos(sim.pan)), a.view)
        fov = lerp(fov, mobile ? 94 : 78, a.view)
      }
    }
    cam.position.copy(pos)
    cam.lookAt(targetPos)
    cam.fov = fov
    cam.updateProjectionMatrix()
    if (!a.loaded) {
      a.loaded = true
      sim.ready = true
      onReady()
    }
  })
  return (
    <>
      <hemisphereLight ref={fill} args={['#d4f8ff', '#71695c', 1.6]} />
      <directionalLight color="#fff2df" position={[-3, 6, -4]} ref={key} />
      <directionalLight color="#d7ffeb" position={[5, 3, 5]} ref={rim} />
      <directionalLight color="#ffd195" intensity={0.81} position={[3, 2, -5]} />
      <primitive object={car.normal} dispose={null} />
      <primitive object={strip.root} />
    </>
  )
}
class Guard extends Component<{ children: ReactNode; fallback: () => void }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() {
    return { bad: true }
  }
  componentDidCatch() {
    this.props.fallback()
  }
  render() {
    return this.state.bad ? null : this.props.children
  }
}
export default function Scene({
  quality,
  enabled,
  onReady,
  onFail,
}: {
  quality: number
  enabled: boolean
  onReady: () => void
  onFail: () => void
}) {
  const gpu = useMemo(can3d, [])
  return (
    <Guard fallback={onFail}>
      <Canvas
        gl={
          gpu
            ? {
                alpha: true,
                preserveDrawingBuffer: true,
                antialias: quality > 1,
                powerPreference: 'high-performance',
                toneMapping: T.ACESFilmicToneMapping,
              }
            : (props) => new SoftwareRenderer(props.canvas as HTMLCanvasElement) as unknown as T.WebGLRenderer
        }
        camera={{ fov: 36, near: 0.012, far: 170 }}
        dpr={Math.min(Math.max(window.devicePixelRatio, 1.5), [1, 0.78, 1, 1.35, 2][quality])}
        frameloop={enabled ? 'always' : 'never'}
        resize={{ scroll: false, debounce: 0 }}
      >
        <Suspense fallback={null}>
          <Setup quality={quality} onReady={onReady} />
        </Suspense>
      </Canvas>
    </Guard>
  )
}
