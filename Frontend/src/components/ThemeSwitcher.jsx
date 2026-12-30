import { useEffect, useRef, useState } from 'react'

const THEME_KEY = 'nexora-theme'

const themes = [
  { value: 'system', label: 'System', swatch: 'linear-gradient(135deg, #f5f6f1 50%, #202621 50%)' },
  { value: 'light', label: 'Light', swatch: '#f5f6f1' },
  { value: 'dark', label: 'Dark', swatch: '#202621' },
  { value: 'forest', label: 'Forest', swatch: '#74b78a' },
  { value: 'ocean', label: 'Ocean', swatch: '#79aeca' },
  { value: 'sunset', label: 'Sunset', swatch: '#a95d42' },
]

function readTheme() {
  const saved = localStorage.getItem(THEME_KEY)
  return themes.some((theme) => theme.value === saved) ? saved : 'system'
}

function applyTheme(theme) {
  if (theme === 'system') {
    document.documentElement.removeAttribute('data-theme')
  } else {
    document.documentElement.setAttribute('data-theme', theme)
  }
  localStorage.setItem(THEME_KEY, theme)
}

function ThemeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <circle cx="10" cy="10" r="3.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.35 4.35l1.42 1.42M14.23 14.23l1.42 1.42M15.65 4.35l-1.42 1.42M5.77 14.23l-1.42 1.42" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
    </svg>
  )
}

function ThemeSwitcher() {
  const [theme, setTheme] = useState(readTheme)
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    function handlePointerDown(event) {
      if (!menuRef.current?.contains(event.target)) setOpen(false)
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  function chooseTheme(value) {
    setTheme(value)
    setOpen(false)
  }

  const selectedTheme = themes.find((item) => item.value === theme) || themes[0]

  return (
    <div className="theme-switcher" ref={menuRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Theme: ${selectedTheme.label}`}
        className="theme-trigger"
        onClick={() => setOpen((current) => !current)}
        title={`Theme: ${selectedTheme.label}`}
        type="button"
      >
        <ThemeIcon />
        <span className="theme-trigger-label">{selectedTheme.label}</span>
      </button>
      {open && (
        <div aria-label="Choose theme" className="theme-menu" role="menu">
          <p className="theme-menu-label">Appearance</p>
          {themes.map((item) => (
            <button
              aria-current={theme === item.value ? 'true' : undefined}
              className={`theme-option ${theme === item.value ? 'is-selected' : ''}`}
              key={item.value}
              onClick={() => chooseTheme(item.value)}
              role="menuitemradio"
              aria-checked={theme === item.value}
              type="button"
            >
              <span
                aria-hidden="true"
                className="theme-swatch"
                style={{ background: item.swatch }}
              />
              <span>{item.label}</span>
              {theme === item.value && <span aria-hidden="true" className="theme-check">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default ThemeSwitcher
