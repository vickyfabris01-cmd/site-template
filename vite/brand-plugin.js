// @ts-check
// Turns site.config.js into CSS and HTML at build time. Nothing about the theme is fetched at runtime.
import { writeFileSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const SHADES = { 50: 8, 100: 16, 200: 30, 300: 48, 400: 72 }
const DARKS = { 600: 86, 700: 72, 800: 58, 900: 44 }

const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

function css({ brand }) {
  const colours = ['primary', 'accent', 'neutral', 'danger', 'success']
  const theme = colours.flatMap((name) => [
    `  --color-${name}: ${brand[name]};`,
    `  --color-${name}-500: ${brand[name]};`,
    ...Object.entries(SHADES).map(([s, p]) => `  --color-${name}-${s}: color-mix(in oklab, ${brand[name]} ${p}%, white);`),
    ...Object.entries(DARKS).map(([s, p]) => `  --color-${name}-${s}: color-mix(in oklab, ${brand[name]} ${p}%, black);`),
  ])
  const n = brand.neutral
  const light = {
    surface: '#ffffff',
    'surface-alt': `color-mix(in oklab, ${n} 6%, white)`,
    content: `color-mix(in oklab, ${n} 30%, black)`,
    muted: n,
    line: `color-mix(in oklab, ${n} 22%, white)`,
    link: `color-mix(in oklab, ${brand.primary} 86%, black)`,
    ...brand.light,
  }
  const dark = {
    surface: `color-mix(in oklab, ${n} 22%, black)`,
    'surface-alt': `color-mix(in oklab, ${n} 34%, black)`,
    content: `color-mix(in oklab, ${n} 8%, white)`,
    muted: `color-mix(in oklab, ${n} 45%, white)`,
    line: `color-mix(in oklab, ${n} 60%, black)`,
    link: `color-mix(in oklab, ${brand.primary} 55%, white)`,
    ...brand.dark,
  }
  const vars = (o) => Object.entries(o).map(([k, v]) => `  --${k}: ${v};`).join('\n')
  const tokens = Object.keys(light).map((k) => `  --color-${k}: var(--${k});`)
  return `/* GENERATED from site.config.js. Do not edit. */
@theme {
${theme.join('\n')}
  --radius-brand: ${brand.radius};
  --font-sans: ${brand.fontStack};
}
@theme inline {
${tokens.join('\n')}
}
:root {
  color-scheme: light;
${vars(light)}
}
:root[data-theme='dark'] {
  color-scheme: dark;
${vars(dark)}
}
`
}

/** @returns {import('vite').Plugin} */
export default function brandPlugin(config) {
  return {
    name: 'brand',
    config(userConfig) {
      const file = resolve(userConfig.root ?? process.cwd(), 'src/brand.generated.css')
      const next = css(config)
      let current = ''
      try { current = readFileSync(file, 'utf8') } catch {}
      if (current !== next) writeFileSync(file, next)
    },
    transformIndexHtml(html) {
      const values = {
        SITE_NAME: config.name,
        SITE_DESCRIPTION: config.tagline,
        THEME_DEFAULT: config.brand.darkMode?.default ?? 'system',
        THEME_COLOR: config.brand.primary,
      }
      return html.replace(/__([A-Z_]+)__/g, (all, key) => (key in values ? escapeHtml(values[key]) : all))
    },
  }
}
