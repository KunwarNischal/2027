import { Component, FormEvent, ReactNode, useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import Scene from './Scene'

const readName = () => (new URLSearchParams(location.search).get('name') ?? '').trim().slice(0, 40)

class Safe extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? null : this.props.children }
}

const rise = (delay: number) => ({
  initial: { opacity: 0, y: 24, filter: 'blur(12px)' },
  animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
  transition: { delay, duration: 1.1, ease: [0.16, 1, 0.3, 1] as const },
})

export default function App() {
  const [name, setName] = useState(readName)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  useEffect(() => {
    const sync = () => setName(readName())
    addEventListener('popstate', sync)
    return () => removeEventListener('popstate', sync)
  }, [])

  const go = (next: string) => {
    const url = new URL(location.href)
    next ? url.searchParams.set('name', next) : url.searchParams.delete('name')
    history.pushState(null, '', url)
    setName(next); setDraft(''); setError(''); setStatus('')
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const clean = draft.trim()
    clean ? go(clean) : setError('Please enter a name to create the wish.')
  }
  const share = async () => {
    const url = location.href
    try {
      if (navigator.share) await navigator.share({ title: `Happy New Year 2027, ${name}!`, url })
      else { await navigator.clipboard.writeText(url); setStatus('Link copied. Send it to them!') }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setStatus(`Copy this link: ${url}`)
    }
  }

  return (
    <MotionConfig reducedMotion="user">
      <Safe><Scene reveal={!!name} /></Safe>
      <AnimatePresence mode="wait">
        {!name ? (
          <motion.main key="ask" exit={{ opacity: 0, scale: 1.12, filter: 'blur(14px)' }}
            className="safe fixed inset-0 flex overflow-y-auto text-center">
            <div className="m-auto w-full max-w-xl">
              <motion.h1 {...rise(0.2)} className="cinzel gold text-4xl sm:text-6xl font-extrabold leading-tight">
                MAKE SOMEONE’S 2027 SPECIAL ✨
              </motion.h1>
              <motion.p {...rise(0.6)} className="mt-4 text-2xl italic">Who would you like to wish?</motion.p>
              <motion.form {...rise(0.9)} onSubmit={submit} noValidate className="mt-8 flex flex-col gap-4">
                <input value={draft} maxLength={40} aria-label="Their name" aria-invalid={!!error}
                  onChange={e => { setDraft(e.target.value); setError('') }} placeholder="Enter their name..."
                  autoComplete="off" enterKeyHint="go"
                  className="glass w-full rounded-full px-6 py-4 text-center text-2xl outline-none focus:ring-2 focus:ring-amber-200 placeholder:text-white/50" />
                <p role="alert" className="min-h-6 text-lg text-amber-200">{error}</p>
                <button className="btn primary">CREATE WISH ✨</button>
              </motion.form>
            </div>
          </motion.main>
        ) : (
          <motion.main key={'wish' + name} exit={{ opacity: 0 }}
            className="safe fixed inset-0 flex flex-col overflow-y-auto text-center">
            <div className="mt-auto mx-auto w-full max-w-4xl [text-shadow:0_2px_18px_#010208]">
              <h1 className="cinzel font-extrabold text-[clamp(1.3rem,min(5vw,6vh),3.2rem)]" aria-label="Happy New Year 2027">
                {'HAPPY NEW YEAR 2027'.split(' ').map((w, i) => (
                  <motion.span aria-hidden key={i} {...rise(1.4 + i * 0.18)} className="inline-block mx-[.2em]">{w}</motion.span>
                ))}
              </h1>
              {/* revealed as one piece so Arabic, Hindi and emoji names stay intact */}
              <motion.h2 initial={{ clipPath: 'inset(-30% 100% -30% 0)' }} animate={{ clipPath: 'inset(-30% 0% -30% 0)' }}
                transition={{ delay: 2.3, duration: 1.8, ease: 'easeInOut' }} className="my-2 leading-tight">
                <span className="cinzel block text-lg tracking-[.4em]">DEAR</span>
                <span dir="auto" className="gold inline-block px-3 italic font-semibold break-words max-w-full [text-shadow:none] drop-shadow-[0_0_18px_rgba(232,196,110,.5)] text-[clamp(2.8rem,min(12vw,13vh),7.5rem)]">{name}</span>
              </motion.h2>
              <motion.p {...rise(3.6)} className="text-xl sm:text-2xl italic">Wishing You Happiness, Success, Love & Beautiful Moments!</motion.p>
              <motion.p {...rise(4.2)} className="cinzel mt-2 text-sm sm:text-lg text-amber-100">MAY 2027 BE YOUR BEST YEAR YET! ✨</motion.p>
              <motion.div {...rise(4.8)} className="mt-5 flex flex-col sm:flex-row justify-center gap-3 text-sm [text-shadow:none]">
                <button className="btn primary" onClick={share}>SHARE THIS GREETING</button>
                <button className="btn glass" onClick={() => go('')}>CREATE ANOTHER WISH</button>
              </motion.div>
              <p role="status" className="min-h-6 mt-2 break-all">{status}</p>
            </div>
          </motion.main>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}
