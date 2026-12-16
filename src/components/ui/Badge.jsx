import { cx } from '../../lib/format.js'

const tones = {
  neutral: 'bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-100',
  primary: 'bg-primary-100 text-primary-800 dark:bg-primary-900 dark:text-primary-100',
  accent: 'bg-accent-100 text-accent-900 dark:bg-accent-900 dark:text-accent-100',
  success: 'bg-success-100 text-success-900 dark:bg-success-900 dark:text-success-100',
  danger: 'bg-danger-100 text-danger-800 dark:bg-danger-900 dark:text-danger-100',
}

export default function Badge({ tone = 'neutral', children }) {
  return <span className={cx('inline-block rounded-full px-2.5 py-0.5 text-xs font-medium', tones[tone])}>{children}</span>
}
