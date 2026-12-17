/** @type {import('./src/types').SiteConfig} */
export default {
  name: 'Site Reusable Template',
  tagline: 'Short line about the business or service. This is a reusable template for any business or service. You can edit this file to customize the site. The site is built with react/vite and TailwindCSS.',
  contact: { email: '', phone: '', whatsapp: '', address: '' },
  brand: {
    primary: '#2563eb',
    accent: '#f59e0b',
    neutral: '#475569',
    danger: '#dc2626',
    success: '#16a34a',
    radius: '0.5rem',
    fontStack: 'ui-sans-serif, system-ui, sans-serif',
    darkMode: { default: 'system' }, // 'light' | 'dark' | 'system'
    // Optional: override any surface token, e.g. light: { surface: '#fff' }, dark: { surface: '#000' }
    light: {},
    dark: {},
  },
  features: {
    enquiries: true,
    files: true,
    payments: { mpesa: false }, // switched on per site; also run supabase/10_payments_mpesa.sql
    notifications: { inApp: true, email: true },
  },
}
