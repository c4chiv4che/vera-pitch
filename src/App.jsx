import { useState, useEffect, useRef } from 'react'
import VoiceOrb from './VoiceOrb'
import FlowScreen from './FlowScreen'
import LogsScreen from './LogsScreen'
import AdminScreen from './AdminScreen'

const SCREENS = [
  { id: 'patient', n: '01', title: 'Vista del paciente', desc: 'La conversación con voz, en vivo', color: 'text-cyan-400' },
  { id: 'flow', n: '02', title: 'Orquestación', desc: 'Qué servicios se activan ahora', color: 'text-violet-400' },
  { id: 'logs', n: '03', title: 'Logs técnicos', desc: 'El sistema por dentro, sin trucos', color: 'text-emerald-400' },
  { id: 'admin', n: '04', title: 'Panel de control', desc: 'Pacientes, estado y ánimo', color: 'text-amber-400' },
]

const STATE_LABELS = { listen: 'escuchando…', think: 'pensando…', speak: 'hablando…' }

const AUTH_METHODS = [
  { id: 'sms', label: 'Código por SMS' },
  { id: 'dni', label: 'DNI' },
  { id: 'rut', label: 'RUT (Chile)' },
  { id: 'phone', label: 'Teléfono' },
]

const SCRIPT = [
  { who: 'user', mode: 'listen', text: 'Hola, quería sacar un turno con el doctor Ramírez.', ms: 2800 },
  { who: 'vera', mode: 'think',  text: 'Hola Martín. El doctor Ramírez es clínico, ¿verdad? Dejame ver su agenda…', ms: 3200 },
  { who: 'vera', mode: 'speak',  text: 'Justo está con todos los turnos completos esta semana.', ms: 2600 },
  { who: 'user', mode: 'listen', text: 'Uh, qué macana. ¿Y la semana que viene?', ms: 2600 },
  { who: 'vera', mode: 'speak',  text: 'Tiene lugar el martes 3 a las 10:30 o el jueves 5 a las 16:00. Si no puede esperar, el doctor Sosa atiende clínica general y tiene un hueco mañana a las 9.', ms: 4800 },
  { who: 'user', mode: 'listen', text: 'Dale, agendame con Ramírez el jueves a las 16.', ms: 2800 },
  { who: 'vera', mode: 'speak',  text: 'Listo, Martín. Te agendé con el doctor Ramírez el jueves 5 a las 16:00. Te llega la confirmación por WhatsApp.', ms: 4200 },
  { who: 'vera', mode: 'speak',  text: 'Una cosa más antes de que cortes. En tu último análisis clínico, de marzo, te marcaron una consulta con cardiología que todavía no agendaste. ¿Querés que te busque un turno ahora?', ms: 5200 },
  { who: 'user', mode: 'listen', text: 'Ah, cierto… sí, dale, buenísimo.', ms: 2600 },
  { who: 'vera', mode: 'speak',  text: 'Perfecto. La doctora Funes, cardióloga, tiene el lunes 9 a las 11:00. ¿Te sirve?', ms: 3600 },
]

function Home({ go }) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6">
      <p className="text-sm tracking-[0.3em] text-slate-500 uppercase mb-4">Centro de salud · asistente con voz</p>
      <h1 className="text-7xl font-semibold tracking-tight mb-3">Vera</h1>
      <p className="text-lg text-slate-400 mb-16 text-center max-w-md">
        Tu recepción, ahora con voz. Agendá, consultá y resolvé hablando.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full max-w-3xl">
        {SCREENS.map((s) => (
          <button
            key={s.id}
            onClick={() => go(s.id)}
            className="group text-left p-6 rounded-2xl border border-slate-800 hover:border-slate-600 bg-slate-900/40 hover:bg-slate-900/80 transition-all duration-300"
          >
            <div className="flex items-baseline gap-3 mb-2">
              <span className={`text-sm font-mono ${s.color}`}>{s.n}</span>
              <span className="text-xl font-medium">{s.title}</span>
            </div>
            <p className="text-sm text-slate-500">{s.desc}</p>
          </button>
        ))}
      </div>
    </div>
  )
}

function Bubble({ who, children, opacity = 1 }) {
  return (
    <div className={`flex ${who === 'user' ? 'justify-end' : 'justify-start'}`} style={{ opacity, transition: 'opacity 0.6s ease' }}>
      <div className={`max-w-[80%] px-4 py-3 rounded-2xl text-[15px] leading-relaxed animate-[fadeIn_0.4s_ease] ${
        who === 'user' ? 'bg-cyan-500/15 text-cyan-100 rounded-br-sm' : 'bg-slate-800/70 text-slate-200 rounded-bl-sm'
      }`}>
        <span className={`block text-[10px] uppercase tracking-wider mb-1 ${who === 'user' ? 'text-cyan-400/60' : 'text-violet-400/60'}`}>
          {who === 'user' ? 'Martín' : 'Vera'}
        </span>
        {children}
      </div>
    </div>
  )
}

function PatientScreen({ go }) {
  const [mode, setMode] = useState('listen')
  const [phase, setPhase] = useState('idle')
  const [authLog, setAuthLog] = useState([])
  const [step, setStep] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const timer = useRef(null)
  const scrollRef = useRef(null)

  function pushAuth(entry) { setAuthLog((l) => [...l, entry]) }

  function start() {
    setAuthLog([]); setStep(-1); setPlaying(false); setMode('think')
    setPhase('voiceCheck')
    pushAuth({ who: 'vera', text: 'Hola, soy Vera. Antes de ayudarte necesito identificarte. Dame un segundo que intento reconocerte por tu voz…' })
    setTimeout(() => {
      setMode('speak')
      pushAuth({ who: 'vera', text: 'No logré reconocerte por voz esta vez. No hay problema, lo hacemos de otra forma. ¿Cómo preferís identificarte?' })
      setMode('listen')
      setPhase('chooseMethod')
    }, 3200)
  }

  function chooseMethod(m) {
    pushAuth({ who: 'user', text: `Quiero identificarme con ${m.label.toLowerCase()}.` })
    setMode('think')
    if (m.id === 'sms') {
      setTimeout(() => {
        setMode('speak')
        pushAuth({ who: 'vera', text: 'Listo, te envié un código de 6 dígitos a tu teléfono. Decímelo cuando lo tengas.' })
        setMode('listen'); setPhase('otp')
      }, 1500)
    } else {
      setTimeout(() => {
        setMode('speak')
        pushAuth({ who: 'vera', text: `Perfecto. Decime tu ${m.label.toLowerCase()} para verificarlo.` })
        setMode('listen'); setPhase('otp')
      }, 1500)
    }
  }

  function sendOtp() {
    pushAuth({ who: 'user', text: 'Es 4-8-2-9-1-7.' })
    setMode('think'); setPhase('verifying')
    setTimeout(() => {
      setMode('speak')
      pushAuth({ who: 'vera', text: 'Perfecto, Martín. Identidad confirmada. ¿En qué te ayudo hoy?' })
      setMode('listen'); setPhase('authed')
      setTimeout(() => { setStep(-1); setPlaying(true) }, 1200)
    }, 2200)
  }

  function reset() {
    clearTimeout(timer.current); setPlaying(false); setStep(-1); setMode('listen'); setPhase('idle'); setAuthLog([])
  }

  useEffect(() => {
    if (!playing) return
    if (step >= SCRIPT.length - 1) { setPlaying(false); return }
    const next = step + 1
    timer.current = setTimeout(() => {
      setStep(next); setMode(SCRIPT[next].mode)
    }, step < 0 ? 400 : SCRIPT[step].ms)
    return () => clearTimeout(timer.current)
  }, [playing, step])

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [step, authLog, phase])

  const conv = SCRIPT.slice(0, step + 1)
  const allMsgs = [...authLog, ...conv.map((m) => ({ who: m.who, text: m.text }))]
  const active = phase !== 'idle'

  return (
    <div className="relative h-screen overflow-hidden flex flex-col">
      <button onClick={() => go('home')} className="absolute top-6 left-8 z-20 text-slate-400 hover:text-white transition-colors">← volver</button>

      <div className="relative h-[50vh] shrink-0">
        <div className="absolute inset-0"><VoiceOrb mode={mode} /></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 text-center pointer-events-none">
          <div className="absolute inset-0 -m-16 bg-[#0b1018] blur-2xl opacity-70 rounded-full"></div>
          <div className="relative">
            <h1 className="text-5xl font-semibold tracking-tight">Vera</h1>
            <p className="text-xs tracking-[0.35em] text-slate-400 uppercase mt-3">Voice-Enabled Receptionist Assistant</p>
            {!active && <p className="text-slate-500 text-sm mt-6">{STATE_LABELS[mode]}</p>}
          </div>
        </div>
      </div>

      <div className="relative flex-1 min-h-0">
        <div ref={scrollRef} className="h-full overflow-y-auto px-6 pb-32 pt-8"
          style={{ maskImage: 'linear-gradient(to bottom, transparent 0%, black 22%, black 100%)', WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 22%, black 100%)' }}>
          <div className="max-w-2xl mx-auto flex flex-col gap-3">
            {!active && <p className="text-center text-slate-600 text-sm pt-8">Tocá «iniciar» para ver la atención de ejemplo</p>}
            {allMsgs.map((m, i) => {
              const fromEnd = allMsgs.length - 1 - i
              const opacity = fromEnd === 0 ? 1 : fromEnd === 1 ? 0.55 : fromEnd === 2 ? 0.3 : 0.15
              return <Bubble key={i} who={m.who} opacity={opacity}>{m.text}</Bubble>
            })}

            {phase === 'chooseMethod' && (
              <div className="flex flex-wrap gap-2 justify-center pt-2 animate-[fadeIn_0.4s_ease]">
                {AUTH_METHODS.map((m) => (
                  <button key={m.id} onClick={() => chooseMethod(m)}
                    className="text-sm px-4 py-2 rounded-full border border-violet-500/40 text-violet-200 bg-violet-500/10 hover:bg-violet-500/20 transition-colors">
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            {phase === 'otp' && (
              <div className="flex justify-center pt-2 animate-[fadeIn_0.4s_ease]">
                <button onClick={sendOtp}
                  className="text-sm px-5 py-2 rounded-full border border-cyan-500/40 text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 transition-colors">
                  dictar código 4-8-2-9-1-7
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 flex gap-3">
        {phase === 'idle' && (
          <button onClick={start} className="text-sm px-5 py-2 rounded-full border border-slate-600 text-white bg-slate-800/60 hover:bg-slate-700/60 transition-colors">▶ iniciar</button>
        )}
        {phase !== 'idle' && (
          <button onClick={reset} className="text-sm px-5 py-2 rounded-full border border-slate-700 text-slate-400 hover:text-white transition-colors">↺ reiniciar</button>
        )}
      </div>
    </div>
  )
}

function Screen({ id, go }) {
  const s = SCREENS.find((x) => x.id === id)
  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex items-center gap-4 px-8 py-6 border-b border-slate-800">
        <button onClick={() => go('home')} className="text-slate-400 hover:text-white transition-colors">← volver</button>
        <span className={`text-sm font-mono ${s.color}`}>{s.n}</span>
        <span className="text-lg font-medium">{s.title}</span>
      </header>
      <div className="flex-1 flex items-center justify-center">
        <p className="text-slate-600">contenido de «{s.title}» — próximamente</p>
      </div>
    </div>
  )
}

function App() {
  const [screen, setScreen] = useState('home')
  if (screen === 'home') return <Home go={setScreen} />
  if (screen === 'patient') return <PatientScreen go={setScreen} />
  if (screen === 'flow') return <FlowScreen go={setScreen} />
  if (screen === 'logs') return <LogsScreen go={setScreen} />
  if (screen === 'admin') return <AdminScreen go={setScreen} />
  return <Screen id={screen} go={setScreen} />
}

export default App
