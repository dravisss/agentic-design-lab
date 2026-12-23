import { useState, useRef, useEffect, type CSSProperties } from 'react'
import {
  ArrowUpRight,
  ArrowLeft,
  ArrowRight,
  Boxes,
  BookOpen,
  Columns2,
  Component,
  Fingerprint,
  Grid2x2,
  Layers,
  MessageSquare,
  Monitor,
  Palette,
  ScanSearch,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { prefix } from './Projects'

type Kind =
  | 'screen'
  | 'component'
  | 'token'
  | 'direction'
  | 'brand'
  | 'pattern'
  | 'guideline'
  | 'audit'
type Entry = {
  id: string
  title: string
  path?: string
  route?: string
  section?: string
  group?: string
  value?: string
  selector?: string
  exports?: string[]
  states?: string[]
  variants?: string[]
  tokens?: string[]
  components?: string[]
  links?: string[]
  description?: string
  kind: Kind
}
type Direction = {
  id: string
  title: string
  description: string
  tokens: Record<string, string>
  rounds: Record<string, string>
}
type Target = { kind: Kind; id: string }
type Tab = Kind | 'home' | 'play' | 'sources' | 'all'
const tabs: Record<Tab, [string, typeof Search]> = {
  home: ['Visão geral', Grid2x2],
  screen: ['Mapa do produto', Monitor],
  component: ['Componentes', Component],
  token: ['Fundamentos', Palette],
  pattern: ['Padrões', Layers],
  guideline: ['Diretrizes', BookOpen],
  brand: ['Marca', Fingerprint],
  direction: ['Direções', Columns2],
  play: ['Playground', SlidersHorizontal],
  audit: ['Auditoria', ScanSearch],
  sources: ['Fontes e limites', Boxes],
  all: ['Resultados', Search],
}
const friendly = (v: string) =>
  String(v).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const color = (v?: string) =>
  !!v &&
  !/(?:var|url|env|attr)\(|^(?:initial|unset|inherit|revert|currentcolor|transparent)$/i.test(
    v,
  ) &&
  CSS.supports('color', v)
const pt: Record<string, string> = {
  color: 'Cores',
  spacing: 'Espaçamento',
  border: 'Bordas',
  other: 'Outros',
  typography: 'Tipografia',
  product: 'Produto',
  overlays: 'Sobreposições',
  login: 'Login',
  admin: 'Administração',
  dashboard: 'Painel',
  reports: 'Relatórios',
  settings: 'Configurações',
  interviews: 'Entrevistas',
  narratives: 'Narrativas',
  projects: 'Projetos',
  credits: 'Créditos',
  clustering: 'Agrupamento',
  classifier: 'Classificação',
  billing: 'Cobrança',
  inicio: 'Início',
  subscribe: 'Assinatura',
  'sign-in': 'Entrada',
  'user-profile': 'Perfil',
  'knowledge-graph': 'Grafo de conhecimento',
  'legal-consent': 'Consentimento',
  ui: 'Interface',
  rti: 'RTI',
}
const label = (e: Entry) => {
  const s = e.section || e.group || tabs[e.kind]?.[0]
  return Object.hasOwn(pt, s) ? pt[s] : s
}
const simple = (v: any) =>
  typeof v === 'string'
    ? v
    : [v?.title, v?.path, v?.note, v?.message].filter(Boolean).join(' · ')
const safePolicy =
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; base-uri 'none'\">"
export function Thumbnail({
  round,
  title,
  override,
}: {
  round: string
  title: string
  override?: string
}) {
  const [html, set] = useState(''),
    host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const abort = new AbortController()
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      observer.disconnect()
      fetch(prefix + '/view/' + encodeURIComponent(round), {
        signal: abort.signal,
      })
        .then((r) => r.json())
        .then((d) => {
          if (!abort.signal.aborted) set(d.html || '')
        })
        .catch(() => {})
    })
    observer.observe(host.current!)
    return () => {
      abort.abort()
      observer.disconnect()
    }
  }, [round])
  return (
    <div
      className={override ? 'lb-live' : 'lb-thumb'}
      ref={host}
      inert={!override}
    >
      {html ? (
        <iframe
          title={title}
          tabIndex={override ? 0 : -1}
          sandbox="allow-scripts"
          srcDoc={
            override ? html + '<style>:root{' + override + '}</style>' : html
          }
        />
      ) : (
        <small>Preparando prévia…</small>
      )}
    </div>
  )
}
function Sample({ html, mini = false }: { html: string; mini?: boolean }) {
  const [result, set] = useState({ hash: '', content: '' })
  const host = useRef<HTMLDivElement>(null)
  const hashed = /^[a-f0-9]{64}$/i.test(html)
  useEffect(() => {
    if (!hashed) return
    const abort = new AbortController()
    const obs = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        obs.disconnect()
        fetch(prefix + '/specimen/' + html, { signal: abort.signal })
          .then((r) => (r.ok ? r.text() : ''))
          .then((content) => {
            if (!abort.signal.aborted) set({ hash: html, content })
          })
          .catch(() => {
            if (!abort.signal.aborted) set({ hash: html, content: '' })
          })
      },
      { rootMargin: '150px' },
    )
    obs.observe(host.current!)
    return () => {
      abort.abort()
      obs.disconnect()
    }
  }, [html, hashed])
  const content = !hashed ? html : result.hash === html ? result.content : null
  return (
    <div
      ref={host}
      className={mini ? 'lb-sample lb-mini' : 'lb-sample'}
      inert={mini}
    >
      {content ? (
        <iframe
          title={mini ? 'Amostra' : 'Exemplo interativo'}
          tabIndex={mini ? -1 : 0}
          sandbox="allow-scripts"
          srcDoc={
            '<!doctype html>' +
            safePolicy +
            content.replace(/<!doctype[^>]*>/gi, '')
          }
        />
      ) : (
        <small>
          {content === null ? 'Carregando exemplo…' : 'Amostra indisponível.'}
        </small>
      )}
    </div>
  )
}
function PaletteStrip({ values }: { values: Record<string, string> }) {
  const colors = Array.from(new Set(Object.values(values).filter(color))).slice(
    0,
    8,
  )
  return colors.length ? (
    <div className="lb-strip">
      {colors.map((c) => (
        <span key={c} title={c} style={{ backgroundColor: c }} />
      ))}
    </div>
  ) : null
}
function Swatch({ item }: { item: Entry }) {
  const value = String(item.value),
    key = friendly(label(item) + ' ' + item.title)
  if (color(value))
    return <div className="lb-swatch" style={{ backgroundColor: value }} />
  const style: CSSProperties = {}
  let text = 'Aa'
  if (/radius|raio|borda/.test(key)) {
    style.borderRadius = value
    text = ''
  } else if (/shadow|sombra/.test(key)) {
    style.boxShadow = value
    text = ''
  } else if (/font|tipo|famil/.test(key)) {
    if (CSS.supports('font-size', value))
      style.fontSize = 'clamp(11px,' + value + ',56px)'
    else if (CSS.supports('font-weight', value)) style.fontWeight = value
    else style.fontFamily = value
  } else if (/^\d+(\.\d+)?(px|rem|em|%)?$/.test(value)) {
    style.width = /^\d+$/.test(value) ? value + 'px' : value
    text = ''
  } else text = value
  return (
    <div className="lb-swatch lb-metric">
      <span style={style}>{text}</span>
    </div>
  )
}
function contrast(accent: string, paper: string) {
  const c = document.createElement('canvas').getContext('2d')
  if (!c) return null
  for (const paint of ['white', paper, accent]) {
    c.fillStyle = paint
    c.fillRect(0, 0, 1, 1)
  }
  const [r, g, b] = Array.from(c.getImageData(0, 0, 1, 1).data)
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  const lightness = r * 0.2126 + g * 0.7152 + b * 0.0722
  const white = 1.05 / (lightness + 0.05),
    black = (lightness + 0.05) / 0.05
  return {
    ink: white > black ? '#fff' : '#000',
    ratio: Math.max(white, black).toFixed(2),
  }
}
function Playground({
  values,
  round,
  comment,
}: {
  values: Record<string, string>
  round?: string
  comment?: (s: string) => void
}) {
  const colors = Object.entries(values).filter(([, v]) => color(v))
  const [accent, setAccent] = useState(
      [values.accent, values.primary, ...colors.map((c) => c[1])].find((c) =>
        color(c),
      ) || '#334c42',
    ),
    [radius, setRadius] = useState(
      Number.isFinite(parseInt(values.radius))
        ? Math.min(40, Math.max(0, parseInt(values.radius)))
        : 8,
    ),
    [saved, save] = useState(false)
  const bg = color(values.paper) ? values.paper : '#fff',
    ink = color(values.ink) ? values.ink : '#272b26'
  const ratio = contrast(accent, bg)
  return (
    <>
      <div
        className="lb-demo"
        style={{
          backgroundColor: bg,
          color: ink,
          fontFamily: values.font || 'inherit',
        }}
      >
        <div style={{ borderRadius: radius }}>
          <strong>Estudos de campo</strong>
          <p>Entrevistas e observações da última visita.</p>
          <button
            style={{
              backgroundColor: accent,
              borderRadius: radius,
              color: ratio?.ink || '#fff',
            }}
            onClick={() => save(!saved)}
            aria-pressed={saved}
          >
            {saved ? 'Salvo na coleção' : 'Salvar na coleção'}
          </button>
        </div>
      </div>
      <div className="lb-controls">
        <div>
          <small>
            Cor de ação · {accent}{' '}
            {ratio && ' · Contraste do texto ' + ratio.ratio + ':1'}
          </small>
          <div className="flex">
            {colors.map(([k, v]) => (
              <button
                key={k}
                aria-label={k + ' · ' + v}
                aria-pressed={accent === v}
                style={{ backgroundColor: v }}
                title={k}
                onClick={() => setAccent(v)}
              />
            ))}
            <input
              aria-label="Cor personalizada"
              type="color"
              value={/^#[\da-f]{6}$/i.test(accent) ? accent : '#334c42'}
              onChange={(e) => setAccent(e.target.value)}
            />
          </div>
        </div>
        <label>
          Raio · {radius}px
          <input
            type="range"
            min="0"
            max="40"
            value={radius}
            onChange={(e) => setRadius(+e.target.value)}
          />
        </label>
      </div>
      <small>
        Ajustes temporários. A rodada usa as variáveis que reconhece. Mudar um
        controle reinicia a prévia.
      </small>
      {round && (
        <>
          <div className="line">
            <h3>Aplicação na rodada</h3>
            {comment && (
              <button
                className="outline"
                onClick={() =>
                  comment(
                    round +
                      ' · accent ' +
                      accent +
                      ' · radius ' +
                      radius +
                      'px',
                  )
                }
              >
                Comentar proposta
              </button>
            )}
          </div>
          <Thumbnail
            key={round}
            round={round}
            title="Rodada em teste"
            override={
              '--accent:' +
              (/^[#\w.(), %/-]+$/.test(accent) ? accent : '#334c42') +
              ' !important;--radius:' +
              radius +
              'px !important;--button:' +
              (ratio?.ink || '#fff') +
              ' !important'
            }
          />
        </>
      )}
    </>
  )
}
export function Library({
  data,
  product,
  rounds,
  open,
  compare,
  annotate,
  notes = [],
  archive,
  initial,
}: any) {
  const d = data || {}
  const dirs: Direction[] = d.directions || []
  const entries: Entry[] = []
  function add(kind: Kind, items: any[]) {
    for (const [i, e] of (items || []).entries()) {
      const info = typeof e === 'string' ? { title: e, id: String(i) } : e
      entries.push({
        ...info,
        id: String(info.id ?? i),
        kind,
        title: info.title || simple(info) || String(info.id),
      })
    }
  }
  add(
    'screen',
    d.screens?.map((x: any) => ({ ...x, title: d.labels?.[x.id] || x.title })),
  )
  add(
    'screen',
    (product.sections || [])
      .filter(
        (s: Entry) =>
          !entries.some((e) => e.id === s.id) &&
          dirs.some((v) => v.rounds?.[s.id]),
      )
      .map((s: Entry) => ({ ...s, group: 'Seção do Lab' })),
  )
  add(
    'component',
    [...(d.components || [])].sort(
      (a, b) => Number(!!d.specimens?.[b.id]) - Number(!!d.specimens?.[a.id]),
    ),
  )
  add('token', d.tokens)
  add(
    'token',
    Object.entries(product.tokens || {})
      .filter(
        ([k, v]) =>
          !entries.some(
            (e) =>
              e.kind === 'token' &&
              e.title === k &&
              String(e.value) === String(v),
          ),
      )
      .map(([title, value]) => ({
        id: 'lab-' + title,
        title,
        value: String(value),
        group: 'Projeto · Lab',
      })),
  )
  add('direction', dirs)
  add('pattern', d.patterns)
  add('guideline', d.guidelines)
  add('audit', d.audit)
  if (d.brand || product.brand || d.brandbook?.length)
    add('brand', [
      {
        id: 'brand',
        title: 'Identidade de ' + product.name,
        description: d.brand || product.brand,
      },
    ])
  const byKind = (kind: Tab) => entries.filter((e) => e.kind === kind)
  const screens = byKind('screen'),
    components = byKind('component'),
    tokens = byKind('token')
  const byId = (kind: Kind, id: string) =>
    entries.find((e) => e.kind === kind && e.id === id)
  const [tab, setTab] = useState<Tab>('home'),
    [q, search] = useState(''),
    [group, filter] = useState(''),
    [page, jump] = useState(0),
    [trail, trace] = useState<Target[]>(initial ? [initial] : []),
    [pick, choose] = useState(''),
    [view, show] = useState('')
  const root = useRef<HTMLDivElement>(null)
  const top = () =>
    requestAnimationFrame(() =>
      root.current?.scrollIntoView({ block: 'start' }),
    )
  useEffect(() => {
    if (initial) {
      if (initial.id) {
        trace([initial])
        top()
      } else navigate(initial.kind)
    }
  }, [initial?.kind, initial?.id])
  const last = trail.at(-1)
  const current = last && byId(last.kind, last.id)
  const select = (e: Target) => {
    trace((t) => [...t, { kind: e.kind, id: e.id }])
    top()
  }
  function navigate(t: Tab) {
    setTab(Object.hasOwn(tabs, t) ? t : 'home')
    search('')
    filter('')
    trace([])
    jump(0)
    top()
  }
  const findRound = (id: string) => rounds.find((r: any) => r.id === id)
  const active = dirs.find((v) => v.id === pick) || dirs[0]
  const choices = [...new Set(dirs.flatMap((v) => Object.keys(v.rounds || {})))]
    .map((id) => screens.find((s) => s.id === id))
    .filter(
      (s): s is Entry => !!s && dirs.some((v) => findRound(v.rounds?.[s.id])),
    )
  const screen = choices.find((s) => s.id === view) || choices[0]
  const direction = (e: Entry) => dirs.find((v) => v.id === e.id)!
  const refs = [...(d.references || []), ...(product.references || [])]
  const diff = Object.entries(d.changes || {}).filter(
    ([k, v]) =>
      ['added', 'removed', 'changed'].includes(k) &&
      Array.isArray(v) &&
      v.length,
  ) as [string, string[]][]
  const sources =
    refs.length +
    (d.experiments?.length || 0) +
    (d.limitations?.length || 0) +
    diff.length
  const hasNotes = (e: Target) =>
    notes.filter((n: any) => n.kind === e.kind && n.id === e.id && !n.closed)
  const related = (e: Entry) =>
    e.kind === 'screen'
      ? components.filter((c) => e.components?.includes(c.id))
      : e.kind === 'component'
        ? screens.filter((s) => s.components?.includes(e.id))
        : e.kind === 'token'
          ? components.filter((c) => c.tokens?.includes(e.id))
          : []
  const sample = (e: Entry) => d.specimens?.[e.id]
  const preview = (id: string, title: string) => (
    <button className="lb-preview" onClick={() => open(id)}>
      <Thumbnail key={id} round={id} title={title} />
      <span>
        {title}
        <ArrowUpRight />
      </span>
    </button>
  )
  function links(title: string, items: Entry[]) {
    if (!items.length) return null
    return (
      <div className="lb-links">
        <h3>
          {title} · {items.length}
        </h3>
        {items.map((e) => (
          <button
            className="outline"
            key={e.kind + e.id}
            onClick={() => select(e)}
          >
            {e.kind === 'token' && color(e.value) && (
              <i style={{ backgroundColor: e.value }} />
            )}
            {e.title}
            <ArrowRight />
          </button>
        ))}
      </div>
    )
  }
  const screenPicker =
    choices.length > 1 ? (
      <select
        aria-label="Tela para comparar"
        value={screen?.id}
        onChange={(e) => show(e.target.value)}
      >
        {choices.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title}
          </option>
        ))}
      </select>
    ) : null
  function variants(s: Entry) {
    const available = dirs.filter((v) => findRound(v.rounds?.[s.id]))
    if (!available.length) return null
    return (
      <div className="lb-cards">
        {available.map((v, i) => (
          <div className="lb-panel" key={v.id}>
            {preview(v.rounds[s.id], v.title)}
            <PaletteStrip values={v.tokens || {}} />
            {available.slice(i + 1).map((b) => (
              <button
                key={b.id}
                onClick={() => compare(v.rounds[s.id], b.rounds[s.id])}
              >
                <Columns2 />
                Comparar com {b.title}
              </button>
            ))}
          </div>
        ))}
      </div>
    )
  }
  function shots(e: Entry): any[] {
    return e.kind === 'screen'
      ? (d.surfaces || []).filter((s: any) => s.screen === e.id)
      : []
  }
  function picture(s: any) {
    return (
      <img
        className="lb-shot"
        loading="lazy"
        alt={s.title}
        src={prefix + '/evidence/' + s.images[0]}
      />
    )
  }
  function card(e: Entry) {
    const shot = shots(e).find((s) => s.images.length)
    const count = hasNotes(e).length,
      source =
        e.kind === 'screen' &&
        dirs.find((v) => findRound(v.rounds?.[e.id]))?.rounds[e.id]
    const description =
      e.kind === 'screen'
        ? e.route
        : e.kind === 'component'
          ? related(e).length + ' telas vinculadas'
          : e.kind === 'token'
            ? String(e.value)
            : e.description
    return (
      <button key={e.kind + e.id} className="lb-card" onClick={() => select(e)}>
        {e.kind === 'token' && <Swatch item={e} />}
        {e.kind === 'direction' && (
          <PaletteStrip values={direction(e).tokens || {}} />
        )}
        {source ? (
          <Thumbnail round={source} title={e.title} />
        ) : shot ? (
          picture(shot)
        ) : null}
        {e.kind === 'component' && sample(e) && (
          <Sample mini html={sample(e)} />
        )}
        <span className="lb-text">
          <small>
            {label(e)}
            {source ? ' · Rodada' : shot ? ' · Captura do inventário' : ''}
            {count > 0 && ' · ' + count + ' em aberto'}
          </small>
          <strong>{e.title}</strong>
          {description && <small>{description}</small>}
          {e.kind === 'direction' && d.stale?.includes(e.id) && (
            <small className="lb-alert">Revisar após alterações</small>
          )}
        </span>
      </button>
    )
  }
  function detail(e: Entry) {
    const info = e.kind === 'direction' ? direction(e) : null
    return (
      <>
        <button
          className="lb-back"
          onClick={() => {
            trace((t) => t.slice(0, -1))
            top()
          }}
        >
          <ArrowLeft />
          {trail.length > 1
            ? byId(trail.at(-2)!.kind, trail.at(-2)!.id)?.title
            : tabs[tab][0]}
        </button>
        <div className="line">
          <div>
            <small>{label(e)}</small>
            <h2>{e.title}</h2>
          </div>
          <button
            className="dark"
            onClick={() => annotate(e.kind, e.id, e.title)}
          >
            <MessageSquare />
            Comentar
          </button>
        </div>
        {e.description && <p>{e.description}</p>}

        {e.route && <code>{e.route}</code>}
        {e.path && <small>Fonte · {e.path}</small>}
        {e.selector && <small>Seletor · {e.selector}</small>}
        {!!e.exports?.length && (
          <small>Exportações · {e.exports.join(', ')}</small>
        )}
        {e.kind === 'token' && (
          <div className="lb-panel">
            <Swatch item={e} />
            <code>{String(e.value)}</code>
          </div>
        )}
        {e.kind === 'screen' && (
          <>
            {variants(e)}
            {archive && shots(e).length > 0 && (
              <>
                <h3>Registros históricos · {shots(e).length}</h3>
                <div className="lb-cards">
                  {shots(e).map((s) => (
                    <button
                      key={s.id}
                      className="lb-card"
                      onClick={() => archive(s.id)}
                    >
                      {s.images.length > 0 && picture(s)}
                      <span className="lb-text">
                        <small>{s.evidence}</small>
                        <strong>{s.title}</strong>
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {links(
              'Destinos identificados',
              screens.filter(
                (s) =>
                  e.links?.includes(s.id) ||
                  (!!s.route && e.links?.includes(s.route)),
              ),
            )}
          </>
        )}
        {e.kind === 'component' &&
          (sample(e) ? (
            <>
              <h3>Exemplo interativo</h3>
              <Sample html={sample(e)} />
            </>
          ) : (
            <p>Identificado no código. Ainda sem exemplo isolado.</p>
          ))}
        {e.kind === 'brand' &&
          d.brandbook?.map((chapter: any) => (
            <section key={chapter.id} className="lb-panel">
              <h3>{chapter.title}</h3>
              <p>{chapter.text}</p>
              {chapter.html && <Sample html={chapter.html} />}
            </section>
          ))}
        {e.kind === 'brand' && product.shell && (
          <>
            <h3>Navegação</h3>
            <p>{product.shell}</p>
          </>
        )}
        {e.variants?.length ? (
          <p>Variantes · {e.variants.join(' · ')}</p>
        ) : null}
        {e.kind === 'component' &&
          links(
            'Outros componentes importados',
            components.filter((c) => e.components?.includes(c.id)),
          )}
        {e.states?.length ? (
          <p>Estados possíveis · {e.states.join(' · ')}</p>
        ) : null}
        {info && (
          <>
            {d.stale?.includes(info.id) && (
              <p className="lb-alert">
                A implementação mudou desde esta exploração. Confira a origem
                antes de reutilizar.
              </p>
            )}
            <div className="lb-cards">
              {screens
                .filter((s) => findRound(info.rounds?.[s.id]))
                .map((s) => (
                  <div key={s.id}>{preview(info.rounds[s.id], s.title)}</div>
                ))}
            </div>
            <div className="lb-values">
              {Object.entries(info.tokens || {}).map(([k, v]) => (
                <div key={k}>
                  {color(v) && <i style={{ backgroundColor: v }} />}
                  <b>{k}</b> {String(v)}
                </div>
              ))}
            </div>
            <button
              className="outline"
              onClick={() => {
                choose(info.id)
                navigate('play')
              }}
            >
              Experimentar no playground <ArrowRight />
            </button>
          </>
        )}
        {links(
          e.kind === 'component'
            ? 'Telas relacionadas por importação'
            : 'Componentes vinculados',
          related(e),
        )}
        {e.kind === 'component' &&
          links(
            'Fundamentos vinculados',
            tokens.filter((t) => e.tokens?.includes(t.id)),
          )}
        {e.kind === 'token' &&
          links(
            'Telas vinculadas',
            screens.filter((s) =>
              related(e).some((c) => s.components?.includes(c.id)),
            ),
          )}
        {hasNotes(e).map((n: any, i: number) => (
          <blockquote key={i}>{n.text}</blockquote>
        ))}
      </>
    )
  }
  const pool = tab === 'all' ? entries : byKind(tab)
  const categories = Array.from(new Set(pool.map(label))).sort()
  const matches = pool.filter(
    (e) =>
      (!group || label(e) === group) &&
      friendly(
        [
          e.id,
          e.title,
          label(e),
          e.value,
          e.description,
          e.route,
          e.selector,
          ...(e.exports || []),
          e.path,
          ...(e.states || []),
        ].join(' '),
      ).includes(friendly(q.trim())),
  )
  const size = 12,
    total = Math.ceil(matches.length / size),
    pos = Math.min(page, Math.max(0, total - 1))
  const mosaic = (items: Entry[]) => (
    <div className="lb-cards">{items.map(card)}</div>
  )
  function browse() {
    return (
      <>
        <div className="line">
          <h2>{tabs[tab][0]}</h2>
          {tab === 'screen' && archive && d.surfaces?.length > 0 && (
            <button className="outline" onClick={() => archive()}>
              Capturas históricas <ArrowUpRight />
            </button>
          )}
        </div>
        {tab === 'screen' && (
          <p>
            Rotas do código e seções em exploração. Cada prévia indica sua
            origem.
          </p>
        )}
        {tab === 'component' && (
          <p>
            Referências estáticas, inclusive indiretas. As amostras são exemplos
            isolados.
          </p>
        )}
        {tab === 'direction' && screen && (
          <>
            <div className="line">
              <h3>Uma tela, várias direções</h3>
              {screenPicker}
            </div>
            {variants(screen)}
            <h3>Todas as direções</h3>
          </>
        )}
        <div className="line lb-toolbar">
          <small role="status">
            {matches.length} {matches.length === 1 ? 'item' : 'itens'}
          </small>
          {categories.length > 1 && (
            <select
              aria-label="Filtrar por grupo"
              value={group}
              onChange={(e) => {
                filter(e.target.value)
                jump(0)
              }}
            >
              <option value="">Todos os grupos</option>
              {categories.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          )}
          {total > 1 && (
            <div className="flex">
              <button
                aria-label="Página anterior"
                disabled={!pos}
                onClick={() => {
                  jump(pos - 1)
                  top()
                }}
              >
                <ArrowLeft />
              </button>
              {pos + 1} / {total}
              <button
                aria-label="Próxima página"
                disabled={pos + 1 === total}
                onClick={() => {
                  jump(pos + 1)
                  top()
                }}
              >
                <ArrowRight />
              </button>
            </div>
          )}
        </div>
        {matches.length ? (
          mosaic(matches.slice(pos * size, (pos + 1) * size))
        ) : (
          <p>Nenhum item encontrado. Tente outro termo ou grupo.</p>
        )}
      </>
    )
  }
  const heroId = active
    ? (screen && active.rounds?.[screen.id]) ||
      Object.values(active.rounds || {}).find((id) => findRound(id))
    : rounds[0]?.id
  const palette =
    active?.tokens ||
    (Object.keys(product.tokens || {}).length
      ? product.tokens
      : Object.fromEntries(
          tokens
            .filter((t) => color(t.value))
            .slice(0, 12)
            .map((t) => [t.title, t.value!]),
        ))
  function overview() {
    const cover =
      !dirs.length &&
      d.surfaces?.find(
        (s: any) => s.id === d.baseline?.cover && s.images?.length,
      )
    const featured = components.filter((c) => sample(c)).slice(0, 3)
    return (
      <>
        <div className="lb-overview">
          <div>
            <small className="kicker">
              {active ? 'Direção em foco' : 'Projeto'}
            </small>
            <h2>{active?.title || product.name}</h2>
            <p>{active?.description || product.brand || product.vision}</p>
            <PaletteStrip values={palette} />
            {dirs.length > 1 && (
              <select
                aria-label="Direção em foco"
                value={active.id}
                onChange={(e) => choose(e.target.value)}
              >
                {dirs.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title}
                  </option>
                ))}
              </select>
            )}
            {archive && d.surfaces?.length > 0 && (
              <button className="outline" onClick={() => archive()}>
                Inventário visual · {d.surfaces.length}
              </button>
            )}
            {screens.length > 0 && (
              <button className="dark" onClick={() => navigate('screen')}>
                Explorar o mapa <ArrowRight />
              </button>
            )}
          </div>
          {cover ? (
            <button className="lb-thumb" onClick={() => archive?.(cover.id)}>
              {picture(cover)}
              <span>Produto atual · {cover.title}</span>
            </button>
          ) : (
            heroId &&
            preview(heroId, findRound(heroId)?.title || 'Ver aplicação')
          )}
        </div>
        {dirs.length > 1 && screen && (
          <>
            <div className="line">
              <button className="lb-more" onClick={() => navigate('direction')}>
                Direções <ArrowRight />
              </button>
              {screenPicker}
            </div>
            {variants(screen)}
          </>
        )}
        {tokens.length > 0 && (
          <>
            <button className="lb-more" onClick={() => navigate('token')}>
              Fundamentos <ArrowRight />
            </button>
            {mosaic(
              [...tokens]
                .filter(
                  (t, i) => tokens.findIndex((x) => x.value === t.value) === i,
                )
                .sort((a, b) => Number(color(b.value)) - Number(color(a.value)))
                .slice(0, 6),
            )}
          </>
        )}
        {components.length > 0 && (
          <>
            <button className="lb-more" onClick={() => navigate('component')}>
              Componentes <ArrowRight />
            </button>
            {mosaic(featured.length ? featured : components.slice(0, 3))}
          </>
        )}
        {!entries.length && (
          <p>
            A biblioteca cresce com as descobertas do agente. Peça um inventário
            do produto ou uma primeira direção visual.
          </p>
        )}
        {product.shell && (
          <>
            <h3>Navegação</h3>
            <p>{product.shell}</p>
          </>
        )}
      </>
    )
  }
  const visible = (Object.keys(tabs) as Tab[]).filter(
    (t) =>
      t === 'home' ||
      (t === 'play' && !!(dirs.length || tokens.length)) ||
      (t === 'sources' && sources) ||
      byKind(t).length,
  )
  function provenance() {
    return (
      <>
        <h2>Fontes e limites</h2>
        {diff.map(([k, v]) => (
          <details key={k}>
            <summary>
              {
                (
                  {
                    added: 'Adicionados',
                    removed: 'Removidos',
                    changed: 'Alterados',
                  } as Record<string, string>
                )[k]
              }{' '}
              · {v.length}
            </summary>
            {v.map((s) => (
              <code key={s}>{s}</code>
            ))}
          </details>
        ))}
        {[
          ['Limites da leitura', d.limitations],
          ['Explorações anteriores', d.experiments],
          ['Referências', refs],
        ].map(([title, items]) =>
          items?.length ? (
            <div key={title}>
              <h3>{title}</h3>
              {items.map((v: any, i: number) => (
                <p key={i}>{simple(v)}</p>
              ))}
            </div>
          ) : null,
        )}
      </>
    )
  }
  return (
    <div className="lb" ref={root}>
      <div className="line lb-title">
        <h1>Biblioteca de design</h1>
        <label className="lb-search">
          <Search />
          <input
            type="search"
            placeholder="Buscar na biblioteca"
            aria-label="Buscar na biblioteca"
            value={q}
            onChange={(e) => {
              search(e.target.value)
              setTab(e.target.value ? 'all' : 'home')
              trace([])
              filter('')
              jump(0)
            }}
          />
        </label>
      </div>
      <div className="lb-layout">
        <div className="lb-rail" aria-label="Biblioteca">
          {visible.map((t) => {
            const [title, Icon] = tabs[t],
              count = byKind(t).length
            return (
              <button
                key={t}
                aria-pressed={(current?.kind || tab) === t}
                onClick={() => navigate(t)}
              >
                <Icon />
                {title}
                {count > 0 && t !== 'brand' && <small>{count}</small>}
              </button>
            )
          })}
        </div>
        <select
          className="lb-mobile"
          aria-label="Área da biblioteca"
          value={current?.kind || tab}
          onChange={(e) => navigate(e.target.value as Tab)}
        >
          {tab === 'all' && (
            <option value="all" disabled>
              Resultados
            </option>
          )}
          {visible.map((t) => (
            <option key={t} value={t}>
              {tabs[t][0]} {byKind(t).length || ''}
            </option>
          ))}
        </select>
        <div className="lb-body">
          {current ? (
            detail(current)
          ) : last ? (
            <>
              <p>Este item já não consta no inventário.</p>
              <button onClick={() => navigate('home')}>
                Voltar à biblioteca
              </button>
            </>
          ) : tab === 'home' ? (
            overview()
          ) : tab === 'sources' ? (
            provenance()
          ) : tab === 'play' ? (
            <>
              <div className="line">
                <h2>Playground</h2>
                {dirs.length > 0 && (
                  <select
                    aria-label="Direção do playground"
                    value={active.id}
                    onChange={(e) => choose(e.target.value)}
                  >
                    {dirs.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {screenPicker}
              <Playground
                key={active?.id || 'product'}
                values={palette}
                round={active && screen ? active.rounds[screen.id] : heroId}
                comment={
                  active
                    ? (summary) =>
                        annotate(
                          'direction',
                          active.id,
                          active.title + ' · ' + summary,
                        )
                    : undefined
                }
              />
            </>
          ) : (
            browse()
          )}
        </div>
      </div>
    </div>
  )
}
