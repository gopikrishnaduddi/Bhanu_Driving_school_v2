import { useEffect, useState, useCallback, lazy, Suspense, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import Lenis from 'lenis'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { pref, save } from './strings'
import { Quality, levels, gpuLevel, sim, reduce } from './sim'
import { Hero } from './Hero'
import { About, Contact, Courses, Gallery } from './School'
import { Journey, Garage } from './Garage'
import { Header } from './ui'
import 'lenis/dist/lenis.css'
const Scene = lazy(() => import('./Scene'))
gsap.registerPlugin(ScrollTrigger)
const startQuality = pref('quality') as Quality
export default function App() {
  const { i18n } = useTranslation()
  const [quality, pick] = useState<Quality>(levels.includes(startQuality) ? startQuality : 'auto')
  const [power, adjust] = useState(gpuLevel)
  const [ready, loaded] = useState(false),
    [failed, fail] = useState(false),
    [enabled, enable] = useState(true)
  const [mount] = useState(() => {
    const n = document.createElement('div')
    n.className = 'renderer'
    return n
  })
  const lenis = useRef<Lenis | null>(null)
  const ok = useCallback(() => loaded(true), []),
    bad = useCallback(() => {
      sim.failed = true
      fail(true)
    }, [])
  const go = useCallback((id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    const y = id === 'home' || id === 'journey' ? 0 : document.querySelector('header')!.offsetHeight
    const top = el.getBoundingClientRect().top + scrollY - y
    if (!reduce && lenis.current && Math.abs(top - scrollY) < innerHeight * 2.2)
      lenis.current.scrollTo(top, { duration: 1.08, force: true })
    else if (lenis.current) lenis.current.scrollTo(top, { immediate: true, force: true })
    else window.scrollTo({ top, behavior: 'instant' })
  }, [])
  useEffect(() => {
    document.documentElement.lang = i18n.language
    requestAnimationFrame(() => ScrollTrigger.refresh())
  }, [i18n.language])
  useEffect(() => {
    if (!reduce) {
      const l = new Lenis({
        autoRaf: true,
        lerp: 0.112,
        smoothWheel: true,
        prevent: (n) => n.tagName === 'INPUT' || document.body.classList.contains('station'),
      })
      l.on('scroll', ScrollTrigger.update)
      lenis.current = l
      gsap.utils
        .toArray<HTMLElement>('.reveal')
        .forEach((el) =>
          gsap.fromTo(
            el,
            { y: 28 },
            {
              y: 0,
              duration: 0.87,
              ease: 'expo.out',
              scrollTrigger: { trigger: el, start: 'top 92%', once: true },
            },
          ),
        )
    }
    const click = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest('a[href^="#"]')
      if (!a || e.ctrlKey || e.metaKey) return
      e.preventDefault()
      const id = a.getAttribute('href')!.slice(1)
      if (location.hash !== '#' + id) history.pushState(null, '', '#' + id)
      go(id)
    }
    const hash = () => go(location.hash.slice(1) || 'home')
    if (location.hash) requestAnimationFrame(hash)
    document.addEventListener('click', click)
    window.addEventListener('popstate', hash)
    return () => {
      lenis.current?.destroy()
      document.removeEventListener('click', click)
      window.removeEventListener('popstate', hash)
    }
  }, [go])
  useEffect(() => {
    const home = document.getElementById('entryScene')!,
      car = document.getElementById('carScene')!,
      road = document.getElementById('roadScene')!
    const bar = document.getElementById('progressBar')!
    const visible = (el: HTMLElement) => {
      const b = el.getBoundingClientRect()
      return b.bottom > 1 && b.top < innerHeight - 1
    }
    let timer = 0,
      last = 0,
      frames = 0,
      old = true
    function tick(ms: number) {
      timer = requestAnimationFrame(tick)
      const above = visible(home),
        garage = visible(car),
        street = visible(road)
      if (sim.failed && !failed) fail(true)
      sim.introOn = above
      document.body.classList.toggle('garageVisible', garage)
      const isRoad =
        street &&
        (!garage || road.getBoundingClientRect().top < innerHeight * 0.5) &&
        !document.body.classList.contains('station')
      const next = isRoad ? road : garage ? car : home
      if (mount.parentElement !== next) {
        if (mount.parentElement === car && !failed) {
          // Preserve the last frame while the shared renderer enters the next scene.
          const still = car.querySelector('canvas.frozen') as HTMLCanvasElement | null
          const src = mount.querySelector('canvas')
          if (still && src && src.width && src.height) {
            still.width = src.width
            still.height = src.height
            still.getContext('2d')?.drawImage(src, 0, 0)
            still.hidden = false
          }
        }
        next.appendChild(mount)
        const cover = next.querySelector('canvas.frozen') as HTMLCanvasElement | null
        if (cover) cover.hidden = true
      }
      const s = sim.intro
      sim.mode = isRoad ? 'road' : garage ? 'garage' : above ? 'intro' : 'off'
      const active =
        !document.hidden && (!sim.ready || isRoad || garage || (above && s >= 5.84 && s <= 12.56))
      if (old !== active) {
        old = active
        enable(active)
      }
      mount.style.opacity = next !== home || (s >= 6 && s < 12.56) ? '1' : '0'
      if (ms - last > 1500) {
        const fps = (frames * 1000) / (ms - last)
        if (last && fps < 23 && active && sim.ready && quality === 'auto') adjust((x) => Math.max(1, x - 1))
        last = ms
        frames = 0
      }
      frames++
      bar.style.transform =
        'scaleX(' + scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight) + ')'
    }
    timer = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(timer)
  }, [mount, quality, failed])
  return (
    <>
      <Header
        quality={quality}
        level={power}
        choose={(q) => {
          pick(q)
          save('quality', q)
          if (q === 'auto') adjust(gpuLevel())
        }}
      />
      <main>
        <Hero go={go} />
        <About />
        <Courses />
        <Garage loaded={ready} failed={failed} />
        <Journey failed={failed} />
        <Gallery />
        <Contact />
      </main>
      {!failed &&
        createPortal(
          <Suspense fallback={null}>
            <Scene
              quality={quality === 'auto' ? power : levels.indexOf(quality)}
              onReady={ok}
              onFail={bad}
              enabled={enabled}
            />
          </Suspense>,
          mount,
        )}
    </>
  )
}
