import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sim, reduce } from './sim'
const pi = Math.PI
const box = new T.BoxGeometry(),
  geom = new T.SphereGeometry(1, 8, 6)
function unit(
  root: T.Group,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
  round = false,
) {
  const o = new T.Mesh(round ? geom : box, new T.MeshBasicMaterial({ color }))
  o.scale.set(w, h, d)
  o.position.set(x, y, z)
  root.add(o)
  return o
}
function batch(p: T.Group) {
  const arr: T.BufferGeometry[] = []
  for (const obj of p.children.slice()) {
    if (!(obj instanceof T.Mesh)) continue
    obj.updateMatrix()
    const g = obj.geometry.clone().applyMatrix4(obj.matrix),
      c = obj.material.color,
      n = g.attributes.position.count
    g.setAttribute(
      'color',
      new T.Float32BufferAttribute(Array.from({ length: n }, () => c.toArray()).flat(), 3),
    )
    arr.push(g)
    obj.material.dispose()
    p.remove(obj)
  }
  p.add(new T.Mesh(mergeGeometries(arr), new T.MeshBasicMaterial({ vertexColors: true })))
}
export function lightMap() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 512
  const g = c.getContext('2d')!,
    grad = g.createRadialGradient(256, 256, 0, 256, 256, 255)
  grad.addColorStop(0, '#fff')
  grad.addColorStop(0.46, '#ffffffbb')
  grad.addColorStop(1, '#ffffff00')
  g.fillStyle = grad
  g.fillRect(0, 0, 512, 512)
  return new T.CanvasTexture(c)
}
// Context around the street. Repeat road furniture in world space as the car advances.
export function streets() {
  const root = new T.Group(),
    strip = new T.Group(),
    terrain = new T.Group()
  root.name = 'Avenue'
  let seed = 3
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const tar = new T.Mesh(
    new T.PlaneGeometry(180, 290),
    new T.ShaderMaterial({
      uniforms: { offset: { value: 0 }, day: { value: 0 } },
      vertexShader: `
 varying vec2 pos;
 void main(){pos=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
      fragmentShader: `
 uniform float offset; uniform float day;
 varying vec2 pos;
 float hash(vec2 p){return fract(sin(dot(p,vec2(79.21,17.675)))*44154.3);}
 void main(){
 vec2 v=vec2(pos.x,offset+pos.y);
 float k=hash(floor(v*vec2(15.,90.)));
 float s=abs(v.x)+k*.19;
 vec3 col=mix(vec3(.012,.023,.022),vec3(.21,.225,.23),day);
 col*=.83+.27*k;
 float beam=(.1+k)*(.5+.5*sin(v.y*.76))*(1.-day*.7);
 col+=beam*(exp(-abs(s-4.7)*2.)*vec3(.67,.38,.093)+exp(-abs(s-3.9)*1.7)*vec3(.03,.26,.14));
 if(abs(abs(v.x)-2.)<.05&&mod(v.y,6.)<2.6)col+=vec3(.25);
 if(abs(abs(v.x)-5.85)<.075)col+=vec3(.7,.44,.13);
 if(abs(v.x-1.3)<.033||abs(v.x-1.4)<.01)col+=vec3(.84,.57,.095);
 float haze=smoothstep(16.,85.,abs(pos.y));
 gl_FragColor=vec4(mix(col,mix(vec3(.022,.065,.061),vec3(.41,.58,.71),day),haze),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  tar.name = 'Asphalt'
  tar.material.name = 'streetFloor'
  tar.rotation.x = -pi / 2
  terrain.add(tar)
  const lights: T.Mesh[] = [],
    props: T.Group[] = []
  for (let s of [-1, 1]) {
    for (let i = -10; i < 8; i++) {
      const z = i * 9
      unit(strip, s * 7, 0.075, z, 2.2, 0.15, 9.1, '#354742')
      unit(strip, s * 6, 0.17, z, 0.23, 0.19, 9.1, '#967338')
      const h = 6 + rand() * 23,
        stone = rand() > 0.5 ? '#0a1c20' : '#132729'
      unit(strip, s * 13, h / 2, z, 8, h, 8.98, stone)
      for (let j = 0; j < 10; j++)
        unit(strip, s * 8.99, j * 1.14 + 0.7, z, 0.08, 0.43, 7.8, rand() > 0.63 ? '#bf9453' : '#164642')
      unit(strip, s * 8.94, 2.7, z, 0.11, 0.056, 8.95, i % 3 === 0 ? '#ffe4a6' : '#2bc592')
      unit(strip, s * 6.77, 2.8, z, 0.079, 5.6, 0.08, '#4f5b50')
      unit(strip, s * 5.86, 5.56, z, 1.9, 0.087, 0.1, '#4f5b50')
      unit(strip, s * 5.1, 5.49, z, 0.91, 0.075, 0.25, '#ffe9a9')
      if (i % 3 === 0) {
        unit(strip, s * 6.75, 2.9, z + 0.07, 0.4, 1.26, 0.18, '#101616')
        for (let k = 0; k < 3; k++)
          for (let j of [-1, 1]) {
            const l = unit(
              root,
              s * 6.75,
              3.27 - k * 0.37,
              z + 0.07 + 0.1 * j,
              0.131,
              0.131,
              0.045,
              '#ffcc22',
              true,
            )
            l.userData.id = k
            lights.push(l)
            strip.add(l)
          }
      }
      for (let k = 0; k < 4; k++)
        unit(strip, s * 8.93, h * 0.47, z - 3.6 + k * 2, 0.08, h * 0.98, 0.09, '#0e2420')
    }
  }
  // remove dynamic signals from the static batch
  for (const l of lights) strip.remove(l)
  batch(strip)
  strip.add(...lights)
  terrain.add(strip)
  root.add(terrain)
  for (let i = 0; i < 7; i++) {
    const p = new T.Group(),
      color = ['#c5af92', '#577075', '#95392d', '#bfc4bd'][i % 4]
    unit(p, 0, 0.546, 0, 1.52, 0.64, 3.46, color)
    unit(p, 0, 0.205, 0.01, 1.49, 0.18, 3.3, '#0c1112')
    unit(p, 0, 0.475, 1.74, 0.45, 0.138, 0.038, '#e0ddca')
    unit(p, 0, 0.504, -1.74, 0.77, 0.252, 0.038, '#15191a')
    unit(p, 0, 0.63, 1.747, 1.2, 0.04, 0.033, '#676969')
    unit(p, 0, 0.86, 1.71, 1.55, 0.06, 0.07, color)
    unit(p, 0, 1.07, 1.024, 1.32, 0.43, 0.26, '#172623').rotation.x = -0.45
    unit(p, 0, 1.07, -0.966, 1.32, 0.44, 0.26, '#172623').rotation.x = 0.54
    unit(p, 0, 1.04, 0.131, 1.41, 0.46, 0.11, color)
    unit(p, 0, 1.04, 0.19, 1.37, 0.46, 1.99, '#0e2121')
    unit(p, 0, 1.29, 0.21, 1.4, 0.085, 2, color)
    for (let s of [-1, 1]) {
      for (let z of [-1, 1]) unit(p, 0.67 * s, 0.279, z, 0.165, 0.288, 0.29, '#111314', true)
      unit(p, 0.54 * s, 0.698, 1.741, 0.39, 0.15, 0.04, '#fe2c19')
      unit(p, 0.51 * s, 0.686, -1.741, 0.42, 0.15, 0.04, '#fff6b9')
    }
    batch(p)
    root.add(p)
    props.push(p)
  }
  const people = Array.from({ length: 12 }, (_, i) => {
    const p = new T.Group()
    unit(p, 0, 1.57, 0, 0.115, 0.15, 0.13, '#946345', true)
    unit(p, 0, 1.66, 0, 0.12, 0.1, 0.137, '#151617', true)
    unit(p, 0, 1.13, 0, 0.191, 0.361, 0.124, ['#7b6753', '#267059', '#c98932', '#423854'][i % 4], true)
    batch(p)
    const legs = [1, -1].map((s) => {
      const joint = new T.Group()
      joint.position.set(s * 0.087, 0.87, 0)
      unit(joint, 0, -0.378, 0, 0.129, 0.798, 0.147, '#1a2a30')
      p.add(joint)
      return joint
    })
    const arms = [1, -1].map((s) => {
      const j = new T.Group()
      j.position.set(s * 0.198, 1.35, 0)
      unit(j, 0, -0.28, 0, 0.07, 0.55, 0.091, '#92664a')
      p.add(j)
      return j
    })
    root.add(p)
    return { p, legs, arms }
  })
  const marks = new T.Group()
  for (let j = 0; j < 4; j++) unit(marks, -2.68, 0.014, j * 5.6, 0.08, 0.011, 5.36, '#f6ca67')
  for (let j = 0; j < 5; j++) unit(marks, -4.17, 0.014, j * 5.6 - 2.8, 3, 0.012, 0.08, '#d6b57b')
  batch(marks)
  root.add(marks)
  return {
    root,
    update(t: number, distance: number) {
      if (reduce) t = 0
      strip.position.z = distance % 27
      tar.material.uniforms.offset.value = distance
      tar.material.uniforms.day.value = Number(sim.day)
      for (const l of lights) {
        const phase = t % 11,
          idx = phase < 5 ? 2 : phase < 6 ? 1 : 0
        ;(l.material as T.MeshBasicMaterial).color.set(
          l.userData.id === idx ? ['#fa2304', '#ffc725', '#10fc91'][idx] : '#262729',
        )
      }
      const park = sim.mode === 'road' && sim.lesson === 2
      marks.visible = park
      props.forEach((p, i) => {
        p.rotation.y = i % 2 ? 0 : pi
        p.position.set(i % 2 ? -4 : 4, 0, ((t * (i % 2 ? -6 : 7) + i * 16 + distance + 100000) % 100) - 76)
        if (park && i % 2) {
          p.rotation.y = 0
          p.position.z = (i === 1 ? -1 : (i - 1) / 2) * 5.6
        }
      })
      people.forEach(({ p, legs, arms }, i) => {
        p.position.set((i % 2 ? 1 : -1) * 7.35, 0, ((distance + t * 1.1 + 1000 + i * 12) % 100) - 67)
        legs.forEach((l, j) => {
          l.rotation.x = Math.sin(4 * t + i + pi * j) * 0.39
          arms[j].rotation.x = -l.rotation.x
        })
      })
    },
  }
}
