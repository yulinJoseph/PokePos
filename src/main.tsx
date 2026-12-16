import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  Box,
  Boxes,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Dna,
  Flame,
  Globe,
  Leaf,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
  Zap,
  Droplet,
  Snowflake,
  Bug,
  Feather,
  Mountain,
  Moon,
  Ghost,
  Orbit,
  Hexagon,
  Sparkles,
  Circle,
  Swords,
  Skull,
  Gem,
  Shell,
} from 'lucide-react'
import { arrange, chainImage, defaults, label, pad, search, translated } from './model'
import { detectLocale, languages, locales, messages, type Locale } from './i18n'
import type { Catalog, Core, Mode, Slot } from './model'
import { useBoxSwipe } from './useBoxSwipe'
import './style.css'

const icons = [
  Circle,
  Circle,
  Swords,
  Feather,
  Skull,
  Mountain,
  Gem,
  Bug,
  Ghost,
  Hexagon,
  Flame,
  Droplet,
  Leaf,
  Zap,
  Orbit,
  Snowflake,
  Shell,
  Moon,
  Sparkles,
]
const colors = [
  '',
  '#8b93a4',
  '#c55a52',
  '#829ce1',
  '#ac64c5',
  '#bd8b56',
  '#b09a60',
  '#91ac33',
  '#7063ae',
  '#6189a0',
  '#f07847',
  '#489ee7',
  '#48b876',
  '#daa016',
  '#eb6b96',
  '#45bcbc',
  '#6864cd',
  '#50586a',
  '#d56fae',
]
let atlasRows = 1
const languageKey = 'pokepos-language'
function readLanguage(): Locale {
  try {
    const saved = localStorage.getItem(languageKey)
    if (saved && Object.hasOwn(languages, saved)) return saved as Locale
  } catch {
    /* Fall back to browser preferences. */
  }
  return detectLocale(navigator.languages || [navigator.language])
}
const initialLanguage = readLanguage()
const Language = createContext<Locale>(initialLanguage)
function setDocumentLanguage(locale: Locale) {
  document.documentElement.lang = locale
  document.title = 'PokePos · ' + messages[locale].title
}
function Sprite({ id }: { id: number }) {
  return (
    <span
      className="sprite"
      aria-hidden="true"
      style={{
        backgroundSize: '4000% ' + atlasRows * 100 + '%',
        backgroundPosition:
          ((id % 40) / 39) * 100 + '% ' + (Math.floor(id / 40) / (atlasRows - 1)) * 100 + '%',
      }}
    />
  )
}
function Types({ slot }: { slot: Slot }) {
  const typeNames = messages[useContext(Language)].types
  return (
    <span className="types">
      {slot.form.types.map((t) => {
        const Icon = icons[t]
        return (
          <span key={t} style={{ background: colors[t] }}>
            <Icon size={14} strokeWidth={2.6} />
            {typeNames[t]}
          </span>
        )
      })}
    </span>
  )
}
function Location({ slot: s }: { slot: Slot }) {
  const t = messages[useContext(Language)]
  return (
    <div className="location" aria-label={t.position(s)}>
      {[s.box, s.row, s.col].map((v, i) => (
        <div key={i}>
          <strong>{pad(v)}</strong>
          <span>{t.coordinates[i]}</span>
        </div>
      ))}
    </div>
  )
}
function Evolution({ slot: s }: { slot: Slot }) {
  const locale = useContext(Language)
  return (
    <div className="evolution">
      <h3>
        <Dna size={19} />
        {messages[locale].evolution}
      </h3>
      <div className="chain">
        {s.chain.map((m, i) => (
          <div key={m.id}>
            {i > 0 && <ArrowRight size={17} />}
            <Sprite id={chainImage(s, m)} />
            <span>{translated(m, locale)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
function Settings({
  flags,
  apply,
  close,
  mode,
}: {
  flags: number
  apply: (n: number) => void
  close: () => void
  mode: Mode
}) {
  const [draft, setDraft] = useState(flags)
  const t = messages[useContext(Language)]
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          apply(draft)
        }}
      >
        <div className="dialogHead">
          <h2>{t.settings}</h2>
          <button aria-label={t.close} type="button" onClick={close}>
            <X />
          </button>
        </div>
        <p>{mode === 'kanto' ? t.kantoNote : t.note}</p>
        {t.options.map(([title, note], i) => (
          <label key={i}>
            <span>
              {title}
              <small>{note}</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={!!(draft & (1 << i))}
              onChange={() => setDraft(draft ^ (1 << i))}
            />
          </label>
        ))}
        <div className="actions">
          <button type="button" onClick={() => setDraft(defaults)}>
            {t.reset}
          </button>
          <button className="primary">
            <Check size={18} />
            {t.apply}
          </button>
        </div>
      </form>
    </dialog>
  )
}
function readPrefs() {
  try {
    const p = JSON.parse(localStorage.getItem('pokepos-v1') || '{}')
    if (Object.hasOwn(messages.en.versions, p.mode) && Number.isInteger(p.flags))
      return p as { mode: Mode; flags: number }
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
  return { mode: 'sv' as Mode, flags: defaults }
}

function App({ core, catalog }: { core: Core; catalog: Catalog }) {
  const [locale, setLocale] = useState(initialLanguage)
  const t = messages[locale]
  const { versions, sections } = t
  function switchLanguage(next: Locale) {
    setLocale(next)
    setDocumentLanguage(next)
    try {
      localStorage.setItem(languageKey, next)
    } catch {
      /* This session still uses the selection. */
    }
  }
  const [{ mode, flags }, setPrefs] = useState(readPrefs)
  const [pos, setPos] = useState(0)
  const [query, setQuery] = useState('')
  const [focus, setFocus] = useState(false)
  const [cursor, setCursor] = useState(0)
  const [settings, setSettings] = useState(false)
  const [jump, setJump] = useState(false)
  const [limit, setLimit] = useState(30)
  const input = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const { slots, cells, boxes } = useMemo(
    () => arrange(core, catalog, mode, flags),
    [core, catalog, mode, flags],
  )
  const matches = useMemo(() => search(slots, query, mode, locale), [slots, query, mode, locale])
  const s = cells[pos] || slots[0]
  const grid = useBoxSwipe((step) => go(s.box + step))
  const start = (s.box - 1) * 30
  const open = focus && !!query.trim()
  const section = mode === 'sv' ? sections[s.region] : t[mode]
  useEffect(() => {
    try {
      localStorage.setItem('pokepos-v1', JSON.stringify({ mode, flags }))
    } catch {
      /* use in-memory state */
    }
  }, [mode, flags])
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => {
      if (settings || e.isComposing || e.target instanceof HTMLSelectElement) return
      if (e.key === 'Escape') {
        setJump(false)
        setFocus(false)
        input.current?.blur()
      }
      if (document.activeElement === input.current) return
      if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault()
        input.current?.focus()
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') go(s.box + (e.key === 'ArrowRight' ? 1 : -1))
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  })
  function choose(slot: Slot) {
    setPos(slot.pos)
    setFocus(false)
    setJump(false)
    setQuery('')
    input.current?.blur()
  }
  function go(n: number) {
    const slot = cells[(n - 1) * 30]
    if (slot) choose(slot)
  }
  function update(value: string) {
    setQuery(value)
    setFocus(true)
    setCursor(0)
    setLimit(30)
    if (results.current) results.current.scrollTop = 0
  }
  function change(next: Mode, bits: number) {
    const list = arrange(core, catalog, next, bits).slots
    const same = list.find(
      (x) => x.species.id === s.species.id && x.variants.some((v) => v.pic === s.form.pic),
    )
    choose(same || list.find((x) => x.species.id === s.species.id) || list[0])
    setPrefs({ mode: next, flags: bits })
    setSettings(false)
  }
  function submit() {
    if (matches[cursor]) choose(matches[cursor].slot)
    else input.current?.focus()
  }
  return (
    <Language.Provider value={locale}>
      <header>
        <div className="wrap bar">
          <div className="brand">
            <img width="39" height="39" src="./ball.svg" alt="" />
            <b>
              Poke<i>Pos</i>
            </b>
            <span>{t.title}</span>
          </div>
          <div className="tools">
            <label className="version dex">
              <span className={'edition ' + mode} />
              <span className="dexName">{versions[mode]}</span>
              <span className="dexShort">{mode === 'sv' ? t.shortSV : section}</span>
              <ChevronDown size={16} />
              <select
                aria-label={t.dex}
                value={mode}
                onChange={(e) => change(e.target.value as Mode, flags)}
              >
                {Object.entries(versions).map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="version language" title={t.language}>
              <Globe size={18} />
              <span>{languages[locale]}</span>
              <ChevronDown size={16} />
              <select
                aria-label={t.language}
                value={locale}
                onChange={(e) => switchLanguage(e.target.value as Locale)}
              >
                {locales.map((id) => (
                  <option key={id} value={id} lang={id}>
                    {languages[id]}
                  </option>
                ))}
              </select>
            </label>
            <button className="settings" aria-label={t.settings} onClick={() => setSettings(true)}>
              <SlidersHorizontal size={18} />
              <span>{t.settings}</span>
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div
          className={'search ' + (open ? 'expanded' : '')}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false)
          }}
        >
          <Search size={22} />
          <input
            ref={input}
            value={query}
            type="text"
            enterKeyHint="search"
            autoComplete="off"
            role="combobox"
            aria-label={t.search}
            aria-expanded={open}
            aria-controls="matches"
            aria-activedescendant={open ? 'r' + cursor : undefined}
            placeholder={t.hint}
            onFocus={() => {
              setFocus(true)
              setJump(false)
            }}
            onChange={(e) => update(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Enter') submit()
              if (['ArrowDown', 'ArrowUp'].includes(e.key) && matches.length) {
                e.preventDefault()
                const i = Math.max(
                  0,
                  Math.min(matches.length - 1, cursor + (e.key === 'ArrowDown' ? 1 : -1)),
                )
                setCursor(i)
                setLimit(Math.max(i + 1, limit))
                requestAnimationFrame(() =>
                  document.getElementById('r' + i)?.scrollIntoView({ block: 'nearest' }),
                )
              }
            }}
          />
          {query ? (
            <button
              aria-label={t.clear}
              onClick={() => {
                update('')
                input.current?.focus()
              }}
            >
              <X size={19} />
            </button>
          ) : (
            <kbd>/</kbd>
          )}
          <button className="primary" onClick={submit}>
            <Crosshair size={18} />
            {t.locate}
          </button>
          {open && (
            <div
              id="matches"
              role="listbox"
              className="results"
              ref={results}
              onScroll={(e) => {
                const el = e.currentTarget
                if (el.scrollTop + el.clientHeight >= el.scrollHeight - 120) setLimit(limit + 30)
              }}
            >
              <p>{matches.length ? t.results(matches.length) : t.noResults}</p>
              {matches.slice(0, limit).map(({ slot: m, via }, i) => (
                <button
                  key={m.pos}
                  aria-label={[translated(m.species, locale), label(m, locale), via, t.position(m)]
                    .filter(Boolean)
                    .join(' · ')}
                  id={'r' + i}
                  role="option"
                  aria-selected={cursor === i}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(m)}
                >
                  <Sprite id={m.form.pic} />
                  <div>
                    <b>{translated(m.species, locale)}</b> <small>{label(m, locale)}</small>
                    <span>
                      {via ? via + ' → ' : ''}
                      {locale === 'en' && !via ? '#' + pad(m.num, 3) : m.species.en} ·{' '}
                      {m.form.types.map((id) => t.types[id]).join(' / ')}
                    </span>
                  </div>
                  <em>{t.compact(m)}</em>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="workspace">
          <section className="panel board">
            <div className="toolbar">
              <div
                className="jump"
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget)) setJump(false)
                }}
              >
                <button aria-expanded={jump} onClick={() => setJump(!jump)}>
                  <Boxes size={24} />
                  <b>
                    {t.coordinates[0]} {pad(s.box)}
                  </b>
                  <ChevronDown size={17} />
                </button>
                {jump && (
                  <div className="picker">
                    {boxes.map((r, i) => (
                      <button
                        className={s.box === i + 1 ? 'active' : ''}
                        key={i}
                        onClick={() => go(i + 1)}
                      >
                        {pad(i + 1)}
                        <small>{mode === 'sv' ? sections[r] : section}</small>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <span className={'tag r' + s.region}>{section}</span>
              <nav>
                <span>
                  {s.box} / {boxes.length}
                </span>
                <button aria-label={t.previous} disabled={s.box === 1} onClick={() => go(s.box - 1)}>
                  <ChevronLeft />
                </button>
                <button
                  aria-label={t.next}
                  disabled={s.box === boxes.length}
                  onClick={() => go(s.box + 1)}
                >
                  <ChevronRight />
                </button>
              </nav>
            </div>
            <div className="grid" ref={grid}>
              <span />
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <span className={s.col === i ? 'lit' : ''} key={i}>
                  {i}
                </span>
              ))}
              {cells.slice(start, start + 30).map((m, i) => [
                i % 6 === 0 && (
                  <span className={s.row === i / 6 + 1 ? 'lit' : ''} key={'row' + i}>
                    {i / 6 + 1}
                  </span>
                ),
                m ? (
                  <button
                    className="cell"
                    key={i}
                    title={translated(m.species, locale) + ' ' + label(m, locale)}
                    aria-label={[translated(m.species, locale), label(m, locale), t.position(m)]
                      .filter(Boolean)
                      .join(' · ')}
                    aria-pressed={s.pos === m.pos}
                    onClick={() => choose(m)}
                  >
                    <Sprite id={m.form.pic} />
                    <span>
                      {translated(m.species, locale)}
                      {m.variants.length === 1 && m.form.code === 'female' ? (
                        <i className="female">♀</i>
                      ) : m.variants.length === 1 && m.form.code === 'male' ? (
                        <i>♂</i>
                      ) : null}
                    </span>
                  </button>
                ) : (
                  <div key={i} className="cell empty" aria-label={t.empty} />
                ),
              ])}
            </div>
            {mode === 'sv' ? (
              <div className="regions">
                {sections.map((name, i) => (
                  <button key={i} aria-pressed={s.region === i} onClick={() => go(boxes.indexOf(i) + 1)}>
                    <MapPin size={15} />
                    {name}
                    <small>
                      {pad(boxes.indexOf(i) + 1)}–{pad(boxes.lastIndexOf(i) + 1)}
                    </small>
                  </button>
                ))}
              </div>
            ) : (
              <div className="total">
                <Box size={16} />
                {versions[mode]} · {t.slots(slots.length)}
              </div>
            )}
          </section>
          <aside className="panel details" aria-live="polite">
            <div className="hero">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="43" />
                <path d="M7 50h26m34 0h26" />
                <circle cx="50" cy="50" r="16" />
              </svg>
              <span className="number">#{pad(s.num, 3)}</span>
              <Sprite id={s.form.pic} />
            </div>
            <div className="bio">
              <h2>{translated(s.species, locale)}</h2>
              <p>
                {[locale === 'en' ? '' : s.species.en, label(s, locale)].filter(Boolean).join(' · ')}
              </p>
              <Types slot={s} />
            </div>
            <Location slot={s} />
            <Evolution slot={s} />
          </aside>
        </div>
        <footer>
          <span>{t.rule}</span>
          <span>
            {t.slots(slots.length)} · {t.boxes(boxes.length)}
          </span>
        </footer>
      </main>
      {settings && (
        <Settings
          flags={flags}
          mode={mode}
          close={() => setSettings(false)}
          apply={(n) => change(mode, n)}
        />
      )}
    </Language.Provider>
  )
}

const root = createRoot(document.getElementById('root')!)
setDocumentLanguage(initialLanguage)
root.render(<p style={{ textAlign: 'center', margin: 32 }}>{messages[initialLanguage].loading}</p>)
Promise.all([
  fetch('./boxes.wasm')
    .then((r) => r.arrayBuffer())
    .then((b) => WebAssembly.instantiate(b)),
  fetch('./catalog.json').then((r) => r.json()),
])
  .then(([wasm, data]) => {
    atlasRows = data.rows
    root.render(<App core={wasm.instance.exports as Core} catalog={data.catalog} />)
    if (import.meta.env.PROD && location.protocol !== 'file:' && 'serviceWorker' in navigator)
      navigator.serviceWorker.register('./sw.js').catch(console.warn)
  })
  .catch(() => root.render(<p className="wrap">{messages[initialLanguage].error}</p>))
