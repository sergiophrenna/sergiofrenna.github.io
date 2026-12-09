import { AnimatePresence, motion } from 'framer-motion'
import { type ReactNode, useEffect } from 'react'

export const haptic = (ms = 8) => { try { navigator.vibrate?.(ms) } catch { /* noop */ } }

/* Bottom sheet — drag-down to dismiss, scrim tap closes */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog" aria-label={title}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[2rem] bg-white text-slate-900 shadow-2xl lg:bottom-auto lg:top-[8vh] lg:rounded-[2rem]"
            initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 380 }}
            drag="y" dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => { if (i.offset.y > 120 || i.velocity.y > 600) onClose() }}
          >
            <div className="flex shrink-0 cursor-grab flex-col items-center pt-2.5">
              <span className="h-1.5 w-10 rounded-full bg-slate-300" />
            </div>
            <div className="flex shrink-0 items-center justify-between px-5 pb-2 pt-3">
              <h2 className="font-display text-lg font-bold tracking-tight">{title}</h2>
              <button onClick={onClose} className="h-11 rounded-full px-4 text-[15px] font-medium text-slate-500 active:bg-slate-200">Chiudi</button>
            </div>
            <div className="overflow-y-auto px-5 pb-8" onPointerDownCapture={e => e.stopPropagation()}>{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label}
      onClick={e => { e.stopPropagation(); haptic(); onChange(!on) }}
      className="grid h-11 w-14 shrink-0 place-items-center">
      <span className={`relative h-7 w-12 rounded-full transition-colors duration-200 ${on ? '' : 'bg-slate-300 dark:bg-slate-600'}`} style={on ? { background: 'var(--accent)' } : undefined}>
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 34 }}
          className={`absolute top-0.5 size-6 rounded-full bg-white shadow-sm ${on ? 'right-0.5' : 'left-0.5'}`} />
      </span>
    </button>
  )
}

export function Field({ label, value, onChange, placeholder, multiline, type = 'text', inputMode }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean
  type?: string; inputMode?: 'tel' | 'email' | 'url' | 'text'
}) {
  const cls = 'w-full rounded-xl border border-slate-200 bg-white px-3.5 text-[16px] text-slate-900 placeholder:text-slate-400 outline-none transition-shadow focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10'
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-slate-500">{label}</span>
      {multiline
        ? <textarea rows={3} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} className={`${cls} resize-none py-3 leading-relaxed`} />
        : <input type={type} inputMode={inputMode} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} className={`${cls} h-12`} />}
    </label>
  )
}

export function Segmented<T extends string>({ value, options, onChange, id, dark }: {
  value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void; id: string; dark?: boolean
}) {
  return (
    <div className={`relative grid rounded-full p-1 ${dark ? 'bg-slate-800' : 'bg-slate-200/70'}`} style={{ gridTemplateColumns: `repeat(${options.length},1fr)` }}>
      {options.map(o => (
        <button key={o.v} onClick={() => { haptic(); onChange(o.v) }}
          className={`relative z-10 flex h-11 items-center justify-center gap-1.5 rounded-full text-[14px] font-semibold transition-colors ${value === o.v ? (dark ? 'text-slate-900' : 'text-slate-900') : (dark ? 'text-slate-300' : 'text-slate-500')}`}>
          {value === o.v && <motion.span layoutId={id} className={`absolute inset-0 -z-10 rounded-full shadow-sm ${dark ? 'bg-slate-50' : 'bg-white'}`} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toast({ toast, onUndo }: { toast: { id: number; msg: string; undo?: boolean } | null; onUndo: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[104px] lg:bottom-6 z-[60] flex justify-center px-4">
      <AnimatePresence mode="popLayout">
        {toast && (
          <motion.div key={toast.id} role="status"
            initial={{ y: 16, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 8, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 34 }}
            className="pointer-events-auto flex min-h-12 max-w-full items-center gap-3 rounded-2xl bg-slate-900 py-2 pl-4 pr-2 text-[14px] text-slate-50 shadow-xl shadow-slate-900/20">
            <span className="truncate">{toast.msg}</span>
            {toast.undo
              ? <button onClick={onUndo} className="h-10 shrink-0 rounded-xl px-3 font-semibold text-sky-300 active:bg-slate-800">Annulla</button>
              : <span className="w-2" />}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
