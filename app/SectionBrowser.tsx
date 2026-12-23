import { useMemo, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Layers,
  Search,
  X,
} from 'lucide-react'

type Section = {
  id: string
  title: string
  task: string
  screens?: string[]
  studies?: string[]
  gallery?: string
}
type Round = { id: string; section: string; title: string }
type Props = {
  sections: Section[]
  active?: string
  rounds: Round[]
  choices: Record<string, string>
  notes: { section: string; closed: boolean }[]
  onSelect: (s: Section) => void
  mode: 'product' | 'workspace' | 'delivery'
  projectId: string
}

const normalize = (v: string) =>
  v.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const filters = [
  'Todas',
  'Com pendências',
  'Sem escolha',
  'Escolhidas',
  'Sem rodadas',
] as const
type Filter = (typeof filters)[number]

export function SectionBrowser({
  sections,
  active,
  rounds,
  choices,
  notes,
  onSelect,
  mode,
  projectId,
}: Props) {
  const picker = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const results = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<Filter>('Todas')
  const [page, setPage] = useState(0)
  const workspace = mode === 'workspace'
  const delivery = mode === 'delivery'
  const activeIndex = sections.findIndex((s) => s.id === active)
  const rows = useMemo(() => {
    const grouped = new Map<string, Round[]>()
    for (const r of rounds) {
      const list = grouped.get(r.section) || []
      list.push(r)
      grouped.set(r.section, list)
    }
    const pending = new Map<string, number>()
    for (const n of notes)
      if (!n.closed) pending.set(n.section, (pending.get(n.section) || 0) + 1)
    return sections.map((s, i) => {
      const versions = grouped.get(s.id) || []
      const picks = versions.filter((r) =>
        Object.values(choices).includes(r.id),
      )
      const choice =
        picks.length > 1
          ? { ...picks[0], title: picks.length + ' escolhas' }
          : picks[0]
      return {
        s,
        i,
        choice,
        count: versions.length,
        open: pending.get(s.id) || 0,
        search: normalize(
          [s.id, s.title, s.task, ...versions.map((r) => r.title)].join(' '),
        ),
      }
    })
  }, [sections, rounds, choices, notes])
  const terms = normalize(query.trim()).split(/\s+/)
  const matches = rows.filter((r) => {
    if (filter === 'Com pendências' && !r.open) return false
    if (filter === 'Sem escolha' && r.choice) return false
    if (filter === 'Escolhidas' && !r.choice) return false
    if (filter === 'Sem rodadas' && r.count) return false
    return terms.every((t) => r.search.includes(t))
  })
  const size = workspace ? Math.max(1, matches.length) : delivery ? 10 : 6
  const total = Math.max(1, Math.ceil(matches.length / size))
  const current = Math.min(page, total - 1)
  const from = current * size
  const visible = matches.slice(from, from + size)
  function reset(q: string, f: Filter) {
    setQuery(q)
    setFilter(f)
    setPage(0)
    results.current?.scrollTo(0, 0)
  }
  function select(s: Section) {
    picker.current?.close()
    onSelect(s)
  }
  function move(index: number) {
    const buttons =
      results.current?.querySelectorAll<HTMLButtonElement>('.sb-go')
    buttons?.[index]?.focus()
    if (index < 0) input.current?.focus()
  }
  const prefix = projectId ? '/p/' + encodeURIComponent(projectId) : ''
  const content = (
    <>
      <div className="sb-controls">
        <label className="sb-search">
          <Search aria-hidden="true" />
          <input
            type="search"
            ref={input}
            placeholder="Buscar seção ou rodada"
            aria-label="Buscar seção ou rodada"
            value={query}
            onChange={(e) => reset(e.target.value, filter)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                move(0)
              }
              if (e.key === 'Enter' && visible[0]) {
                e.preventDefault()
                select(visible[0].s)
              }
            }}
          />
        </label>
        <select
          aria-label="Filtrar seções"
          value={filter}
          onChange={(e) => reset(query, e.target.value as Filter)}
        >
          {filters.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
      </div>
      <div className="sb-count">
        <small role="status">
          {matches.length === 0
            ? 'Nenhuma seção encontrada'
            : (total > 1
                ? from + 1 + '–' + (from + visible.length) + ' de '
                : '') +
              matches.length +
              (matches.length === 1 ? ' seção' : ' seções')}
        </small>
        {(query || filter !== 'Todas') && (
          <button
            onClick={() => {
              reset('', 'Todas')
              input.current?.focus()
            }}
          >
            Limpar filtros
          </button>
        )}
      </div>
      <div className="sb-results" ref={results}>
        {visible.map(({ s, i, choice, count, open }, pos) => (
          <div key={s.id} className="sb-row">
            <button
              className="sb-go"
              aria-current={workspace && active === s.id ? 'true' : undefined}
              onClick={() => select(s)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                  e.preventDefault()
                  move(pos + (e.key === 'ArrowDown' ? 1 : -1))
                }
              }}
            >
              <span className="sb-number">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="sb-info">
                <strong>{s.title}</strong>
                {!workspace && <small className="sb-task">{s.task}</small>}
                <small className="sb-stats">
                  <span>
                    {count
                      ? count + (count === 1 ? ' rodada' : ' rodadas')
                      : s.gallery
                        ? 'Biblioteca'
                        : s.studies?.length
                          ? s.studies.length + ' estudos'
                          : s.screens?.length
                            ? s.screens.length +
                              (s.screens.length === 1
                                ? ' tela atual'
                                : ' telas atuais')
                            : '0 rodadas'}
                  </span>
                  {open > 0 && (
                    <span className="sb-open">
                      {open} {open === 1 ? 'pendência' : 'pendências'}
                    </span>
                  )}
                  {choice ? (
                    <span className="sb-choice">
                      <Check aria-hidden="true" />
                      {choice.title}
                    </span>
                  ) : (
                    delivery && <span>Em exploração</span>
                  )}
                </small>
              </span>
              <ChevronRight aria-hidden="true" />
            </button>
            {delivery && choice && (
              <a
                className="primary"
                href={prefix + '/export/' + encodeURIComponent(choice.id)}
                aria-label={'Baixar ZIP de ' + s.title}
              >
                <Download />
                Baixar ZIP
              </a>
            )}
          </div>
        ))}
      </div>
      {total > 1 && (
        <div className="sb-pages">
          <button
            className="outline"
            disabled={current === 0}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft />
            Anterior
          </button>
          <small>
            {current + 1} / {total}
          </small>
          <button
            className="outline"
            disabled={current + 1 >= total}
            onClick={() => setPage(current + 1)}
          >
            Próxima
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  )
  return (
    <div className={'sb-browser sb-' + mode}>
      {workspace ? (
        <>
          <button
            className="outline sb-toggle"
            aria-haspopup="dialog"
            onClick={() => {
              reset('', 'Todas')
              picker.current?.showModal()
              input.current?.focus()
            }}
          >
            <Layers /> Trocar seção{' '}
            <small>
              {activeIndex >= 0
                ? activeIndex + 1 + ' de ' + sections.length
                : sections.length}
            </small>
            <ChevronDown />
          </button>
          <dialog
            className="sb-dialog"
            ref={picker}
            aria-label="Trocar seção"
            onKeyDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              if (e.target === e.currentTarget) picker.current?.close()
            }}
          >
            <div className="sb-panel">
              <div className="sb-heading">
                <h2>Trocar seção</h2>
                <button
                  aria-label="Fechar seletor"
                  onClick={() => picker.current?.close()}
                >
                  <X />
                </button>
              </div>
              {content}
            </div>
          </dialog>
        </>
      ) : (
        content
      )}
    </div>
  )
}
