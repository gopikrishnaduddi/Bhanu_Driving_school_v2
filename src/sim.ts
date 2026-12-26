export type Quality = 'auto' | 'low' | 'medium' | 'high' | 'ultra'
export const levels: Quality[] = ['auto', 'low', 'medium', 'high', 'ultra']
export const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
export const paints = ['#f7f7f4', '#296d51', '#991c23', '#313b49', '#d0b474']
export const controls = {
  paint: 0,
  wheel: 0,
  lights: true,
  doors: false,
  interior: false,
  engine: false,
  gear: 0,
  belt: false,
  mirror: 0,
  signal: 0,
  horn: false,
  day: false,
  rain: false,
  wipers: false,
  zoom: 1,
}
export type Controls = typeof controls
export const sim = {
  ...controls,
  intro: reduce ? 15 : 0,
  playing: !reduce,
  mode: 'intro' as 'intro' | 'garage' | 'road' | 'off',
  start: 0,
  heading: -0.88,
  elevation: 0.27,
  pan: 0,
  pitch: 0,
  road: 0,
  velocity: 0,
  lesson: 0,
  ready: false,
  failed: false,
  activity: 0,
  rpm: 0,
  speed: 0,
  accelerate: false,
  look: 0,
  automatic: true,
  roadView: 0,
  introOn: true,
}
export function gpuLevel() {
  const info = navigator as Navigator & { deviceMemory?: number }
  const cpu = info.hardwareConcurrency ?? 4,
    mem = info.deviceMemory ?? 6
  if (cpu <= 2 || mem <= 2) return 1
  if (innerWidth < 800 || cpu <= 4 || mem <= 4) return 2
  return cpu >= 12 && mem >= 8 ? 4 : 3
}
export function can3d() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}
export const sat = (v: number) => Math.max(0, Math.min(1, v))
export function smooth(a: number, b: number, v: number) {
  const f = sat((v - a) / (b - a))
  return f * f * (3 - 2 * f)
}
export const activate = () => (sim.activity = performance.now())
