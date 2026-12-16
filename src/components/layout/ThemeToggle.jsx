import { useTheme } from '../../context/ThemeProvider.jsx'

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme()
  return (
    <select aria-label="Theme" value={theme} onChange={(e) => setTheme(e.target.value)}
      className="rounded-brand border border-line bg-surface px-2 py-1.5 text-sm">
      <option value="light">Light</option>
      <option value="dark">Dark</option>
      <option value="system">System</option>
    </select>
  )
}
