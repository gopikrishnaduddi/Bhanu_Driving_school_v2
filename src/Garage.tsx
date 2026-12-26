import { useState, useEffect, useRef, ReactNode, PointerEvent as Ptr } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Sun,
  Moon,
  CloudRain,
  RotateCcw,
  Power,
  CarFront,
  Scan,
  Camera,
  MoveHorizontal,
  Maximize2,
  Minimize2,
  DoorOpen,
  Lightbulb,
  Palette,
  SlidersHorizontal,
  Gauge,
  TriangleAlert,
  VolumeX,
  ShieldCheck,
  SunDim,
  Plus,
  Minus,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { controls, sim, paints, activate, sat } from './sim'
const tabs = ['paint', 'controls', 'driveTab', 'weather'],
  icons = [Palette, SlidersHorizontal, Gauge, CloudRain]
function Meter({ rpm = false }: { rpm?: boolean }) {
  const m = useRef<HTMLDivElement>(null!),
    num = useRef<HTMLSpanElement>(null!)
  useEffect(() => {
    const id = setInterval(() => {
      if (sim.mode !== 'garage') return
      const val = Math.abs(rpm ? sim.rpm : sim.speed)
      num.current.textContent = String(Math.round(val))
      m.current.style.setProperty('--rev', Math.min(1, val / (rpm ? 7200 : 90)) * 267 + 'deg')
    }, 95)
    return () => clearInterval(id)
  }, [rpm])
  return (
    <div ref={m} className="dial">
      <div />
      <span ref={num}>0</span>
      <small>{rpm ? 'RPM' : 'KM/H'}</small>
    </div>
  )
}
export function Garage({ loaded, failed }: { loaded: boolean; failed: boolean }) {
  const { t } = useTranslation()
  const [tab, select] = useState('paint'),
    [full, expand] = useState(false),
    [, redraw] = useState(0)
  const drag = useRef({ x: 0, y: 0, id: -9 }),
    outer = useRef<HTMLElement>(null!)
  function apply(vars: Partial<typeof sim>) {
    Object.assign(sim, vars)
    activate()
    redraw((x) => x + 1)
  }
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    const stop = () => {
      sim.accelerate = false
    }
    window.addEventListener('keydown', k)
    window.addEventListener('blur', stop)
    window.addEventListener('pointerup', stop)
    return () => {
      window.removeEventListener('keydown', k)
      window.removeEventListener('blur', stop)
      window.removeEventListener('pointerup', stop)
    }
  }, [])
  useEffect(() => {
    if (!full) return
    const l = outer.current
    l.setAttribute('data-lenis-prevent', '')
    document.body.classList.add('station')
    return () => {
      l.removeAttribute('data-lenis-prevent')
      document.body.classList.remove('station')
    }
  }, [full])
  const begin = (e: Ptr) => {
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
    sim.automatic = false
  }
  function move(e: Ptr) {
    const m = drag.current
    if (e.pointerId !== m.id) return
    const x = (e.clientX - m.x) * 0.011,
      y = (e.clientY - m.y) * 0.006
    m.x = e.clientX
    m.y = e.clientY
    if (sim.interior) {
      sim.pan = Math.max(-1.44, Math.min(1.44, sim.pan - x))
      sim.pitch = Math.max(-0.27, Math.min(0.57, sim.pitch + y))
    } else {
      sim.heading += x
      sim.elevation = Math.max(0.025, Math.min(0.98, sim.elevation + y))
    }
  }
  const sw = (name: string, icon: ReactNode, on: boolean, fn: () => void) => (
    <button key={name} aria-pressed={on} onClick={fn}>
      {icon}
      {t(name)}
    </button>
  )
  const flip = (k: 'wipers' | 'rain' | 'belt' | 'doors' | 'lights') => apply({ [k]: !sim[k] })
  const engine = () => apply({ engine: !sim.engine, gear: 0, accelerate: false })
  const seat = () => apply({ interior: !sim.interior, pan: 0, pitch: 0, doors: false, zoom: 1 })
  const panel =
    tab === 'paint' ? (
      <>
        <div className="colors">
          {paints.map((p, i) => (
            <button
              key={p}
              aria-label={t('paint') + ' ' + (i + 1)}
              aria-pressed={sim.paint === i}
              style={{ backgroundColor: p }}
              onClick={() => apply({ paint: i, interior: false })}
            />
          ))}
        </div>
        {sw('doors', <DoorOpen />, sim.doors, () =>
          apply({ doors: !sim.doors, gear: 0, interior: false, heading: 1.02, automatic: false }),
        )}
        {sw('lights', <Lightbulb />, sim.lights, () => flip('lights'))}
      </>
    ) : tab === 'controls' ? (
      <>
        {sw('left', <ChevronLeft />, sim.signal === 1, () => apply({ signal: sim.signal === 1 ? 0 : 1 }))}
        {sw('hazard', <TriangleAlert />, sim.signal === 3, () => apply({ signal: sim.signal === 3 ? 0 : 3 }))}
        {sw('right', <ChevronRight />, sim.signal === 2, () => apply({ signal: sim.signal === 2 ? 0 : 2 }))}
        {sw('belts', <ShieldCheck />, sim.belt, () =>
          apply({ belt: !sim.belt, interior: false, heading: 1.3, automatic: false, doors: true, gear: 0 }),
        )}
        {sw('horn', <VolumeX />, sim.horn, () => {
          apply({ horn: true })
          setTimeout(() => apply({ horn: false }), 750)
        })}
        <label>
          {t('mirror')}
          <input
            aria-label={t('mirror')}
            value={sim.mirror}
            min="-1"
            max="1"
            step=".1"
            type="range"
            onChange={(e) => apply({ mirror: +e.target.value, heading: 1.8, automatic: false })}
          />
        </label>
      </>
    ) : tab === 'driveTab' ? (
      <>
        {sw(sim.engine ? 'stop' : 'start', <Power />, sim.engine, engine)}
        <div className="gears" role="group" aria-label={t('gear')}>
          {['R', 'N', '1', '2', '3', '4', '5'].map((g, i) => (
            <button
              aria-pressed={sim.gear === i - 1}
              onClick={() =>
                apply({
                  gear: i - 1,
                  doors: false,
                  engine: true,
                  automatic: false,
                  heading: i === 0 ? 0 : Math.PI,
                })
              }
              key={g}
            >
              {g}
            </button>
          ))}
        </div>
        <label>
          {t('steering')}
          <input
            type="range"
            min="-1"
            step=".02"
            max="1"
            value={sim.wheel}
            onChange={(e) => apply({ wheel: +e.target.value })}
          />
        </label>
        <button
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            apply({ accelerate: true, engine: true })
          }}
          onPointerCancel={() => apply({ accelerate: false })}
          onPointerUp={() => apply({ accelerate: false })}
          onKeyDown={(e) => {
            if (e.key === ' ') apply({ accelerate: true, engine: true })
          }}
          onKeyUp={() => apply({ accelerate: false })}
        >
          <Gauge />
          {t('accelerate')}
        </button>
      </>
    ) : (
      <>
        {sw('day', <Sun />, sim.day, () => apply({ day: true }))}
        {sw('night', <Moon />, !sim.day, () => apply({ day: false }))}
        {sw('rain', <CloudRain />, sim.rain, () => apply({ rain: !sim.rain, wipers: !sim.rain }))}
        {sw('wiper', <SunDim />, sim.wipers, () => flip('wipers'))}
      </>
    )
  return (
    <div className="garageOuter" id="garage">
      <section className={'garage' + (full ? ' theatre' : '')} ref={outer}>
        <div className="garageHeader wrap">
          <div>
            <div className="minor">{t('vehicle')}</div>
            <h2>
              Maruti Suzuki <i>Alto</i>
            </h2>
          </div>
          <div className="tools">
            {!failed && (
              <button
                aria-label={t('reset')}
                title={t('reset')}
                onClick={() => {
                  apply({ ...controls, automatic: true, heading: -0.88, elevation: 0.27, pan: 0, pitch: 0 })
                  select('paint')
                }}
              >
                <RotateCcw />
              </button>
            )}
            <button
              aria-label={full ? t('close') : t('expand')}
              title={t('expand')}
              onClick={() => expand(!full)}
            >
              {full ? <Minimize2 /> : <Maximize2 />}
            </button>
          </div>
        </div>
        <div className={'showroom' + (sim.rain ? ' raining' : '')}>
          <div
            className="sceneHost"
            id="carScene"
            style={{
              backgroundImage:
                'url(/images/' +
                (failed ? (sim.interior ? 'seat' : sim.doors ? 'door' : 'hero') : sim.day ? 'day' : 'metro') +
                '.jpg)',
            }}
          >
            <canvas className="frozen" hidden />
          </div>
          {sim.rain && <div className="streaks" />}
          <div
            className="dragArea"
            tabIndex={0}
            aria-label={t('drag')}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
                apply({ heading: sim.heading + (e.key === 'ArrowLeft' ? -1 : 1) * 0.24, automatic: false })
            }}
            onPointerDown={begin}
            onPointerMove={move}
            onLostPointerCapture={() => (drag.current.id = -9)}
          />
          <div className="showTop">
            <button className="viewToggle" onClick={seat}>
              {sim.interior ? <CarFront /> : <Scan />}
              {t(sim.interior ? 'outside' : 'inside')}
            </button>
            {!failed && loaded && !sim.interior && (
              <div className="zoom">
                <button aria-label="+" onClick={() => apply({ zoom: Math.max(0.6, sim.zoom - 0.16) })}>
                  <Plus />
                </button>
                <button aria-label="−" onClick={() => apply({ zoom: Math.min(1.6, sim.zoom + 0.16) })}>
                  <Minus />
                </button>
              </div>
            )}
          </div>
          {sim.horn && (
            <div className="beep">
              <VolumeX size={36} />
            </div>
          )}
          {sim.signal !== 0 && (
            <div className="signals">
              {sim.signal !== 2 && <ChevronLeft />}
              {sim.signal !== 1 && <ChevronRight />}
            </div>
          )}
          {tab === 'driveTab' && (
            <div className="meters">
              <Meter />
              <Meter rpm />
            </div>
          )}
          <div className="hint">
            {!failed && loaded && <MoveHorizontal />}
            {t(failed ? 'photo' : !loaded ? 'loading' : sim.interior ? 'look' : 'drag')}
          </div>
        </div>
        {failed ? (
          <div className="controlRow">
            {sw('doors', <DoorOpen />, sim.doors, () => apply({ doors: !sim.doors, interior: false }))}
          </div>
        ) : (
          <div className="console">
            <div className="switches">
              {tabs.map((n, i) => {
                const Icon = icons[i]
                return (
                  <button key={n} aria-pressed={tab === n} onClick={() => select(n)}>
                    <Icon />
                    {t(n)}
                  </button>
                )
              })}
            </div>
            <div className="controlRow">{panel}</div>
          </div>
        )}
      </section>
    </div>
  )
}
const parts = ['city', 'highway', 'parking', 'test']
export function Journey({ failed }: { failed: boolean }) {
  const { t } = useTranslation(),
    [idx, index] = useState(0),
    [view, cam] = useState(0)
  const host = useRef<HTMLElement>(null!)
  useEffect(() => {
    const scroll = () => {
      const v = host.current.getBoundingClientRect(),
        p = sat(-v.top / (v.height - innerHeight))
      sim.road = p * 125
      sim.lesson = Math.min(3, Math.floor(p * 4))
      index(sim.lesson)
    }
    scroll()
    window.addEventListener('scroll', scroll)
    window.addEventListener('resize', scroll)
    return () => {
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('resize', scroll)
    }
  }, [])
  const pick = (i: number) => {
    const v = host.current,
      top = v.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + ((i + 0.32) / 4) * (v.offsetHeight - innerHeight), behavior: 'instant' })
  }
  return (
    <section className="journey" id="journey" ref={host}>
      <div className="route">
        <div
          className="sceneHost"
          id="roadScene"
          style={{
            backgroundImage:
              'url(/images/' +
              (failed ? ['metro', 'lesson2', 'door', 'seat'][idx] : sim.day ? 'day' : 'metro') +
              '.jpg)',
          }}
        />
        <div className="wrap routeBody">
          <div className="routeCopy">
            <div className="minor">{t('journey')}</div>
            <div key={idx} className="slideIn">
              <h2>{t(parts[idx])}</h2>
              <p>{t(parts[idx] + 'Text')}</p>
            </div>
          </div>
          {!failed && (
            <button
              aria-label={t('camera')}
              onClick={() => {
                cam((view + 1) % 3)
                sim.roadView = (view + 1) % 3
              }}
              className="viewToggle"
            >
              <Camera />
              {t('camera')}
            </button>
          )}
          <div aria-hidden="true" className={'navHUD' + (view === 1 ? ' shown' : '')}>
            <svg viewBox="0 0 134 26">
              <path
                d="M2 24 L45 24 Q51 24 54 18 L59 9 Q61 5 67 5 H131"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle r="3" cx="3" cy="23" fill="currentColor" />
              <circle r="3" cx="130" cy="5" fill="currentColor" />
            </svg>
            <span>{t(parts[idx])}</span>
          </div>
          <div className="routeDots">
            {parts.map((s, i) => (
              <button
                onClick={() => pick(i)}
                key={s}
                aria-pressed={i === idx}
                className={i <= idx ? 'reached' : ''}
              >
                <i />
                {t(s)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
