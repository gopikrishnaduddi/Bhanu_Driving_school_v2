import { useTranslation } from 'react-i18next'
import { useEffect, useRef, useState } from 'react'
import {
  Pause,
  Play,
  SkipForward,
  RotateCcw,
  Box,
  Power,
  CalendarDays,
  Timer,
  UserRound,
  MapPin,
  Mouse,
  ChevronsDown,
} from 'lucide-react'
import { sim, smooth, reduce } from './sim'
import { gsap } from 'gsap'
function stamp(t: number) {
  return '0:' + String(Math.floor(t)).padStart(2, '0')
}
export function Hero({ go }: { go: (id: string) => void }) {
  const { t } = useTranslation()
  const entry = useRef<HTMLElement>(null!),
    progress = useRef<HTMLInputElement>(null!),
    clock = useRef<HTMLTimeElement>(null!)
  const [playing, setPlay] = useState(sim.playing),
    [done, setDone] = useState(sim.intro === 15),
    [running, launch] = useState(false)
  const live = useRef({ run: false, skip: false })
  function jump(value: number) {
    sim.intro = value
    setDone(value >= 15)
    if (value >= 15) sim.playing = false
    setPlay(sim.playing)
  }
  function play() {
    if (sim.intro >= 15) {
      sim.intro = 0
      setDone(false)
    }
    sim.playing = !sim.playing
    setPlay(sim.playing)
  }
  useEffect(() => {
    const el = entry.current,
      style = el.style
    let frame = 0,
      prev = performance.now()
    function tick(now: number) {
      const dt = Math.min(0.275, (now - prev) / 1000)
      prev = now
      frame = requestAnimationFrame(tick)
      if (document.hidden || !sim.introOn) return
      if (sim.playing && sim.intro < 15)
        sim.intro = Math.min(sim.intro + dt * (live.current.run ? 2.25 : 1), 15)
      const v = sim.intro
      if (sim.playing && v >= 15) jump(15)
      const native = sim.ready && !sim.failed
      let photo = 1 - smooth(6, 6.74, v),
        drive = smooth(11.62, 12.54, v)
      const inDoor = native ? 0 : smooth(7.4, 8.33, v) * (1 - smooth(11.43, 12.43, v))
      if (!native && v > 6) photo = 1 - smooth(7.4, 8.33, v)
      const copy = 1 - smooth(6.1, 6.74, v) * (1 - smooth(11.85, 12.66, v))
      style.setProperty('--logo', String(reduce ? 0 : 1 - smooth(0.71, 1.34, v)))
      style.setProperty('--lift', String(smooth(0, 1.32, v)))
      style.setProperty('--ext', String(photo))
      style.setProperty('--seat', String(drive))
      style.setProperty('--door', String(inDoor))
      style.setProperty('--copy', String(copy))
      style.setProperty('--dimmer', String(smooth(11.6, 14.15, v)))
      style.setProperty('--turn', String(smooth(12.66, 13.28, v) * (1 - smooth(13.28, 14.38, v))))
      el.classList.toggle('within', v > 11.7)
      el.classList.toggle('cut', copy < 0.51)
      el.classList.toggle('inMotion', sim.playing)
      el.classList.toggle('sweep', v > 12.5 && v < 14.47)
      if (progress.current) {
        progress.current.value = String(v)
        progress.current.style.setProperty('--pc', (v / 15) * 100 + '%')
      }
      if (clock.current) clock.current.textContent = stamp(v)
      if (live.current.run && v >= 15 && !live.current.skip) {
        live.current.skip = true
        sim.start = performance.now()
        sim.engine = true
        gsap.to(el, {
          duration: reduce ? 0 : 0.75,
          '--burst': 1,
          ease: 'power2.out',
          onComplete: () => {
            if (window.scrollY < innerHeight * 0.65) go('about')
            gsap.to(el, { duration: 1, '--burst': 0 })
            launch(false)
            live.current = { run: false, skip: false }
          },
        })
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [go])
  function start() {
    if (live.current.run) return
    launch(true)
    live.current.run = true
    sim.playing = true
    setPlay(true)
    if (reduce) sim.intro = 15
    else if (sim.intro < 5.92) sim.intro = 5.92
  }
  return (
    <section id="home" className="hero" ref={entry}>
      <div className="cinema">
        <div className="street sceneHost" id="entryScene" />
        <div className="exterior take" />
        <div className="doorway take" />
        <div className="seat take">
          <div className="needle" />
          <div className="turnGlow" />
        </div>
        <div className="heroShade" />
        <div className="streaks" />
      </div>
      <div className="wrap heroInner">
        <div className="heroCopy">
          <div className="locator">
            <MapPin size={16} />
            {t('where')}
          </div>
          <h1>
            {t('drive')}
            <br />
            <span>
              {t('confidence')}
              <em>.</em>
            </span>
          </h1>
          <div className="details">
            <span>
              <CalendarDays />
              {t('daysFull')}
            </span>
            <span>
              <Timer />
              {t('hourFull')}
            </span>
            <span>
              <UserRound />
              {t('one')}
            </span>
          </div>
          <div className="heroActions">
            <button className="btn primary start" disabled={running} onClick={start}>
              <Power />
              {t('start')}
            </button>
            <a href="#garage" className="btn glass">
              <Box />
              {t('explore')}
            </a>
          </div>
        </div>
      </div>
      <div className="wrap heroFoot">
        <div className="introControls">
          <button
            className="circle"
            title={done ? t('replay') : playing ? t('pause') : t('play')}
            aria-label={done ? t('replay') : playing ? t('pause') : t('play')}
            onClick={play}
            disabled={running}
          >
            {done ? (
              <RotateCcw />
            ) : playing ? (
              <Pause size={16} fill="currentColor" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
          </button>
          <input
            type="range"
            min="0"
            max="15"
            step=".1"
            defaultValue={sim.intro}
            aria-label={t('play')}
            ref={progress}
            onChange={(e) => {
              sim.playing = false
              jump(+e.currentTarget.value)
            }}
            disabled={running}
          />
          <time ref={clock}>0:00</time>
          <button className="skip" disabled={running} onClick={() => (done ? play() : jump(15))}>
            {done ? t('replay') : t('skip')}
            {!done && <SkipForward size={15} />}
          </button>
        </div>
        <a className="scrollCue" href="#about">
          <Mouse size={18} />
          <ChevronsDown size={15} />
          {t('scroll')}
        </a>
      </div>
      <div className="ignition" aria-hidden="true">
        <div className="logoReveal">
          {Array.from({ length: 8 }, (_, i) => (
            <img key={i} src="/md.svg" alt="" style={{ transform: 'translateZ(' + i * 1.1 + 'px)' }} />
          ))}
        </div>
        <b>SRI BHANU</b>
        <small>DRIVING SCHOOL</small>
      </div>
      <div className="welcoming">{t('welcome')}</div>
    </section>
  )
}
