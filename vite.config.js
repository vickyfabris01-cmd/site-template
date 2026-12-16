import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import brand from './vite/brand-plugin.js'
import site from './site.config.js'

export default defineConfig({ plugins: [brand(site), react(), tailwindcss()] })
