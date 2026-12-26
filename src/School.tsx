import reviews from './reviews.json'
import { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  CarFront,
  RotateCcw,
  KeyRound,
  Plus,
  Clock3,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Phone,
  Navigation,
  MessagesSquare,
  Map,
  ShieldCheck,
} from 'lucide-react'
import { Booking, Brand, wa, maps, phones, place, WA } from './ui'
import { gsap } from 'gsap'
import { reduce } from './sim'
function Count() {
  const ref = useRef<HTMLSpanElement>(null!)
  useEffect(() => {
    const el = ref.current
    const on = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        const n = { v: 0 }
        gsap.to(n, {
          v: 1000,
          duration: reduce ? 0 : 1.35,
          onUpdate: () => {
            el.innerText = Math.round(n.v).toLocaleString('en-IN') + '+'
          },
        })
        on.disconnect()
      }
    })
    on.observe(el)
    return () => on.disconnect()
  }, [])
  return <span ref={ref}>1,000+</span>
}
export function About() {
  const { t } = useTranslation()
  return (
    <section className="page" id="about">
      <div className="wrap block">
        <div className="split reveal">
          <figure className="photo">
            <img src="/images/lesson.jpg" alt={t('illustrations')} loading="lazy" />
          </figure>
          <div className="copy">
            <div className="minor">{t('ourSchool')}</div>
            <h2>{t('local')}</h2>
            <p>{t('bio')}</p>
            <div className="byline">
              <img src="/md.svg" alt="" />
              <div>
                <b>M.D. Leela Prasad</b>
                <small>{t('owner')} · Sri Bhanu Driving School</small>
              </div>
            </div>
          </div>
        </div>
        <div className="benefits" id="benefits">
          <div className="minor">{t('why')}</div>
        </div>
        <div className="stats" id="achievements" aria-label={t('why')}>
          {[
            [<Count key="count" />, 'students'],
            ['1:1', 'coaching'],
            ['3', 'langs'],
            [<ShieldCheck size={48} key="shield" />, 'support'],
          ].map(([val, key]) => (
            <div key={String(key)}>
              <b>{val}</b>
              <span>{t(String(key))}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
const courseList = ['manual', 'automatic', 'refresh', 'own']
export function Courses() {
  const { t } = useTranslation()
  const [id, set] = useState('manual')
  return (
    <section className="page courses" id="courses">
      <div className="wrap block">
        <div className="minor">{t('courses')}</div>
        <h2>{t('coursesTitle')}</h2>
        <div className="courseGrid">
          <div className="courseChoices">
            {courseList.map((key) => (
              <button key={key} aria-pressed={id === key} onClick={() => set(key)}>
                <span className="transmission">
                  {key === 'manual' ? (
                    <svg
                      width="32"
                      height="32"
                      viewBox="0 0 32 32"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={1.8}
                      strokeLinecap="round"
                    >
                      <path d="M6 6V26M16 6V26M26 6V26M6 16H26" />
                      {[6, 16, 26].map((x) => (
                        <g key={x}>
                          <circle cx={x} cy={6} r={2} />
                          <circle cx={x} cy={26} r={2} />
                        </g>
                      ))}
                    </svg>
                  ) : key === 'automatic' ? (
                    <CarFront />
                  ) : key === 'refresh' ? (
                    <RotateCcw />
                  ) : (
                    <KeyRound />
                  )}
                </span>
                {t(key)}
                <ChevronRight />
              </button>
            ))}
          </div>
          <div className="courseDetail" aria-live="polite">
            <div className="slideIn" key={id}>
              <h3>{t(id)}</h3>
              <p>{t(id + 'Desc')}</p>
            </div>
            <label className="plan">{t('plan')}</label>
            <div className="statline">
              <b>30</b>
              <span>{t('days')}</span>
              <b>1</b>
              <span>{t('hour')}</span>
            </div>
            <div className="flexible">
              <Clock3 size={18} />
              {t('times')}
            </div>
            <Booking msg={t('booking') + ' (' + t(id) + ')'} className="btn outline">
              <WA />
              {t('pricing')}
            </Booking>
          </div>
        </div>
      </div>
    </section>
  )
}
type Review = { name: string; quote: string }
function Reviews() {
  const { t } = useTranslation(),
    [selected, slide] = useState(0)
  const items: Review[] = reviews,
    item = items[selected]
  return (
    <div id="reviews">
      {item && (
        <div className="reviewBody">
          <blockquote key={selected} className="slideIn" aria-live="polite">
            “{item.quote}”<cite>{item.name}</cite>
          </blockquote>
          {items.length > 1 && (
            <div className="tools">
              <button
                aria-label={t('previous')}
                onClick={() => slide((selected + items.length - 1) % items.length)}
              >
                <ChevronLeft />
              </button>
              <button aria-label={t('next')} onClick={() => slide((selected + 1) % items.length)}>
                <ChevronRight />
              </button>
            </div>
          )}
        </div>
      )}
      <div className="review">
        <MessagesSquare size={34} />
        <h3>{t('reviews')}</h3>
        <a target="_blank" rel="noopener" href={maps}>
          {t('readReviews')}
        </a>
        <Booking msg={t('reviewMessage')} className="textLink">
          {t('feedback')}
        </Booking>
      </div>
    </div>
  )
}
const images = ['lesson2', 'door', 'hero', 'lesson', 'seat']
const imgLabel = ['lessons', 'openDoor', 'car', 'coaching', 'seat']
export function Gallery() {
  const { t } = useTranslation()
  const [i, choose] = useState(0),
    [open, toggle] = useState(0)
  const slide = (step: number) => choose((s) => (s + step + images.length) % images.length)
  const review = useRef<HTMLDivElement>(null!)
  useEffect(() => {
    const kb = (e: KeyboardEvent) => {
      if (review.current?.contains(document.activeElement)) {
        if (e.key === 'ArrowLeft') slide(-1)
        if (e.key === 'ArrowRight') slide(1)
      }
    }
    window.addEventListener('keydown', kb)
    return () => window.removeEventListener('keydown', kb)
  }, [])
  return (
    <>
      <section className="page" id="instructor">
        <div className="wrap block split instructor reveal">
          <div className="copy">
            <div className="minor">{t('instructor')}</div>
            <h2>{t('inTitle')}</h2>
            <p>{t('inBody')}</p>
            <Booking className="btn primary" />
          </div>
          <figure className="photo">
            <img loading="lazy" src="/images/lesson2.jpg" alt={t('illustrations')} />
          </figure>
        </div>
      </section>
      <section className="page gallery" id="gallery">
        <div className="wrap block" ref={review}>
          <div className="galleryHeading">
            <div>
              <div className="minor">{t('gallery')}</div>
              <h2>{t('visions')}</h2>
            </div>
            <div className="tools">
              <button aria-label={t('previous')} onClick={() => slide(-1)}>
                <ChevronLeft />
              </button>
              <button aria-label={t('next')} onClick={() => slide(1)}>
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="galleryScene">
            {images.map((name, j) => {
              const pos = ((j - i + 7) % 5) - 2
              return (
                <button
                  key={name}
                  onClick={() => (pos === 0 ? slide(1) : choose(j))}
                  aria-label={t(imgLabel[j])}
                  aria-pressed={pos === 0}
                  tabIndex={Math.abs(pos) <= 1 ? 0 : -1}
                  style={
                    {
                      '--pos': pos,
                      '--size': Math.abs(pos),
                      zIndex: 3 - Math.abs(pos),
                    } as React.CSSProperties
                  }
                >
                  <img loading="lazy" src={'/images/' + name + '.jpg'} alt={t(imgLabel[j])} />
                </button>
              )
            })}
          </div>
          <div className="caption">
            <b>{t(imgLabel[i])}</b>
            <span>{t('illustrations')}</span>
          </div>
          <Reviews />
        </div>
      </section>
      <section className="page" id="faq">
        <div className="wrap block faqs">
          <div>
            <div className="minor">{t('faq')}</div>
            <h2>{t('questions')}</h2>
          </div>
          <div>
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="q">
                <button onClick={() => toggle(n === open ? 0 : n)} aria-expanded={open === n}>
                  {t('q' + n)}
                  <Plus />
                </button>
                {n === open && <p className="slideIn">{t('a' + n)}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
export function Contact() {
  const { t } = useTranslation()
  const [map, load] = useState(false)
  return (
    <section className="page" id="contact">
      <div className="wrap block location">
        <div className="map">
          {map ? (
            <iframe
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              title={t('directions')}
              src={'https://maps.google.com/maps?q=' + encodeURIComponent(place) + '&z=17&output=embed'}
            />
          ) : (
            <button className="loadMap" onClick={() => load(true)}>
              <MapPin />
              <span>
                <Map size={19} />
                {t('view')} · Google Maps
              </span>
            </button>
          )}
        </div>
        <div className="copy">
          <div className="minor">{t('contact')}</div>
          <h2>{t('visit')}</h2>
          <address>
            #3-803, Vellore Road, Near Durgamma Temple,
            <br />
            Greamspet, Chittoor, Andhra Pradesh 517002
          </address>
          <a
            className="textLink"
            href={'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(place)}
            target="_blank"
            rel="noopener"
          >
            <Navigation size={18} />
            {t('directions')}
          </a>
          <div aria-label={t('call')} className="phoneList">
            {phones.map((n, i) => (
              <div key={n}>
                <a href={'tel:+91' + n}>
                  <Phone size={17} />
                  +91 {n.slice(0, 5)} {n.slice(5)}
                </a>
                {i < 2 && (
                  <a target="_blank" rel="noopener" aria-label={'WhatsApp ' + n} href={wa(t('booking'), i)}>
                    <WA />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="bookEnd" id="booking">
        <div className="wrap">
          <div className="minor">{t('book')}</div>
          <h2>{t('ready')}</h2>
          <p>{t('message')}</p>
          <Booking />
        </div>
      </div>
      <footer className="wrap">
        <Brand />
        <nav>
          {['home', 'courses', 'garage', 'journey', 'gallery', 'reviews', 'faq'].map((n) => (
            <a key={n} href={'#' + n}>
              {t(n)}
            </a>
          ))}
        </nav>
        <span>© 2026 Sri Bhanu Driving School</span>
      </footer>
    </section>
  )
}
