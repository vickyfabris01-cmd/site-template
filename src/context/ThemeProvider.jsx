import { createContext, useContext, useEffect, useState } from 'react'

const ThemeContext = createContext(null)
export const useTheme = () => useContext(ThemeContext)

const stored = () => { try { return localStorage.getItem('theme') } catch { return null } }

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => stored() || document.documentElement.dataset.themeDefault || 'system')

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches)
      document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    }
    apply()
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [theme])

  const choose = (next) => {
    try { localStorage.setItem('theme', next) } catch { /* private mode */ }
    setTheme(next)
  }
  return <ThemeContext.Provider value={{ theme, setTheme: choose }}>{children}</ThemeContext.Provider>
}
