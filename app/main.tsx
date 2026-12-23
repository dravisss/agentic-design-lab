import { ProjectMap, Desk, Decisions, focusNow } from './Desk'
import { screenOf, selection, slotOf } from '#adl/classico/lens'
import { Investigations, type Investigation } from './Investigations'
import { SectionContext } from './SectionContext'
import { Studies } from './Continuity'
import { Archive } from './Archive'
import { Library } from './Library'
import { Pages } from './Pages'
import { SectionBrowser } from './SectionBrowser'
import {
  Projects,
  ProjectSwitcher,
  prefix,
  currentId,
  resume,
  initialReview,
} from './Projects'
import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BookOpen,
  Boxes,
  Palette,
  Layers,
  Package,
  History,
  MessageSquare,
  ArrowUpRight,
  Check,
  ArrowRight,
  Columns2,
  Info,
  PanelLeft,
  Smartphone,
  Monitor,
  Download,
  Undo2,
  X,
  Bookmark,
  MousePointer2,
  Camera,
  FolderOpen,
  ChevronRight,
  Copy,
  Maximize2,
  Minimize2,
} from 'lucide-react'
type Section = {
  id: string
  title: string
  task: string
  screens?: string[]
  studies?: string[]
  gallery?: string
}
type Product = {
  name: string
  vision: string
  problem: string
  scope: string
  principles: string[]
  questions: string[]
  references: { path: string; note: string }[]
  tokens: Record<string, string>
  brand: string
  shell: string
  data: string
  sections: Section[]
}
type Round = {
  screen?: string
  part?: string
  parts?: { round?: string; study?: string; aspect: string; note: string }[]
  study?: string
  origin?: string
  previewTheme?: number
  id: string
  section: string
  summary: string
  title: string
  date: string
  kind: string
  from: string
  alsoFrom?: string
  answers: string[]
  revision: number
}
type Target = {
  image?: string
  index?: number
  screen?: string
  node?: string
  selector: string
  quote: string
  tag: string
  x: number
  y: number
}
type Pick = { round: string; anchor: Target; context: any; shot: string }
type Note = {
  target?: { kind: string; id: string; title: string; version?: number }
  round: string
  id: string
  section: string
  anchor: Target
  context: any
  number: number
  closed: boolean
  intent?: string
  keep: boolean
  shot: boolean
  text: string
  date: string
  replies: { text: string; author: string }[]
}
type State = {
  investigations?: Investigation[]
  library?: any
  product: Product
  rounds: Round[]
  comments: Note[]
  history: {
    id: string
    type: string
    summary: string
    date: string
    revision: number
    round?: string
    changes?: object
  }[]
  choices: Record<string, string>
  inventory: Record<string, any>
  revision: number
}
const navigation = [
  ['Produto', BookOpen],
  ['Dados', Boxes],
  ['Design', Palette],
  ['Seções', Layers],
  ['Entrega', Package],
] as const
const date = (s: string) =>
  new Date(s).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
function Preview({
  theme,
  round,
  notes,
  aim,
  setAim,
  onPick,
  openNote,
  focus,
  warn,
  mobile,
}: {
  theme?: number
  round: Round
  notes: Note[]
  aim: string
  setAim: (v: string) => void
  onPick: (p: Pick) => void
  openNote: (n: Note) => void
  focus: Note | null
  warn: (msg: string) => void
  mobile: boolean
}) {
  const ref = useRef<HTMLIFrameElement>(null)
  const [src, setSrc] = useState(''),
    [ready, setReady] = useState(false)
  useEffect(() => {
    const frame = ref.current,
      box = frame?.parentElement
    if (
      !frame ||
      !box ||
      mobile ||
      (!round.study && !round.screen) ||
      box.closest('.mini')
    )
      return
    const observer = new ResizeObserver(() => {
      const w = box.clientWidth,
        h = box.clientHeight
      const k = Math.min(1, w / 1150, h / 740)
      if (!k) return
      frame.style.cssText =
        'flex:none;transform-origin:top center;width:' +
        w / k +
        'px;height:' +
        h / k +
        'px;transform:scale(' +
        k +
        ')'
    })
    observer.observe(box)
    return () => {
      observer.disconnect()
      frame.style.cssText = ''
    }
  }, [src, mobile, round.study])
  const active = aim === round.id
  function send(data: any) {
    ref.current?.contentWindow?.postMessage(data, '*')
  }
  useEffect(() => {
    let live = true
    fetch(prefix + '/view/' + round.id)
      .then((r) => r.json())
      .then((r) => {
        if (live) setSrc(r.html)
      })
      .catch(() => warn('Não foi possível carregar a rodada.'))
    return () => {
      live = false
    }
  }, [round.id])
  useEffect(() => {
    if (ready && theme != null) send({ kind: 'adl-theme', theme })
  }, [ready, theme])
  useEffect(() => {
    if (ready) send({ kind: active ? 'adl-select' : 'adl-stop' })
  }, [ready, active])
  useEffect(() => {
    if (!ready) return
    if (focus) send({ kind: 'restore', context: focus.context || {} })
  }, [ready, focus])
  useEffect(() => {
    if (!ready) return
    let timer = setTimeout(
      () =>
        send({
          kind: 'adl-notes',
          focus: focus?.round === round.id ? focus.id : undefined,
          notes: notes
            .filter(
              (n) => n.round === round.id && (!n.closed || n.id === focus?.id),
            )
            .map(({ id, number, anchor }) => ({
              id,
              number,
              anchor,
              text: 'Comentário ' + number,
            })),
        }),
      focus ? 190 : 5,
    )
    return () => clearTimeout(timer)
  }, [ready, notes, focus, round.id])
  useEffect(() => {
    function receive(e: MessageEvent) {
      if (e.source !== ref.current?.contentWindow || e.origin !== 'null') return
      const d = e.data || {}
      if (
        d.kind === 'adl-pick' &&
        active &&
        typeof d.anchor?.selector === 'string'
      ) {
        setAim('')
        onPick({
          anchor: d.anchor,
          context: d.context,
          round: round.id,
          shot: d.shot,
        })
      }
      if (d.kind === 'adl-thread') {
        const n = notes.find((n) => n.round === round.id && n.id === d.id)
        if (n) openNote(n)
      }
      if (d.kind === 'adl-lost')
        warn(
          'O elemento não apareceu nesta tela. Confira a captura e o trecho.',
        )
      if (d.kind === 'adl-escape' && active) setAim('')
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [notes, active, onPick])
  return (
    <div
      className={'frame ' + (mobile ? 'phone ' : '') + (active ? 'aim' : '')}
    >
      {src && (
        <iframe
          ref={ref}
          title={round.title}
          sandbox="allow-scripts"
          srcDoc={src}
          onLoad={() => setReady(true)}
        />
      )}
    </div>
  )
}
function ReferencePanel({
  label,
  title,
  children,
}: {
  label: string
  title: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  return (
    <>
      <button
        aria-label={label}
        className="reference-trigger"
        aria-haspopup="dialog"
        title={label}
        onClick={() => ref.current?.showModal()}
      >
        <Info />
        <span>{label}</span>
      </button>
      <dialog
        className="reference-panel"
        ref={ref}
        aria-label={title}
        onKeyDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          if (e.target === e.currentTarget) ref.current?.close()
        }}
      >
        <div
          onClick={(e) => {
            if (
              (e.target as HTMLElement).closest('a,button:not([aria-expanded])')
            )
              ref.current?.close()
          }}
        >
          <div className="line">
            <h2>{title}</h2>
            <button aria-label="Fechar" onClick={() => ref.current?.close()}>
              <X />
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  )
}
function App() {
  const [hideRounds, collapseRounds] = useState(false)
  const [query0] = useState(() => new URLSearchParams(location.search))
  const [locked, lock] = useState(query0.has('lock') && query0.has('compare'))
  const [themes, setThemes] = useState<Record<string, number>>(() => {
    const m: Record<string, number> = {}
    if (query0.has('theme'))
      m[query0.get('round')!] = Number(query0.get('theme'))
    if (query0.has('themeB'))
      m[
        query0.has('lock') ? query0.get('round') + '@B' : query0.get('compare')!
      ] = Number(query0.get('themeB'))
    return m
  })
  const [subject, aimAt] = useState<{
    point?: any
    kind: string
    id: string
    title: string
    version?: number
  } | null>(null)
  const [initial, jump] = useState<{ kind: string; id: string } | undefined>(
    query0.has('archive') && query0.has('item')
      ? { kind: 'surface', id: query0.get('item')! }
      : query0.has('kind')
        ? { kind: query0.get('kind')!, id: query0.get('item') || '' }
        : undefined,
  )
  const [archive, setArchive] = useState(query0.has('archive'))
  function design(kind = '', id = '') {
    setArchive(kind === 'surface')
    jump(kind ? { kind, id } : undefined)
    navigate(2)
  }
  function annotate(kind: string, id: string, title: string, point?: any) {
    aimAt({
      point,
      kind,
      id: String(id),
      title,
      version:
        kind === 'investigation'
          ? current.current?.investigations?.find((x) => x.id === id)?.version
          : undefined,
    })
    show('annotate')
  }

  const [d, set] = useState<State | null>(null),
    [page, go] = useState(
      query0.has('map')
        ? 7
        : query0.has('study') || (query0.has('screen') && !query0.has('round'))
          ? 8
          : query0.has('delivery')
            ? 4
            : query0.has('data')
              ? 1
              : query0.has('studies')
                ? 5
                : query0.has('design') || archive || initial
                  ? 2
                  : 0,
    ),
    [sec, section] = useState(''),
    [first, left] = useState(''),
    [second, right] = useState(''),
    [mobile, screen] = useState(query0.has('mobile')),
    [full, max] = useState(false)
  const [drawer, show] = useState(initialReview ? 'notes' : ''),
    [noteId, thread] = useState(''),
    [filter, closed] = useState(false),
    [aim, setAim] = useState(''),
    [draft, edit] = useState<Pick | null>(null),
    [target, focus] = useState<Note | null>(null)
  const [message, warn] = useState(''),
    [busy, working] = useState(false),
    [isOffline, offline] = useState(false),
    [announce, announceRound] = useState('')
  const current = useRef<State | null>(null)
  useEffect(() => {
    if (!d) return
    let q = new URLSearchParams()
    if (page === 3) {
      const a =
        d.rounds.find((r) => r.id === first) ||
        d.rounds.find((r) => r.section === sec) ||
        (!sec
          ? d.rounds.find((r) => !d.library?.baseline?.retired.includes(r.id))
          : null)
      if (a) {
        q.set('round', a.id)
        const origin = query0.get('screen')
        const sid =
          origin &&
          d.product.sections
            .find((s) => s.id === a.section)
            ?.screens?.includes(origin)
            ? origin
            : screenOf(d, a)
        if (sid) q.set('screen', sid)
        if (themes[a.id] != null) q.set('theme', String(themes[a.id]))
        if (second) {
          q.set('compare', second)
          if (locked) q.set('lock', '1')
          const val = themes[locked ? a.id + '@B' : second]
          if (val != null) q.set('themeB', String(val))
        }
        if (target) q.set('comment', target.id)
        if (mobile) q.set('mobile', '1')
      } else if (sec) q.set('section', sec)
    } else if (page === 8) q = new URLSearchParams(query0)
    else if (page === 7) {
      q.set('map', '1')
      if (new URLSearchParams(location.search).get('production') === '1')
        q.set('production', '1')
    }
    else if (page === 4) q.set('delivery', '1')
    else if (page === 1) q.set('data', '1')
    else if (page === 5)
      q.set(
        'studies',
        new URLSearchParams(location.search).get('studies') || '',
      )
    else if (page === 6) {
      q.set(
        'investigation',
        query0.get('investigation') || d.investigations?.[0]?.id || '',
      )
      if (query0.has('v')) q.set('v', query0.get('v')!)
    } else if (page === 2) {
      if (archive && query0.has('shot')) q.set('shot', query0.get('shot')!)
      if (archive) q.set('archive', '1')
      else if (!initial) q.set('design', '1')
      else q.set('kind', initial.kind)
      if (initial?.id) q.set('item', initial.id)
    }
    if (
      (page === 7 || page === 0) &&
      new URLSearchParams(location.search).has('future')
    )
      q.set('future', '1')
    const query = q.size ? '?' + q.toString() : ''
    window.history.replaceState(null, '', location.pathname + query)
    const sync = () => {
      if ([3, 8, 6].includes(page) || (page === 2 && initial?.id))
        focusNow(location.search)
    }
    sync()
    window.addEventListener('focus', sync)
    return () => window.removeEventListener('focus', sync)
  }, [
    !!d,
    page,
    sec,
    first,
    second,
    locked,
    themes,
    mobile,
    target,
    archive,
    initial,
  ])
  const savedKey = 'adl:resume:' + currentId
  useEffect(() => {
    if (!d || !currentId || page !== 3) return
    const r =
      d.rounds.find((r) => r.id === first) ||
      d.rounds.find((r) => r.section === sec) ||
      (!sec ? d.rounds[0] : null)
    if (!r) return
    try {
      localStorage.setItem(
        savedKey,
        JSON.stringify({ round: r.id, compare: second }),
      )
    } catch {}
  }, [d, first, second, page, sec])
  function apply(next: State) {
    let prev = current.current
    if (prev && prev.revision >= next.revision) return
    if (prev && next.rounds[0]?.id !== prev.rounds[0]?.id)
      announceRound(next.rounds[0].id)
    if (!prev && next.investigations?.length && query0.has('investigation'))
      go(6)
    const liveRounds = next.rounds.filter(
      (r) => !next.library?.baseline?.retired.includes(r.id),
    )
    if (!prev) {
      const query = new URLSearchParams(location.search)
      if (resume && !query.has('round') && !query.has('section')) {
        try {
          const saved = JSON.parse(localStorage.getItem(savedKey) || 'null')
          if (saved && liveRounds.some((r) => r.id === saved.round)) {
            query.set('round', saved.round)
            if (saved.compare) query.set('compare', saved.compare)
          }
        } catch {}
      }
      const request = query.get('round')
      const target = next.product.sections.find(
        (s) => s.id === query.get('section'),
      )
      if (target && !request) {
        go(3)
        section(target.id)
        left(liveRounds.find((r) => r.section === target.id)?.id || '')
        right('')
      }
      const first = request
        ? next.rounds.find((r) => r.id === request)
        : resume && !target
          ? liveRounds[0]
          : null
      const second = next.rounds.find(
        (r) =>
          r.id === query.get('compare') &&
          r.section === first?.section &&
          r.id !== first?.id,
      )
      if (first) {
        go(3)
        section(first.section)
        left(first.id)
        right(second?.id || '')
        const origin = next.comments.find(
          (n) => n.id === query.get('comment') && n.round === first.id,
        )
        if (origin) focus(origin)
      }
      if (request && !first) warn('Rodada não encontrada neste projeto.')
      else if (query.get('compare') && !second)
        warn('A comparação precisa de duas rodadas da mesma seção.')
    }
    current.current = next
    set(next)
  }
  useEffect(() => {
    let live = true
    async function poll() {
      try {
        const r = await fetch(
          prefix + '/state?since=' + (current.current?.revision ?? -1),
        )
        if (!r.ok) throw Error()
        if (r.status !== 204) {
          let next = await r.json()
          if (live) apply(next)
        }
        offline(false)
      } catch {
        offline(true)
      }
    }
    poll()
    let interval = setInterval(poll, 1700)
    return () => {
      live = false
      clearInterval(interval)
    }
  }, [])
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => warn(''), 4100)
      return () => clearTimeout(timer)
    }
  }, [message])
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (aim) setAim('')
        else if (drawer) show('')
        else max(false)
      }
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [aim, drawer])
  async function feedback(body: object) {
    working(true)
    try {
      const res = await fetch(prefix + '/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, revision: d?.revision }),
      })
      const next = await res.json()
      if (!res.ok) throw Error(next.error || 'Falha ao salvar')
      apply(next)
      return next as State
    } catch (e) {
      warn(String(e))
    } finally {
      working(false)
    }
  }
  if (!d)
    return (
      <main>
        {isOffline
          ? 'Servidor local indisponível. Reconectando…'
          : 'Abrindo o laboratório…'}
      </main>
    )
  const { product: p, rounds: allRounds, comments, choices, history } = d
  const baseline = d.library?.baseline
  const hasScreens = !!d.library?.screens?.length
  const legacy = baseline && (page === 3 || page === 4)
  const rounds = allRounds.filter((r) => !baseline?.retired.includes(r.id))
  const archivedView = baseline?.retired.includes(first)
  const get = (id: string) => allRounds.find((r) => r.id === id),
    find = (id: string) => p.sections.find((s) => s.id === id)
  const area = find(sec) || find(rounds[0]?.section) || p.sections[0],
    versions = (
      archivedView
        ? allRounds.filter((r) => baseline.retired.includes(r.id))
        : rounds
    ).filter((r) => r.section === area?.id)
  const a = versions.find((r) => r.id === first) || versions[0],
    b = versions.find((r) => r.id === second && r !== a)
  const n = comments.find((n) => n.id === noteId)
  function navigate(i: number) {
    lock(false)
    if (i !== 3 && archivedView) {
      left('')
      right('')
    }

    go(i)
    setAim('')
    show('')
    focus(null)
    if (i !== 3 || page !== 3) {
      max(false)
      window.scrollTo(0, 0)
    }
  }
  function open(id: string, alt = '', note: Note | null = null) {
    const r = get(id)
    if (!r) return
    if (note?.context?.previewTheme != null)
      setThemes((old) => ({ ...old, [id]: note.context.previewTheme }))
    section(r.section)
    left(id)
    right(alt)
    navigate(3)
    focus(note)
    announceRound('')
  }
  function enter(s: Section) {
    section(s.id)
    left(rounds.find((r) => r.section === s.id)?.id || '')
    right('')
    navigate(3)
  }
  function openNote(note: Note) {
    thread(note.id)
    show('thread')
    setAim('')
  }
  function row(title: string, sub: string, click: () => void, key = title) {
    return (
      <button key={key} className="line link" onClick={click}>
        <span>
          <strong>{title}</strong>
          <small>{sub}</small>
        </span>
        <ChevronRight />
      </button>
    )
  }
  function empty(t: string) {
    return (
      <div className="empty">
        <FolderOpen />
        <h2>{t}</h2>
        <p>
          O agente pode ler o inventário, registrar uma pergunta e preparar uma
          primeira versão.
        </p>
        <button className="outline" onClick={() => show('guide')}>
          Como começar <ArrowRight />
        </button>
      </div>
    )
  }
  const identities =
    d.library?.studies?.filter((s: any) => s.theme != null) || []
  function preview(r: Round, mirror = false) {
    const slot = mirror ? r.id + '@B' : r.id
    const theme = themes[slot] ?? r.previewTheme
    const prior = rounds.find(
      (x) => x.id !== r.id && selection(d, x) && slotOf(d, x) === slotOf(d, r),
    )
    return (
      <article
        className={'version ' + (r.screen ? 'screen-version' : '')}
        key={r.id}
      >
        <div className="review-bar">
          <strong title={r.title}>{r.title}</strong>
          <ReferencePanel label="Detalhes" title={r.title}>
            <div className="line strip">
              <p>{r.summary}</p>
              <small>
                {r.origin ? (
                  <a
                    className="source-link"
                    href={r.origin}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Estudo original ↗
                  </a>
                ) : (
                  <>
                    {r.kind === 'react' ? 'React' : 'HTML'} · {r.id}
                  </>
                )}
              </small>
            </div>
            {r.parts?.length && (
              <details className="desk-parts">
                <summary>O que veio de cada estudo</summary>
                {r.parts.map((part, i) => (
                  <p key={i}>
                    <strong>{part.aspect} · </strong>
                    {part.note}{' '}
                    <a
                      href={
                        prefix +
                        '/?' +
                        (part.round
                          ? 'round=' + part.round
                          : 'study=' + part.study)
                      }
                    >
                      Ver origem ↗
                    </a>
                  </p>
                ))}
              </details>
            )}
            {r.from && (
              <div className="flex strip">
                <small>{r.alsoFrom ? 'Combina' : 'Deriva de'}</small>
                {[r.from, r.alsoFrom].map(
                  (id) =>
                    id && (
                      <button key={id} onClick={() => open(r.id, id)}>
                        {d?.rounds.find((x) => x.id === id)?.title || id} ↗
                      </button>
                    ),
                )}
              </div>
            )}
          </ReferencePanel>
          <div className="review-actions">
            {theme != null && identities.length > 0 && (
              <div className="preview-identity">
                <label title="Identidade na prévia">
                  <Palette />
                  <select
                    aria-label="Identidade na prévia"
                    value={theme}
                    onChange={(e) =>
                      setThemes({ ...themes, [slot]: Number(e.target.value) })
                    }
                  >
                    {identities.map((s: any) => (
                      <option value={s.theme} key={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </label>
                {theme !== r.previewTheme && (
                  <button
                    title="Restaurar identidade da entrega"
                    aria-label="Restaurar identidade da entrega"
                    onClick={() =>
                      setThemes({ ...themes, [slot]: r.previewTheme! })
                    }
                  >
                    <Undo2 />
                  </button>
                )}
              </div>
            )}
            <button
              className={aim === slot ? 'hot' : ''}
              onClick={() => {
                focus(null)
                setAim(aim === slot ? '' : slot)
              }}
            >
              <MousePointer2 />
              {aim === slot ? 'Cancelar' : 'Comentar'}
            </button>
            <button
              disabled={busy || !!archivedView || theme !== r.previewTheme}
              title={
                theme !== r.previewTheme
                  ? 'Para entregar esta variação, peça ao agente uma rodada com esta identidade.'
                  : undefined
              }
              className={selection(d, r) ? 'chosen' : 'outline'}
              onClick={() =>
                feedback({
                  action: selection(d, r) ? 'release' : 'choose',
                  round: r.id,
                })
              }
            >
              {selection(d, r) ? (
                <>
                  <Undo2 /> Reabrir escolha
                </>
              ) : (
                <>
                  <Bookmark />
                  {theme !== r.previewTheme ? 'Prévia temporária' : 'Escolher'}
                </>
              )}
            </button>
          </div>
        </div>
        <Preview
          theme={theme}
          round={r}
          notes={comments}
          aim={aim === slot ? r.id : ''}
          setAim={setAim}
          mobile={mobile}
          warn={warn}
          focus={
            target && (target.round === r.id || r.answers.includes(target.id))
              ? target
              : null
          }
          openNote={openNote}
          onPick={(pick) => {
            edit(
              theme == null
                ? pick
                : {
                    ...pick,
                    context: { ...pick.context, previewTheme: theme },
                  },
            )
            show('draft')
          }}
        />
        {prior && (
          <small className="desk-replace">
            Ao escolher, você substitui “{prior.title}” nesta parte. A versão
            continua disponível.
          </small>
        )}
      </article>
    )
  }
  const newest = rounds[0],
    activeNotes = comments.filter((c) => !c.closed)
  const sectionContext = (
    <>
      {hasScreens && area && (
        <div className="flex desk-back">
          <a href={prefix + '/?map=1'}>← Todas as telas</a>
          {area.screens?.map((id) => (
            <a key={id} href={prefix + '/?screen=' + id}>
              {d.library.labels?.[id] ||
                d.library.screens.find((x: any) => x.id === id)?.title}{' '}
              ↗
            </a>
          ))}
          {a && screenOf(d, a) && (
            <a href={prefix + '/?screen=' + screenOf(d, a) + '&split=' + a.id}>
              Comparar com hoje
            </a>
          )}
        </div>
      )}
      {area && <p className="task">{area.task}</p>}
      {area && !archivedView && (
        <SectionContext
          key={area.id}
          area={area}
          sections={p.sections}
          data={d.library || {}}
          notes={d.investigations || []}
          design={design}
          versions={versions}
          open={open}
        />
      )}
    </>
  )
  const sectionsUI = (mode: 'product' | 'workspace' | 'delivery') => (
    <SectionBrowser
      sections={p.sections}
      active={area?.id}
      rounds={rounds}
      choices={choices}
      notes={comments}
      onSelect={enter}
      mode={mode}
      projectId={currentId}
    />
  )
  const columns = (
    <div className="grid">
      <section>
        <h2>Seções</h2>
        {p.sections.length > 6
          ? sectionsUI('product')
          : p.sections.map((s) =>
              row(
                s.title,
                choices[s.id]
                  ? 'Escolha · ' + get(choices[s.id])?.title
                  : s.task,
                () => enter(s),
                s.id,
              ),
            )}
      </section>
      <section>
        <h2>Em aberto</h2>
        {activeNotes
          .slice(0, 3)
          .map((n) =>
            row(
              '#' + n.number + '　' + n.text,
              n.target?.title || get(n.round)?.title || '',
              () => openNote(n),
              n.id,
            ),
          )}
        {d.investigations
          ?.filter((x, i, rows) => rows.findIndex((y) => y.id === x.id) === i)
          .map((x) => (
            <a
              className="flow-question"
              key={x.id}
              href={prefix + '/?investigation=' + x.id}
            >
              <small>{x.title}</small>
              {x.question}
            </a>
          ))}
        {!d.investigations?.length &&
          p.questions.map((q, i) => <p key={i}>{q}</p>)}
        {!activeNotes.length && !p.questions.length && (
          <p>Nenhuma questão registrada.</p>
        )}
      </section>
    </div>
  )
  return (
    <>
      <header className={page === 3 ? 'review-header' : undefined}>
        <div className="wrap line">
          <div className="flex">
            <button
              className="brand"
              title={prefix ? 'Todos os projetos' : 'Produto'}
              onClick={() => (prefix ? location.assign('/') : navigate(0))}
            >
              <img width="28" height="28" alt="" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2IiBmaWxsPSIjMTAzOTJmIiBjb2xvcj0iIzEwMzkyZiI+PHRpdGxlPkFnZW50aWMgRGVzaWduIExhYjwvdGl0bGU+PHBhdGggZD0iTTM2IDIwNyAxMDMgNjJRMTI4IDkgMTUzIDYyTDIxMyAxOTFRMjIyIDIxMSAxOTggMjExSDE2NlExMzAgMjExIDEzMCAxNTUiIGZpbGw9Im5vbmUiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2Utd2lkdGg9IjMyIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48Y2lyY2xlIGN4PSIzNiIgY3k9IjIwNyIgcj0iMjgiLz48Y2lyY2xlIGN4PSIxMzAiIGN5PSIxNTAiIHI9IjI5IiBmaWxsPSIjY2M0ODIzIi8+PC9zdmc+" />Design Lab
            </button>
            <ProjectSwitcher name={p.name} />
          </div>
          <div className="flex">
            <button onClick={() => show('notes')}>
              <MessageSquare />
              Revisão · {activeNotes.length}
            </button>
            <button onClick={() => show('history')}>
              <History />
              {d.investigations?.length ? 'Histórico' : 'Memória'}
            </button>
            <button className="dark" onClick={() => show('guide')}>
              <BookOpen />
              Agentes
            </button>
          </div>
        </div>
        <nav className="wrap">
          {hasScreens ? (
            <>
              {(
                [
                  [0, 'Projeto', BookOpen],
                  [7, 'Telas', Layers],
                  [2, 'Design', Palette],
                  [5, 'Acervo', FolderOpen],
                  [4, 'Entrega', Package],
                ] as const
              ).map(([i, t, Icon]) =>
                i === 5 && !d.library?.studies?.length ? null : (
                  <button
                    key={i}
                    aria-current={
                      i === page || (i === 7 && [3, 8].includes(page))
                        ? 'page'
                        : undefined
                    }
                    onClick={() => (i === 2 ? design() : navigate(i))}
                  >
                    <Icon />
                    {t}
                  </button>
                ),
              )}
            </>
          ) : (
            <>
              {navigation.map(([t, Icon], i) => (
                <button
                  key={t}
                  aria-current={i === page ? 'page' : undefined}
                  onClick={() => (i === 2 ? design() : navigate(i))}
                >
                  <Icon />
                  {t}
                </button>
              ))}
              {!!d.investigations?.length && (
                <button
                  aria-current={page === 6 ? 'page' : undefined}
                  onClick={() => navigate(6)}
                >
                  Investigações
                </button>
              )}
              {!!d.library?.studies?.length && (
                <button
                  aria-current={page === 5 ? 'page' : undefined}
                  onClick={() => navigate(5)}
                >
                  Estudos
                </button>
              )}
            </>
          )}
        </nav>
      </header>
      <main
        className={
          'wrap ' + (page === 3 ? 'review-space ' : '') + (full ? 'full' : '')
        }
      >
        {isOffline && (
          <p role="alert">Conexão local interrompida. Tentando reconectar…</p>
        )}
        {announce && (
          <div className="notice line round-alert">
            <strong>Nova rodada · {get(announce)?.title}</strong>
            <button onClick={() => open(announce)}>
              Ver proposta <ArrowRight />
            </button>
          </div>
        )}
        {page === 6 && d.investigations?.length && (
          <Investigations
            rounds={rounds}
            rows={d.investigations}
            vision={p.vision}
            name={p.name}
            notes={comments}
            annotate={annotate}
            thread={(id) => openNote(comments.find((x) => x.id === id)!)}
          />
        )}
        {page === 5 && d.library?.studies?.length > 0 && (
          <Studies
            data={d.library}
            sections={p.sections}
            rounds={rounds}
            open={(id: string, t?: number) => {
              if (t != null) setThemes((old) => ({ ...old, [id]: t }))
              open(id)
            }}
          />
        )}
        {legacy && a && baseline.retired.includes(a.id) && (
          <p className="notice">
            Ensaio gerado pelo agente e arquivado. Esta versão não representa o
            produto atual nem integra a coleção original.{' '}
            <a href={prefix + '/?studies'}>Abrir estudos de redesign</a>
          </p>
        )}
        {page === 8 && (
          <Desk
            d={d}
            preview={preview}
            annotate={annotate}
            thread={openNote}
            guide={() => show('guide')}
          />
        )}
        {page === 7 && <ProjectMap d={d} />}
        {page === 0 && hasScreens && (
          <>
            <ProjectMap d={d} home />

            <details>
              <summary>Visão, princípios e questões em aberto</summary>
              <p>{p.problem}</p>
              {[...p.principles, ...p.questions].map((x) => (
                <p key={x}>{x}</p>
              ))}
              <p>{p.scope}</p>
            </details>
          </>
        )}
        {page === 0 && !hasScreens && (
          <>
            <section className="hero">
              <div>
                <small className="kicker">Visão do produto</small>
                <h1>{p.name}</h1>
                <p>
                  {p.vision ||
                    'O inventário está pronto. A visão vai aparecer aqui conforme a conversa avançar.'}
                </p>
                <div className="flex">
                  {newest && (
                    <button className="primary" onClick={() => open(newest.id)}>
                      Experimentar <ArrowRight />
                    </button>
                  )}
                  {newest &&
                    rounds.some(
                      (r) => r.section === newest.section && r !== newest,
                    ) && (
                      <button
                        onClick={() =>
                          open(
                            newest.id,
                            newest.from ||
                              rounds.find(
                                (r) =>
                                  r !== newest && r.section === newest.section,
                              )!.id,
                          )
                        }
                      >
                        <Columns2 />
                        Comparar
                      </button>
                    )}
                  {!newest && (
                    <button className="primary" onClick={() => show('guide')}>
                      Começar com um agente <ArrowRight />
                    </button>
                  )}
                </div>
              </div>
              {newest ? (
                <button className="cover" onClick={() => open(newest.id)}>
                  <div className="mini" inert>
                    <Preview
                      key={newest.id}
                      round={newest}
                      notes={[]}
                      aim=""
                      setAim={() => {}}
                      mobile={false}
                      warn={warn}
                      focus={null}
                      openNote={() => {}}
                      onPick={() => {}}
                    />
                  </div>
                  <span className="line">
                    {newest.study ? 'Estudo · ' : ''}
                    {find(newest.section)?.title} · {newest.title}
                    <ArrowUpRight />
                  </span>
                </button>
              ) : (
                <div className="paper">
                  <FolderOpen />
                  <h2>Inventário inicial</h2>
                  <p>
                    {d.inventory.guides.length} guias ·{' '}
                    {d.inventory.screens.length} telas possíveis ·{' '}
                    {d.inventory.design.length} arquivos visuais
                  </p>
                  <button onClick={() => navigate(1)}>
                    Examinar fontes <ArrowRight />
                  </button>
                </div>
              )}
            </section>
            {d.library?.screens?.length > 0 && (
              <div className="flow-links">
                <strong>Produto atual</strong>
                <button onClick={() => design('screen')}>
                  {d.library.screens.length} telas
                </button>
                {!!d.library.surfaces?.length && (
                  <button onClick={() => design('surface')}>
                    Inventário visual · {d.library.surfaces.length}
                  </button>
                )}
                <button onClick={() => design('component')}>
                  Componentes · {d.library.components?.length || 0}
                </button>
                <button onClick={() => design('token')}>Fundamentos</button>
                {baseline?.brand && (
                  <a href={baseline.brand} target="_blank" rel="noreferrer">
                    Marca atual ↗
                  </a>
                )}
              </div>
            )}
            {columns}
            <details>
              <summary>Problema, princípios e limites</summary>
              <p>{p.problem}</p>
              {p.principles.map((x, i) => (
                <p key={i}>↳ {x}</p>
              ))}
              <p>{p.scope}</p>
            </details>
          </>
        )}
        {page === 1 && (
          <>
            <h1>Dados e fontes</h1>
            {p.shell && (
              <>
                <h2>Navegação</h2>
                <p>{p.shell}</p>
              </>
            )}
            <h2>Modelo de dados</h2>
            <p>{p.data || 'Modelo de dados em aberto.'}</p>
            <div className="grid">
              <section>
                <h2>Inventário do projeto</h2>
                <small>
                  Indícios encontrados por nome de arquivo ·{' '}
                  {date(d.inventory.date)}{' '}
                  {d.inventory.limited ? '· inventário parcial' : ''}
                </small>
                {Object.entries({
                  guides: 'Guias',
                  manifests: 'Tecnologias',
                  screens: 'Telas possíveis',
                  design: 'Design',
                  docs: 'Documentação',
                }).map(([k, title]) => (
                  <details key={k}>
                    <summary>
                      {title} · {d.inventory[k].length}
                    </summary>
                    {d.inventory[k].map((f: string) => (
                      <code key={f}>{f}</code>
                    ))}
                  </details>
                ))}
              </section>
              <section>
                <h2>Referências</h2>
                {p.references.map((x, i) => (
                  <div key={i}>
                    <code>{x.path}</code>
                    <p>{x.note}</p>
                  </div>
                ))}
                {!p.references.length && (
                  <p>
                    O agente pode acrescentar fontes locais e pesquisa externa.
                  </p>
                )}
              </section>
            </div>
          </>
        )}
        {baseline && page === 2 && !archive && (
          <div className="flex">
            <small>
              Leitura do código · {baseline.revision} · Vínculos inferidos por
              importação
            </small>
            {identities.length > 0 && (
              <a
                className="source-link"
                href={
                  prefix +
                  '/?studies=' +
                  encodeURIComponent(identities[0].group)
                }
              >
                Ver estudos de marca
              </a>
            )}
            {baseline.brand && (
              <a
                className="source-link"
                href={baseline.brand}
                target="_blank"
                rel="noreferrer"
              >
                Marca atual ↗
              </a>
            )}
          </div>
        )}
        {page === 2 &&
          (archive ? (
            <Archive
              d={d}
              thread={openNote}
              data={d.library || {}}
              initial={initial}
              design={design}
              annotate={annotate}
            />
          ) : (
            <Library
              key={initial ? initial.kind + initial.id : 'home'}
              data={d.library || {}}
              product={p}
              rounds={rounds}
              notes={comments
                .filter((c) => c.target)
                .map((c) => ({ ...c, ...c.target, commentId: c.id }))}
              open={open}
              compare={(a: string, b: string) => open(a, b)}
              annotate={annotate}
              initial={initial}
              archive={(id?: string) => design('surface', id)}
            />
          ))}
        {page === 3 && (
          <>
            <div className="line heading">
              <div className="review-location">
                {!full && !b && a && (
                  <button
                    className="rail-toggle"
                    aria-label={
                      hideRounds ? 'Mostrar rodadas' : 'Ocultar rodadas'
                    }
                    title={hideRounds ? 'Mostrar rodadas' : 'Ocultar rodadas'}
                    aria-expanded={!hideRounds}
                    onClick={() => collapseRounds(!hideRounds)}
                  >
                    <PanelLeft />
                  </button>
                )}
                {p.sections.length > 1 && sectionsUI('workspace')}
                <h1 title={area?.title}>{area?.title || 'Seções'}</h1>
              </div>
              <div className="flex">
                {area && a && (
                  <ReferencePanel label="Contexto" title={area.title}>
                    {sectionContext}
                  </ReferencePanel>
                )}
                {versions.length > 1 && (
                  <button
                    className="outline"
                    onClick={() => {
                      lock(false)
                      right(
                        b ? '' : a.from || versions.find((v) => v !== a)!.id,
                      )
                      setAim('')
                    }}
                  >
                    <Columns2 />
                    {b ? 'Sair da comparação' : 'Comparar'}
                  </button>
                )}
                {b && a.previewTheme != null && (
                  <button
                    aria-pressed={locked}
                    onClick={() => {
                      lock(!locked)
                      setAim('')
                      focus(null)
                    }}
                  >
                    {locked ? 'Desfixar estrutura A' : 'Fixar estrutura A'}
                  </button>
                )}
                {a && (
                  <button onClick={() => screen(!mobile)}>
                    {mobile ? (
                      <>
                        <Monitor />
                        Desktop
                      </>
                    ) : (
                      <>
                        <Smartphone />
                        Celular
                      </>
                    )}
                  </button>
                )}
                {a && (
                  <button onClick={() => max(!full)}>
                    {full ? (
                      <>
                        <Minimize2 />
                        Voltar
                      </>
                    ) : (
                      <>
                        <Maximize2 />
                        Imersão
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
            {!a && sectionContext}
            {aim && (
              <div className="notice aim-hint" role="status">
                Clique no elemento para comentar. Shift seleciona o bloco acima.
                Esc cancela.
              </div>
            )}
            {a ? (
              <div
                className={
                  'workspace ' +
                  (b ? 'compare' : hideRounds || full ? 'wide-preview' : '')
                }
              >
                {!b && (
                  <aside>
                    <div className="line round-count">
                      <strong>Rodadas</strong>
                      <small>{versions.length}</small>
                    </div>
                    <Pages
                      key={area?.id}
                      items={versions}
                      selected={versions.indexOf(a)}
                      label="Buscar rodada"
                      index={(r) =>
                        [
                          r.title,
                          r.id,
                          r.summary,
                          selection(d, r) ? 'escolhida' : '',
                          comments.some((c) => !c.closed && c.round === r.id)
                            ? 'pendente'
                            : '',
                        ].join(' ')
                      }
                      render={(r) => (
                        <button
                          key={r.id}
                          className="card"
                          title={r.summary}
                          aria-pressed={a === r}
                          onClick={() => open(r.id)}
                        >
                          <strong>
                            {selection(d, r) && (
                              <Check aria-label="Escolhida" />
                            )}
                            {r.title}
                          </strong>
                          <small>
                            {comments.some((c) => !c.closed && c.round === r.id)
                              ? '● Pendente · '
                              : ''}
                            {r.summary}
                          </small>
                        </button>
                      )}
                    />
                  </aside>
                )}
                {[a, ...(b ? [locked ? a : b] : [])].map((r, i) => (
                  <section key={i + ':' + r.id}>
                    {b && locked && (
                      <strong className="line strip">
                        {i
                          ? 'B · Mesma estrutura, outra identidade'
                          : 'A · Estrutura fixa'}
                      </strong>
                    )}
                    {b &&
                      !locked &&
                      (versions.length > 7 ? (
                        <details className="version-picker">
                          <summary>
                            {i ? 'B' : 'A'} · {r.title}
                          </summary>
                          <Pages
                            items={versions.filter((v) => v !== (i ? a : b))}
                            label={'Buscar versão ' + (i ? 'B' : 'A')}
                            index={(v) =>
                              v.title + ' ' + v.id + ' ' + v.summary
                            }
                            render={(v) => (
                              <button
                                key={v.id}
                                className="card"
                                onClick={(e) => {
                                  e.currentTarget.closest('details')!.open =
                                    false
                                  if (i) right(v.id)
                                  else left(v.id)
                                  setAim('')
                                  focus(null)
                                }}
                              >
                                {v.title}
                              </button>
                            )}
                          />
                        </details>
                      ) : (
                        <select
                          aria-label={'Versão ' + (i ? 'B' : 'A')}
                          value={r.id}
                          onChange={(e) => {
                            if (i) right(e.target.value)
                            else left(e.target.value)
                            setAim('')
                            focus(null)
                          }}
                        >
                          {versions.map((v) => (
                            <option
                              key={v.id}
                              disabled={v === (i ? a : b)}
                              value={v.id}
                            >
                              {v.title}
                            </option>
                          ))}
                        </select>
                      ))}
                    {preview(r, locked && i === 1)}
                    {b && <p>{r.summary}</p>}
                    <Pages
                      items={comments.filter(
                        (c) => c.round === r.id && !c.closed,
                      )}
                      index={(c) =>
                        [c.text, c.number, c.anchor.quote].join(' ')
                      }
                      label="Buscar nesta rodada"
                      size={4}
                      render={(c) =>
                        row(
                          '#' + c.number + '　' + c.text,
                          c.anchor.quote || c.anchor.selector,
                          () => openNote(c),
                          c.id,
                        )
                      }
                    />
                  </section>
                ))}
              </div>
            ) : area?.screens?.length ||
              area?.studies?.length ||
              area?.gallery ? (
              <p className="task">
                Esta seção reúne referências. Ainda não há uma rodada própria
                para revisar.
              </p>
            ) : (
              empty('Aguardando a primeira rodada')
            )}
          </>
        )}
        {page === 4 && (
          <>
            <h1>Entrega</h1>
            <p>
              Baixe uma versão navegável com o código, a documentação e os
              tokens da época. As capturas e conversas ficam no Lab.
            </p>
            {hasScreens || rounds.some((r) => r.part || r.study) ? (
              <Decisions d={d} open={open} thread={openNote} />
            ) : p.sections.length > 6 ? (
              sectionsUI('delivery')
            ) : (
              p.sections.map((s) => {
                const r = get(choices[s.id])
                return (
                  <section key={s.id} className="line delivery">
                    <div>
                      <h2>{s.title}</h2>
                      {r ? (
                        <>
                          <strong>{r.title}</strong>
                          <p>{r.summary}</p>
                          {history.some(
                            (h) =>
                              h.type === 'product' && h.revision > r.revision,
                          ) && (
                            <small>
                              O produto mudou desde esta rodada. Confira antes
                              de integrar.
                            </small>
                          )}
                        </>
                      ) : (
                        <p>Exploração em andamento</p>
                      )}
                    </div>
                    <div className="flex">
                      <button onClick={() => enter(s)}>
                        Ver alternativas <ArrowRight />
                      </button>
                      {r && (
                        <a
                          className="primary"
                          href={prefix + '/export/' + r.id}
                        >
                          <Download />
                          Baixar ZIP
                        </a>
                      )}
                    </div>
                  </section>
                )
              })
            )}
            {!p.sections.length && empty('O projeto ainda está começando.')}
          </>
        )}
      </main>
      <footer className="wrap line">
        {baseline && baseline.retired.length > 0 && (
          <details>
            <summary>Ensaios arquivados do agente</summary>
            {allRounds
              .filter((r) => baseline.retired.includes(r.id))
              .map((r) => (
                <button key={r.id} onClick={() => open(r.id)}>
                  {r.title}
                </button>
              ))}
          </details>
        )}
        <small>Agentic Design Lab　/　Local · revisão {d.revision}</small>
        <button onClick={() => show('guide')}>
          Continuar em outro agente <ArrowRight />
        </button>
      </footer>
      {drawer && (
        <div className="shade" onClick={() => show('')}>
          <section
            className="drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Revisão e contexto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="line">
              <small className="kicker">{p.name}</small>
              <button aria-label="Fechar" onClick={() => show('')}>
                <X />
              </button>
            </div>
            {drawer === 'annotate' && subject && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  const text = new FormData(e.currentTarget).get('text')
                  if (
                    await feedback({
                      action: 'annotate',
                      version: subject.version,
                      point: subject.point,
                      keep: new FormData(e.currentTarget).has('keep'),
                      kind: subject.kind,
                      key: subject.id,
                      title: subject.title,
                      text,
                    })
                  )
                    show('')
                }}
              >
                <h2>
                  {subject.kind === 'investigation'
                    ? 'Comentar na investigação'
                    : 'Comentar na biblioteca'}
                </h2>
                <blockquote>
                  {subject.title}
                  {subject.point && ' · Captura ' + (subject.point.index + 1)}
                </blockquote>
                <label>
                  <input type="checkbox" name="keep" /> Preservar em outra
                  proposta
                </label>
                <textarea
                  autoFocus
                  name="text"
                  required
                  placeholder="O que deveria mudar ou permanecer?"
                />
                <button disabled={busy} className="primary">
                  Salvar comentário
                </button>
              </form>
            )}
            {drawer === 'guide' && (
              <>
                <h2>Continuar a conversa</h2>
                <p>
                  Abra a pasta do projeto na ferramenta que preferir. O agente
                  pode consultar as skills, as fontes e as observações abertas.
                </p>
                <blockquote>
                  {hasScreens ? (
                    <>
                      Use o Agentic Design Lab. Leia{' '}
                      {prefix ? 'adl focus ' + currentId : 'node adl.mjs focus'}{' '}
                      e retome a tela aberta, as marcações e as decisões.
                      Preserve os estudos e faça a próxima exploração em uma
                      rodada separada.
                    </>
                  ) : page === 6 && d.investigations?.length ? (
                    <>
                      Use o Agentic Design Lab. Leia adl skill adl-retomar e adl
                      resume {currentId} --id{' '}
                      {query0.get('investigation') || d.investigations[0].id}.
                      Confira os comentários e a pergunta em aberto antes de
                      agir.
                    </>
                  ) : (
                    <>
                      {prefix
                        ? 'Use o Agentic Design Lab. Leia adl guide ' +
                          currentId +
                          ', adl context ' +
                          currentId +
                          ' e adl review ' +
                          currentId +
                          '.'
                        : 'Leia o AGENTS.md do Agentic Design Lab.'}{' '}
                      Retome {p.name}, confira os comentários e proponha
                      alternativas sem apagar as anteriores.
                    </>
                  )}
                </blockquote>
                <button
                  className="outline"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        document.querySelector('.drawer blockquote')!
                          .textContent!,
                      )
                      warn('Texto copiado')
                    } catch {
                      warn('Selecione o texto acima para copiar.')
                    }
                  }}
                >
                  <Copy />
                  Copiar instrução
                </button>
                <h3>Para o agente</h3>
                {prefix ? (
                  <>
                    <code>adl focus {currentId}</code>
                    <code>adl guide {currentId}</code>
                    <code>adl context {currentId}</code>
                    <code>adl review {currentId}</code>
                  </>
                ) : (
                  <>
                    <code>node adl.mjs context</code>
                    <code>node adl.mjs review</code>
                  </>
                )}
                <p>
                  {!prefix && 'Execute dentro da pasta do Lab. '}Não há
                  mensagens enviadas automaticamente.
                </p>
              </>
            )}
            {drawer === 'history' && (
              <>
                <h2>Memória</h2>
                <Pages
                  items={history}
                  label="Buscar na memória"
                  index={(h) => [h.summary, h.round, h.type].join(' ')}
                  render={(h) => (
                    <details key={h.id}>
                      <summary>{h.summary}</summary>
                      <small>
                        {date(h.date)} · {h.type}
                      </small>
                      {h.changes && (
                        <pre>{JSON.stringify(h.changes, null, 2)}</pre>
                      )}
                      {h.round && (
                        <button onClick={() => open(h.round!)}>
                          Ver rodada <ArrowRight />
                        </button>
                      )}
                    </details>
                  )}
                />
              </>
            )}
            {drawer === 'notes' && (
              <>
                <h2>Revisão</h2>
                <div className="flex tabs">
                  <button aria-pressed={!filter} onClick={() => closed(false)}>
                    Abertos · {activeNotes.length}
                  </button>
                  <button aria-pressed={filter} onClick={() => closed(true)}>
                    Resolvidos
                  </button>
                </div>
                <Pages
                  key={String(filter)}
                  items={comments.filter((c) => c.closed === filter)}
                  label="Buscar comentário ou seção"
                  index={(c) =>
                    [
                      c.text,
                      c.number,
                      find(c.section)?.title,
                      get(c.round)?.title,
                      c.anchor.quote,
                    ].join(' ')
                  }
                  render={(c) =>
                    row(
                      '#' + c.number + '　' + c.text,
                      (c.target
                        ? c.target.kind === 'investigation'
                          ? 'Investigação'
                          : 'Design'
                        : get(c.round)?.title) +
                        ' · ' +
                        (c.anchor.quote || c.anchor.tag),
                      () => openNote(c),
                      c.id,
                    )
                  }
                />
                {!comments.some((c) => c.closed === filter) && (
                  <p>
                    {filter
                      ? 'Nenhum comentário resolvido.'
                      : 'Use Comentar em uma rodada e selecione um elemento.'}
                  </p>
                )}
              </>
            )}
            {drawer === 'draft' && draft && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  const data = new FormData(e.currentTarget)
                  const result = await feedback({
                    action: 'comment',
                    ...draft,
                    text: data.get('text'),
                    keep: data.has('keep'),
                  })
                  if (result) {
                    show('')
                    edit(null)
                    warn('Comentário guardado')
                  }
                }}
              >
                <h2>Comentar elemento</h2>
                <small>{get(draft.round)?.title}</small>
                <blockquote>
                  {draft.anchor.quote || draft.anchor.tag}
                </blockquote>
                <code>{draft.anchor.node || draft.anchor.selector}</code>
                <textarea
                  name="text"
                  autoFocus
                  required
                  aria-label="Comentário"
                  placeholder="O que mudar ou preservar?"
                />
                <label>
                  <input type="checkbox" name="keep" /> Preservar em outra
                  proposta
                </label>
                <button className="primary" disabled={busy}>
                  Guardar comentário <ArrowRight />
                </button>
              </form>
            )}
            {drawer === 'thread' && n && (
              <>
                <h2>Comentário #{n.number}</h2>
                <small>
                  {n.target
                    ? n.target.kind === 'investigation'
                      ? 'Investigação'
                      : 'Design'
                    : find(n.section)?.title}{' '}
                  / {n.target?.title || get(n.round)?.title} · {date(n.date)}
                </small>
                <blockquote>{n.anchor.quote || n.anchor.tag}</blockquote>
                <code>{n.anchor.node || n.anchor.selector}</code>
                <h3>{n.text}</h3>
                <div className="flex fragment">
                  {[
                    ['keep', 'Preservar'],
                    ['try', 'Experimentar'],
                    ['avoid', 'Evitar'],
                  ].map(([key, name]) => (
                    <button
                      key={key}
                      aria-pressed={
                        (n.intent || (n.keep ? 'keep' : '')) === key
                      }
                      disabled={busy}
                      onClick={() =>
                        feedback({
                          action: 'preserve',
                          id: n.id,
                          intent:
                            (n.intent || (n.keep ? 'keep' : '')) === key
                              ? ''
                              : key,
                        })
                      }
                    >
                      {name}
                    </button>
                  ))}
                </div>
                <div className="flex">
                  <button
                    className="primary"
                    onClick={() =>
                      n.target && n.anchor.image
                        ? location.assign(
                            prefix +
                              '/?' +
                              new URLSearchParams({
                                ...(n.target.kind === 'study'
                                  ? { study: n.target.id }
                                  : n.anchor.screen
                                    ? {
                                        screen: n.anchor.screen,
                                        state: n.target.id,
                                      }
                                    : { archive: '1', item: n.target.id }),
                                shot: String(n.anchor.index),
                                comment: n.id,
                              }),
                          )
                        : n.target
                          ? n.target.kind === 'investigation'
                            ? location.assign(
                                prefix +
                                  '/?investigation=' +
                                  encodeURIComponent(n.target.id) +
                                  '&v=' +
                                  n.target.version,
                              )
                            : design(n.target.kind, n.target.id)
                          : open(n.round, '', { ...n })
                    }
                  >
                    Ver elemento
                  </button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      feedback({
                        action: n.closed ? 'reopen' : 'resolve',
                        id: n.id,
                      })
                    }
                  >
                    <Check />
                    {n.closed ? 'Reabrir' : 'Resolver'}
                  </button>
                </div>
                {rounds
                  .filter((r) => r.answers.includes(n.id))
                  .map((r) =>
                    row(
                      'Comparar · ' + r.title,
                      r.summary,
                      () =>
                        n.target ? open(r.id) : open(n.round, r.id, { ...n }),
                      r.id,
                    ),
                  )}
                {n.shot && (
                  <details>
                    <summary>Captura da tela</summary>
                    <img
                      alt="Captura original"
                      src={prefix + '/shot/' + n.id}
                    />
                  </details>
                )}
                {n.replies.map((v, i) => (
                  <p key={i}>
                    <small>{v.author === 'agent' ? 'Agente' : 'Revisão'}</small>
                    {v.text}
                  </p>
                ))}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault()
                    let form = e.currentTarget
                    if (
                      await feedback({
                        action: 'reply',
                        id: n.id,
                        text: new FormData(form).get('text'),
                      })
                    )
                      form.reset()
                  }}
                >
                  <textarea
                    name="text"
                    aria-label="Resposta"
                    placeholder="Responder…"
                    required
                  />
                  <button disabled={busy} className="outline">
                    Responder
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      )}
      {message && (
        <div role="status" className="toast">
          {message}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <Projects>
    <App />
  </Projects>,
)
