import { useState, useEffect, ReactNode, SVGProps } from 'react'
import { useTranslation } from 'react-i18next'
import { Globe2, ChevronDown, Settings2, Menu, X, Check, CalendarDays } from 'lucide-react'
import { langList, save } from './strings'
import { levels, Quality } from './sim'
export function WA(props: SVGProps<SVGSVGElement>) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path
        fillRule="evenodd"
        d="M21.98 11.93a9.94 9.94 0 0 1-14.7 8.74L2 22.05l1.41-5.14A9.95 9.95 0 1 1 21.98 11.93Zm-1.69 0a8.26 8.26 0 1 0-15.35 4.25l.2.32-.84 3.05 3.13-.82.3.18a8.26 8.26 0 0 0 12.56-6.98Zm-3.74 1.96c-.24-.12-1.48-.73-1.71-.81-.22-.08-.39-.12-.55.13s-.65.81-.79.97-.29.18-.54.06a6.78 6.78 0 0 1-3.39-2.95c-.18-.31.19-.42.52-1.05.08-.17.04-.31-.02-.44l-.77-1.86c-.2-.49-.4-.42-.56-.43h-.48c-.16 0-.44.06-.67.31-.23.24-.88.86-.88 2.1s.9 2.43 1.02 2.6c.13.17 1.79 2.74 4.33 3.83 1.62.7 2.25.77 3.08.64.5-.08 1.47-.6 1.68-1.18.2-.59.2-1.08.14-1.19-.06-.1-.23-.16-.48-.27Z"
      />
    </svg>
  )
}
export const phones = ['8522810549', '9000656197', '9177740549']
export const place =
  'Sri Bhanu Driving School, 3-803 Vellore Road, near Durgamma Temple, Greamspet, Chittoor, Andhra Pradesh 517002'
export const maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(place)
export const wa = (text: string, no = 0) =>
  'https://wa.me/91' + phones[no] + '?text=' + encodeURIComponent(text)
export function Booking({
  className = 'btn primary',
  children,
  msg,
}: {
  className?: string
  children?: ReactNode
  msg?: string
}) {
  const { t } = useTranslation()
  return (
    <a
      className={className}
      target="_blank"
      rel="noopener noreferrer"
      href={wa(msg || t('booking'))}
      aria-label={msg ? undefined : t('book') + ' · WhatsApp'}
    >
      {children || (
        <>
          <WA />
          {t('book')}
        </>
      )}
    </a>
  )
}
export function Brand() {
  return (
    <a href="#home" className="brand" aria-label="Sri Bhanu Driving School">
      <img src="/md.svg" width="54" height="54" alt="" />
      <span>
        SRI BHANU<small>DRIVING SCHOOL</small>
      </span>
    </a>
  )
}
export function Header({
  quality,
  choose,
  level,
}: {
  quality: Quality
  choose: (q: Quality) => void
  level: number
}) {
  const [pop, set] = useState(''),
    [act, active] = useState('home')
  const { t, i18n } = useTranslation()
  const nav = ['home', 'about', 'courses', 'garage', 'journey', 'gallery', 'faq', 'contact']
  useEffect(() => {
    const listener = () => {
      document.documentElement.classList.toggle('scrolled', window.scrollY > 36)
      const curr = nav
        .filter(
          (n) =>
            (document.getElementById(n)?.getBoundingClientRect().top ?? Infinity) <
            Math.max(129, innerHeight * 0.43),
        )
        .pop()
      active(curr || 'home')
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') set('')
    }
    const out = (e: Event) => {
      if (!(e.target as HTMLElement).closest('.popHolder')) set('')
    }
    window.addEventListener('scroll', listener, { passive: true })
    listener()
    window.addEventListener('keydown', key)
    document.addEventListener('click', out)
    return () => {
      window.removeEventListener('scroll', listener)
      window.removeEventListener('keydown', key)
      document.removeEventListener('click', out)
    }
  }, [])
  const topNav = ['home', 'courses', 'garage', 'about', 'contact']
  const lang = i18n.language
  const toggle = (p: string) => set((z) => (z === p ? '' : p))
  return (
    <header className="nav">
      <div className="wrap navBody">
        <Brand />
        <nav className="mainNav">
          {topNav.map((n) => (
            <a key={n} href={'#' + n} aria-current={act === n ? 'page' : undefined}>
              {t(n)}
            </a>
          ))}
        </nav>
        <div className="rightNav">
          <div className="popHolder">
            <button
              className="lang"
              title={t('language')}
              aria-expanded={pop === 'l'}
              onClick={() => toggle('l')}
            >
              <Globe2 size={19} />
              {lang.toUpperCase()}
              <ChevronDown size={14} />
            </button>
            {pop === 'l' && (
              <div data-lenis-prevent className="pop">
                {langList.map(([id, label]) => (
                  <button
                    key={id}
                    lang={id}
                    onClick={() => {
                      save('locale', id)
                      i18n.changeLanguage(id)
                      set('')
                    }}
                  >
                    {label}
                    {lang === id && <Check />}
                  </button>
                ))}
              </div>
            )}
          </div>
          <Booking className="btn bookNav">
            <CalendarDays />
            {t('book')}
          </Booking>
          <div className="popHolder menuWrap">
            <button
              className="mobileMenu"
              aria-label={t('menu')}
              onClick={() => toggle('m')}
              aria-expanded={pop === 'm'}
            >
              {pop === 'm' ? <X /> : <Menu />}
            </button>
            {pop === 'm' && (
              <div className="pop mobilePop" data-lenis-prevent>
                {nav.map((n) => (
                  <a key={n} href={'#' + n} onClick={() => set('')}>
                    {t(n)}
                  </a>
                ))}
                <Booking className="accent" />
                <button onClick={() => toggle('q')}>
                  <Settings2 />
                  {t('quality')}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className={'screenTools popHolder' + (pop === 'q' ? ' open' : '')}>
        {pop === 'q' && (
          <div className="pop qualityPanel" data-lenis-prevent>
            <b>{t('quality')}</b>
            {levels.map((q, i) => (
              <button
                key={q}
                onClick={() => {
                  choose(q)
                  set('')
                }}
              >
                {t(q)}
                {!i && ' · ' + t(levels[level])}
                {q === quality && <Check />}
              </button>
            ))}
          </div>
        )}
        <button
          className="circle settings"
          onClick={() => toggle('q')}
          title={t('quality')}
          aria-label={t('quality')}
          aria-expanded={pop === 'q'}
        >
          <Settings2 />
        </button>
        <Booking className="circle chat">
          <WA />
        </Booking>
      </div>
      <i id="progressBar" />
    </header>
  )
}
