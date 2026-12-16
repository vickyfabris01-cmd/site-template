import { useEffect, useId, useRef } from 'react'

export default function Modal({ open, title, onClose, children, footer }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }}
      className="m-auto w-[min(32rem,calc(100%-2rem))] rounded-brand border border-line bg-surface p-5 text-content backdrop:bg-black/50">
      <h2 id={id} className="text-lg font-semibold">{title}</h2>
      <div className="mt-3">{children}</div>
      {footer && <div className="mt-5 flex justify-end gap-2">{footer}</div>}
    </dialog>
  )
}
