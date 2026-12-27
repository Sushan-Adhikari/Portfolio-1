import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

// Some sections have no link of their own in the bar
const linkFor = (id) => (id === 'education' ? 'experience' : id)

const NEPALI = {
  home: 'गृहपृष्ठ', about: 'परिचय', research: 'अनुसन्धान', experience: 'अनुभव', portfolio: 'परियोजना', startups: 'स्टार्टअप', achievements: 'सम्मान',
  leadership: 'नेतृत्व', certifications: 'सीप', testimonials: 'अरूका भनाइ', blogs: 'ब्लग', contact: 'सम्पर्क',
}
const MENU = '#075985'

function applyTheme(theme) {
  document.body.setAttribute('data-theme', theme)
  document.body.classList.toggle('light-mode', theme === 'light')
  document.querySelector('meta[name=theme-color]').content = theme === 'dark' ? '#18181b' : '#ffffff'
}

/** Runs `change`, and shows the new colours in a circle that grows out of `button`. */
function inCircle(button, change) {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return change()
  const root = document.documentElement, box = button.getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + box.height / 2
  const far = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
  root.classList.add('changing-theme')
  const transition = document.startViewTransition(change)
  transition.ready.then(() => root.animate(
    { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
    { duration: 600, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
  )).catch(() => {}) // it was skipped, for example by a second click. The colours are right anyway
  transition.finished.finally(() => root.classList.remove('changing-theme'))
}

// The prerendered page has no layout to measure
const useMeasure = typeof window === 'undefined' ? useEffect : useLayoutEffect

function getStoredTheme() {
  if (typeof window === 'undefined') return null
  try {
    const stored = window.localStorage.getItem('theme')
    return stored === 'dark' || stored === 'light' ? stored : null
  } catch {
    return null
  }
}

function getSystemTheme() {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function getInitialTheme() {
  return getStoredTheme() || getSystemTheme()
}

export default function Navbar({ links, moreLinks = [], social = [] }) {
  const [active, setActive] = useState('home')
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState(getInitialTheme)
  const [useSystemTheme, setUseSystemTheme] = useState(() => getStoredTheme() === null)
  const progressRef = useRef(null)
  const rafRef = useRef(null)
  const linksRef = useRef(null)
  const markRef = useRef(null)
  const menuButtonRef = useRef(null)
  const closeRef = useRef(null)

  const mobileLinks = useMemo(
    () => [
      ...links.filter((link) => link.id !== 'contact'),
      ...moreLinks,
      ...links.filter((link) => link.id === 'contact'),
    ],
    [links, moreLinks],
  )

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  // The line under the links goes to the section that is being read
  useMeasure(() => {
    const place = () => {
      const link = linksRef.current.querySelector(`[data-id="${linkFor(active)}"]`), mark = markRef.current
      mark.classList.toggle('away', !link)
      if (!link) return
      mark.style.setProperty('--x', `${link.offsetLeft}px`)
      mark.style.setProperty('--w', link.offsetWidth)
    }
    place()
    const watch = new ResizeObserver(place) // other fonts and other window sizes
    watch.observe(linksRef.current)
    return () => watch.disconnect()
  }, [active])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const syncTheme = (event) => {
      if (useSystemTheme) {
        setTheme(event.matches ? 'dark' : 'light')
      }
    }

    mediaQuery.addEventListener('change', syncTheme)
    return () => mediaQuery.removeEventListener('change', syncTheme)
  }, [useSystemTheme])

  useEffect(() => {
    if (!menuOpen) return undefined
    const behind = [...document.querySelectorAll('.main-wrapper, .footer, .desktop-nav')], button = menuButtonRef.current
    const bar = document.querySelector('meta[name=theme-color]'), barBefore = bar.content
    document.body.style.overflow = 'hidden'
    bar.content = MENU
    behind.forEach((part) => { part.inert = true })
    closeRef.current.focus({ preventScroll: true })
    return () => {
      document.body.style.overflow = ''
      bar.content = barBefore
      behind.forEach((part) => { part.inert = false })
      button.focus({ preventScroll: true })
    }
  }, [menuOpen])

  useEffect(() => {
    const updateOnScroll = () => {
      const scrollY = window.scrollY
      setScrolled(scrollY > 50)

      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      const progress = scrollable > 0 ? Math.min(1, scrollY / scrollable) : 0
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress})`
      }

      let current = 'home', read = 0
      const marker = scrollY + 200
      document.querySelectorAll('.section').forEach((section) => {
        const top = section.offsetTop
        const height = section.offsetHeight
        if (marker >= top && marker < top + height) {
          current = section.getAttribute('id') || current
          read = (marker - top) / (Math.min(top + height, scrollable + 200) - top) // the last one ends where the page does
        }
      })

      markRef.current?.style.setProperty('--read', Math.min(1, Math.max(0, read)).toFixed(3))
      setActive((previous) => (previous === current ? previous : current))
      rafRef.current = null
    }

    const onScroll = () => {
      if (rafRef.current !== null) return
      rafRef.current = window.requestAnimationFrame(updateOnScroll)
    }

    updateOnScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)

    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current)
      }
    }
  }, [links])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const scrollToSection = (id) => {
    const section = document.getElementById(id)
    if (!section) return

    const headerOffset = 100
    const elementPosition = section.getBoundingClientRect().top
    const offsetPosition = elementPosition + window.pageYOffset - headerOffset

    window.scrollTo({ top: offsetPosition, behavior: 'smooth' })
  }

  const onNavClick = (event, id) => {
    event.preventDefault()
    scrollToSection(id)
    setMenuOpen(false)
  }

  return (
    <>
      <nav className={`desktop-nav${scrolled ? ' scrolled' : ''}`}>
        <div className="nav-container">
          <a href="#home" className="logo" onClick={(event) => onNavClick(event, 'home')}>
            <span className="logo-text">Sushan</span>
            <span className="logo-nepali" lang="ne" aria-hidden="true">सुशन</span>
          </a>

          <div className="nav-links" ref={linksRef}>
            {links.map((link) => (
              <a
                key={link.id}
                href={`#${link.id}`}
                className={`nav-link${linkFor(active) === link.id ? ' active' : ''}`}
                data-id={link.id}
                aria-current={active === link.id ? 'true' : undefined}
                onClick={(event) => onNavClick(event, link.id)}
              >
                {link.label}
              </a>
            ))}
            <span className="nav-mark away" ref={markRef} aria-hidden="true"></span>
          </div>

          <div className="nav-actions">
            {/* The top of the page has this button itself */}
            <a href="/meet/" className={`nav-meet${active === 'home' ? ' away' : ''}`} tabIndex={active === 'home' ? -1 : undefined} aria-hidden={active === 'home'}>
              Book a meeting
            </a>
            <button
              className="theme-toggle"
              aria-label="Toggle theme"
              onClick={(event) => {
                const next = theme === 'light' ? 'dark' : 'light'
                inCircle(event.currentTarget, () => {
                  flushSync(() => { setUseSystemTheme(false); setTheme(next) })
                  applyTheme(next)
                })
                try {
                  window.localStorage.setItem('theme', next)
                } catch {
                  // ignore storage failures
                }
              }}
            >
              {/* Both icons are always rendered; CSS shows the right one based on
                  the body theme class set pre-paint, so this stays hydration-safe. */}
              <i className="fas fa-moon theme-icon theme-icon-moon" aria-hidden="true"></i>
              <i className="fas fa-sun theme-icon theme-icon-sun" aria-hidden="true"></i>
            </button>
            <button
              className={`mobile-menu-btn${menuOpen ? ' active' : ''}`}
              aria-label="Open menu"
              aria-expanded={menuOpen}
              ref={menuButtonRef}
              onClick={() => setMenuOpen(true)}
            >
              <span></span>
              <span></span>
              <span></span>
            </button>
          </div>
        </div>
        <div className="nav-progress" aria-hidden="true">
          <span ref={progressRef}></span>
        </div>
      </nav>

      <div className={`mobile-nav${menuOpen ? ' show' : ''}`} role="dialog" aria-modal="true" aria-label="Menu">
        <div className="mobile-nav-header">
          <a href="#home" className="logo" onClick={(event) => onNavClick(event, 'home')}>
            <span className="logo-text">Sushan</span>
            <span className="logo-nepali" lang="ne" aria-hidden="true">सुशन</span>
          </a>
          <button className="mobile-nav-close" aria-label="Close menu" ref={closeRef} onClick={() => setMenuOpen(false)}>
            <i className="fas fa-times"></i>
          </button>
        </div>

        <div className="mobile-nav-links">
          {mobileLinks.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              className={`mobile-nav-link${active === link.id ? ' active' : ''}`}
              data-id={link.id}
              aria-current={active === link.id ? 'true' : undefined}
              onClick={(event) => onNavClick(event, link.id)}
            >
              <span>{link.label}</span>
              <i aria-hidden="true"></i>
              <span lang="ne" aria-hidden="true">{NEPALI[link.id]}</span>
            </a>
          ))}
        </div>
        <div className="mobile-nav-more">
          <a href="/meet/" className="first">Book a meeting</a>
          <a href="/Sushan_Adhikari_CV.pdf">CV (PDF)</a>
        </div>
        <div className="mobile-nav-social">
          {social.map((item) => (
            <a key={item.label} href={item.href} aria-label={item.label} target="_blank" rel="noopener noreferrer"><i className={item.iconClass} aria-hidden="true"></i></a>
          ))}
        </div>
      </div>
    </>
  )
}
