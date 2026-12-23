import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  FolderOpen,
  MessageSquare,
  Plus,
  Copy,
  X,
  Check,
  History,
  ChevronDown,
  Star,
  LayoutGrid,
  List,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'

export const currentId = decodeURIComponent(
  location.pathname.match(/^\/p\/([^/]+)/)?.[1] || '',
)
const pathFor = (id: string) => '/p/' + encodeURIComponent(id)
export const prefix = currentId ? pathFor(currentId) : ''
const toProject = (id: string) => pathFor(id) + '/'
const query = new URLSearchParams(location.search)
export const initialReview = query.get('review') === '1'
export const resume = query.get('resume') === '1'
type Project = {
  cover?: string
  id: string
  name: string
  vision: string
  updated: string
  revision: number
  latest: { id: string; title: string } | null
  open: number
  activity: string
  sections: number
  sectionIndex?: { screen?: boolean; id: string; title: string; open: number }[]
  available: boolean
}
type DirectoryState = { projects: Project[]; offline: boolean }
const Directory = React.createContext<DirectoryState>({
  projects: [],
  offline: false,
})
const time = (value: string) => {
  const d = new Date(value)
  return Number.isFinite(+d)
    ? d.toLocaleString('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Sem atividade'
}
function useEscape(close: () => void) {
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [close])
}
const normalized = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .trim()
const favoriteKey = 'designlab:favorites'
function getStars(): string[] {
  try {
    const value = JSON.parse(localStorage.getItem(favoriteKey) || '[]')
    return Array.isArray(value)
      ? value.filter((id) => typeof id === 'string')
      : []
  } catch {
    return []
  }
}
function matches(p: Project, q: string) {
  return (
    !q ||
    normalized(p.name + ' ' + p.id).includes(q) ||
    p.sectionIndex?.some((s) => normalized(s.title).includes(q))
  )
}
function SectionLinks({ p, q }: { p: Project; q: string }) {
  if (!q || !p.available) return null
  const sections =
    p.sectionIndex?.filter((s) => normalized(s.title).includes(q)) || []
  if (!sections.length) return null
  const links = sections.map((s) => (
    <a
      key={(s.screen ? 'screen' : 'section') + s.id}
      href={
        toProject(p.id) +
        (s.screen ? '?screen=' : '?section=') +
        encodeURIComponent(s.id)
      }
    >
      {s.title}
      {s.screen && <small> · Tela</small>}
      {s.open > 0 && <small> · {s.open} em aberto</small>}
      <ArrowUpRight />
    </a>
  ))
  return (
    <div className="section-hits">
      {links.slice(0, 3)}
      {links.length > 3 && (
        <details>
          <summary>Mais {links.length - 3} seções</summary>
          {links.slice(3)}
        </details>
      )}
    </div>
  )
}
function Finder({
  value,
  onChange,
  auto = false,
}: {
  value: string
  onChange: (s: string) => void
  auto?: boolean
}) {
  return (
    <label className="project-search">
      <Search />
      <input
        type="search"
        autoFocus={auto}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Buscar projeto ou seção"
        aria-label="Buscar projeto ou seção"
      />
    </label>
  )
}
export function ProjectSwitcher({ name }: { name: string }) {
  const { projects } = React.useContext(Directory)
  const [visible, set] = useState(false),
    [term, search] = useState(''),
    [count, limit] = useState(12)
  const q = normalized(term)
  const stars = visible ? getStars() : []
  const results = visible
    ? projects
        .filter(
          (p) => p.available && (q || p.id !== currentId) && matches(p, q),
        )
        .sort(
          (a, b) => Number(stars.includes(b.id)) - Number(stars.includes(a.id)),
        )
    : []
  const root = useRef<HTMLDivElement>(null)
  useEscape(() => set(false))
  useEffect(() => {
    if (!visible) return
    const dismiss = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) set(false)
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [visible])
  if (!prefix) return <strong className="project">{name}</strong>
  return (
    <div ref={root} className="switcher">
      <button
        className="project"
        aria-expanded={visible}
        onClick={() => set(!visible)}
      >
        {name}
        <ChevronDown />
      </button>
      {visible && (
        <div className="project-menu">
          <a href="/">
            <FolderOpen />
            Todos os projetos
          </a>
          <Finder
            auto
            value={term}
            onChange={(t) => {
              search(t)
              limit(12)
            }}
          />
          {results.slice(0, count).map((p) => (
            <div key={p.id} className="switch-option">
              <a href={toProject(p.id)}>
                {stars.includes(p.id) && <Star fill="currentColor" />}
                {p.name}
                <ArrowUpRight />
              </a>
              <SectionLinks p={p} q={q} />
            </div>
          ))}
          {count < results.length && (
            <button onClick={() => limit((n) => n + 12)}>
              Mais projetos · {results.length - count}
            </button>
          )}
          {q && !results.length && <small>Nenhum resultado</small>}
        </div>
      )}
    </div>
  )
}
function Cover({ p }: { p: Project }) {
  const [html, set] = useState('')
  const host = useRef<HTMLDivElement>(null)
  const rid = p.latest?.id
  useEffect(() => {
    if (!host.current || !rid || !p.available) return
    const controller = new AbortController()
    const ob = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        ob.disconnect()
        fetch(pathFor(p.id) + '/view/' + encodeURIComponent(rid), {
          signal: controller.signal,
        })
          .then((r) => r.json())
          .then((result) => {
            if (!controller.signal.aborted) set(result.html || '')
          })
          .catch(() => {})
      },
      { rootMargin: '150px' },
    )
    ob.observe(host.current)
    return () => {
      controller.abort()
      ob.disconnect()
    }
  }, [rid, p.available, p.id])
  return (
    <div ref={host} className="project-preview" inert>
      {p.cover ? (
        <img
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'top',
          }}
          src={pathFor(p.id) + '/evidence/' + p.cover}
          alt="Captura do produto"
        />
      ) : html && p.available ? (
        <iframe
          title={'Prévia · ' + p.name}
          loading="lazy"
          tabIndex={-1}
          sandbox="allow-scripts"
          srcDoc={html}
        />
      ) : (
        <div>
          <FolderOpen />
          {!p.available
            ? 'Pasta indisponível'
            : rid
              ? 'Abrindo prévia…'
              : 'Inventário inicial'}
        </div>
      )}
    </div>
  )
}
function ProjectCard({
  p,
  compact,
  q,
  starred,
  star,
}: {
  p: Project
  compact: boolean
  q: string
  starred: boolean
  star: () => void
}) {
  const path = toProject(p.id)
  const top = (
    <>
      {!compact && <Cover key={p.latest?.id} p={p} />}
      <div className="project-copy">
        <div className="line">
          <h2>{p.name}</h2>
          {p.available && !compact && <ArrowUpRight />}
        </div>
        <p>
          {p.available
            ? (compact ? p.latest?.title : p.vision) ||
              p.latest?.title ||
              'Aguardando a primeira proposta do agente.'
            : 'Reconecte a pasta do projeto para retomar o trabalho.'}
        </p>
      </div>
    </>
  )
  return (
    <article className={compact ? 'project-row' : 'project-card'}>
      <button
        className="favorite"
        aria-label={(starred ? 'Desfavoritar ' : 'Favoritar ') + p.name}
        title={starred ? 'Remover dos favoritos' : 'Favoritar neste navegador'}
        aria-pressed={starred}
        onClick={star}
      >
        <Star fill={starred ? 'currentColor' : 'none'} />
      </button>
      {p.available ? (
        <a className="project-top" href={path}>
          {top}
        </a>
      ) : (
        top
      )}
      <SectionLinks p={p} q={q} />
      {compact && (
        <small className="updated">
          {p.available ? time(p.updated) : 'Indisponível'}
        </small>
      )}
      <div className="line project-actions">
        {p.available && p.open > 0 ? (
          <a className="pending" href={path + '?review=1'}>
            <MessageSquare />
            {p.open} em aberto
          </a>
        ) : (
          <small>
            {p.sections} {p.sections === 1 ? 'seção' : 'seções'}
          </small>
        )}
        {p.available && (
          <a href={path + (p.latest ? '?resume=1' : '')}>
            {p.latest ? 'Retomar' : 'Abrir projeto'} <ArrowRight />
          </a>
        )}
      </div>
    </article>
  )
}
function Home() {
  const { projects, offline } = React.useContext(Directory)
  const [guide, toggle] = useState(false),
    [pending, filter] = useState(query.get('pending') === '1'),
    [favorites, onlyStars] = useState(query.get('favorites') === '1'),
    [stars, saveStars] = useState(getStars),
    [term, search] = useState(query.get('q') || ''),
    [order, sort] = useState(query.get('sort') || 'date'),
    [mode, view] = useState(query.get('view') || ''),
    [page, change] = useState(
      Math.max(0, parseInt(query.get('page') || '0') || 0),
    ),
    [activityLimit, more] = useState(5),
    [copied, status] = useState('')
  useEscape(() => toggle(false))
  const open = projects.filter((p) => p.available && p.open > 0)
  const total = open.reduce((a, p) => a + p.open, 0)
  const q = normalized(term),
    compact = mode ? mode === 'list' : projects.length > 9
  const starred = projects.filter((p) => stars.includes(p.id))
  const matched = (pending ? open : projects).filter(
    (p) => (!favorites || stars.includes(p.id)) && matches(p, q),
  )
  const active = matched.filter((p) => p.available && p.activity)
  const sorted = [...matched].sort((a, b) =>
    order === 'name'
      ? a.name.localeCompare(b.name, 'pt-BR', { numeric: true })
      : order === 'open'
        ? b.open - a.open
        : order === 'star'
          ? Number(stars.includes(b.id)) - Number(stars.includes(a.id))
          : 0,
  )
  const size = compact ? 24 : 6,
    pages = Math.ceil(sorted.length / size),
    index = Math.max(0, Math.min(pages - 1, page)),
    start = index * size
  const shown = sorted.slice(start, start + size)
  useEffect(() => {
    const qs = new URLSearchParams()
    if (term) qs.set('q', term)
    if (order !== 'date') qs.set('sort', order)
    if (mode) qs.set('view', mode)
    if (pending) qs.set('pending', '1')
    if (favorites) qs.set('favorites', '1')
    if (index) qs.set('page', String(index))
    history.replaceState(null, '', qs.size ? '/?' + qs : '/')
  }, [term, order, mode, pending, favorites, index])
  function turn(i: number) {
    change(i)
    document.querySelector('.hub-intro')?.scrollIntoView({ block: 'start' })
  }
  function mark(id: string) {
    const next = stars.includes(id)
      ? stars.filter((s) => s !== id)
      : [...stars, id]
    saveStars(next)
    try {
      localStorage.setItem(favoriteKey, JSON.stringify(next))
    } catch {}
  }
  function reset() {
    change(0)
    filter(false)
    onlyStars(false)
    search('')
    more(5)
  }

  const add =
    'Use o Agentic Design Lab neste projeto. Consulte adl project list e registre a pasta atual com adl project add . se ainda não estiver no índice. Leia adl guide, confira o inventário e preserve o código original. Proponha dois caminhos para compararmos.'
  return (
    <>
      <header className="hub-header">
        <div className="wrap line">
          <div className="flex">
            <span className="brand">
              <img width="28" height="28" alt="" src="data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNTYgMjU2IiBmaWxsPSIjMTAzOTJmIiBjb2xvcj0iIzEwMzkyZiI+PHRpdGxlPkFnZW50aWMgRGVzaWduIExhYjwvdGl0bGU+PHBhdGggZD0iTTM2IDIwNyAxMDMgNjJRMTI4IDkgMTUzIDYyTDIxMyAxOTFRMjIyIDIxMSAxOTggMjExSDE2NlExMzAgMjExIDEzMCAxNTUiIGZpbGw9Im5vbmUiIHN0cm9rZT0iY3VycmVudENvbG9yIiBzdHJva2Utd2lkdGg9IjMyIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48Y2lyY2xlIGN4PSIzNiIgY3k9IjIwNyIgcj0iMjgiLz48Y2lyY2xlIGN4PSIxMzAiIGN5PSIxNTAiIHI9IjI5IiBmaWxsPSIjY2M0ODIzIi8+PC9zdmc+" /> Design Lab
            </span>
            <small>Local</small>
          </div>
          <button
            className="dark"
            onClick={() => {
              status('')
              toggle(true)
            }}
          >
            <Plus />
            Adicionar projeto
          </button>
        </div>
      </header>
      <main className="wrap hub">
        {offline && (
          <p role="alert">
            Sem conexão com o serviço local. Tentando reconectar…
          </p>
        )}
        <div className="line hub-intro">
          <h1>Projetos</h1>
          <div className="tabs flex">
            <button aria-pressed={!pending && !favorites} onClick={reset}>
              Todos · {projects.length}
            </button>
            <button
              aria-pressed={favorites}
              onClick={() => {
                change(0)
                onlyStars(!favorites)
              }}
            >
              <Star /> Favoritos · {starred.length}
            </button>
            <button
              aria-pressed={pending}
              onClick={() => {
                change(0)
                filter(!pending)
              }}
            >
              <MessageSquare />
              Em revisão · {total}
            </button>
          </div>
        </div>
        {projects.length > 0 && (
          <div className="portfolio-tools">
            <Finder
              value={term}
              onChange={(s) => {
                search(s)
                change(0)
              }}
            />
            <select
              aria-label="Ordenar projetos"
              value={order}
              onChange={(e) => {
                sort(e.target.value)
                change(0)
              }}
            >
              <option value="date">Mais recentes</option>
              <option value="name">Nome · A–Z</option>
              <option value="open">Mais pendências</option>
              <option value="star">Favoritos primeiro</option>
            </select>
            <div className="tabs flex">
              <button
                aria-label="Cartões"
                title="Cartões"
                aria-pressed={!compact}
                onClick={() => {
                  view('cards')
                  change(Math.floor(start / 6))
                }}
              >
                <LayoutGrid />
              </button>
              <button
                aria-label="Lista"
                title="Lista"
                aria-pressed={compact}
                onClick={() => {
                  view('list')
                  change(Math.floor(start / 24))
                }}
              >
                <List />
              </button>
            </div>
          </div>
        )}
        {!projects.length ? (
          <section className="paper">
            <FolderOpen />
            <h2>Comece com uma pasta</h2>
            <p>
              Seu agente pode organizar um produto existente ou preparar a
              primeira experiência de uma ideia nova.
            </p>
            <button className="primary" onClick={() => toggle(true)}>
              Como começar <ArrowRight />
            </button>
          </section>
        ) : !matched.length ? (
          <div className="paper">
            {pending && !open.length
              ? 'Nenhum comentário em aberto.'
              : 'Nenhum projeto encontrado.'}
            <button onClick={reset}>Limpar filtros</button>
          </div>
        ) : (
          <>
            <section
              className={compact ? 'project-list' : 'project-grid'}
              aria-label="Projetos"
            >
              {shown.map((p) => (
                <ProjectCard
                  key={p.id}
                  p={p}
                  q={q}
                  compact={compact}
                  starred={stars.includes(p.id)}
                  star={() => mark(p.id)}
                />
              ))}
            </section>
            {pages > 1 && (
              <div className="line pager">
                <small aria-live="polite">
                  {start + 1}–{start + shown.length} de {matched.length}{' '}
                  projetos
                </small>
                <div className="flex">
                  <button disabled={!index} onClick={() => turn(index - 1)}>
                    <ChevronLeft />
                    Anterior
                  </button>
                  <span>
                    {index + 1} / {pages}
                  </span>
                  <button
                    disabled={index === pages - 1}
                    onClick={() => turn(index + 1)}
                  >
                    Próxima
                    <ChevronRight />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
        {active.length > 0 && (
          <section className="recent">
            <h2>
              <History />
              Atividade recente
            </h2>
            {active.slice(0, activityLimit).map((p) => (
              <a key={p.id} href={toProject(p.id)}>
                <strong>{p.name}</strong>
                <span>{p.activity}</span>
                <small>{time(p.updated)}</small>
                <ArrowUpRight />
              </a>
            ))}
            {active.length > activityLimit && (
              <button onClick={() => more((n) => n + 10)}>
                Mais atividade <ChevronDown />
              </button>
            )}
          </section>
        )}
      </main>
      {guide && (
        <div className="shade" onClick={() => toggle(false)}>
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Adicionar projeto"
            className="drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="line">
              <small className="kicker">Design Lab</small>
              <button
                autoFocus
                aria-label="Fechar"
                onClick={() => toggle(false)}
              >
                <X />
              </button>
            </div>
            <h2>Adicionar projeto</h2>
            <p>
              Abra a pasta do projeto no agente que preferir e envie esta
              instrução.
            </p>
            <blockquote>{add}</blockquote>
            <button
              className="outline"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(add)
                  status('Copiado')
                } catch {
                  status('Selecione o texto acima para copiar.')
                }
              }}
            >
              {copied === 'Copiado' ? <Check /> : <Copy />}
              {copied || 'Copiar instrução'}
            </button>
            <h3>Ou pelo terminal</h3>
            <code>adl project add "/caminho/do/projeto"</code>
            <p>
              A galeria acompanha as mudanças automaticamente. Cada projeto
              mantém seu próprio histórico.
            </p>
          </section>
        </div>
      )}
    </>
  )
}
export function Projects({ children }: { children: React.ReactNode }) {
  const [projects, update] = useState<Project[] | null>(null),
    [offline, err] = useState(false),
    [single, legacy] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let timer = 0,
      etag: string | null = null
    async function poll() {
      try {
        const r = await fetch('/projects', {
          signal: controller.signal,
          headers: etag ? { 'If-None-Match': etag } : undefined,
        })
        if ([204, 404].includes(r.status) && !prefix) {
          legacy(true)
          return
        }
        if (r.status === 304 && etag) {
          err(false)
        } else {
          if (!r.ok) throw Error()
          const items: Project[] = await r.json()
          if (!Array.isArray(items)) throw Error()
          items.sort(
            (a, b) =>
              (Date.parse(b.updated) || 0) - (Date.parse(a.updated) || 0),
          )
          etag = r.headers.get('etag')
          update(items)
          err(false)
        }
      } catch {
        if (!controller.signal.aborted) err(true)
      }
      if (!controller.signal.aborted)
        timer = window.setTimeout(poll, prefix ? 7500 : 2500)
    }
    poll()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [])
  if (single) return children
  if (!projects && !prefix)
    return (
      <main className="wrap">
        {offline ? 'Reconectando ao servidor local…' : 'Abrindo projetos…'}
      </main>
    )
  if (
    prefix &&
    projects &&
    !projects.find((p) => p.id === currentId)?.available
  )
    return (
      <main className="wrap">
        <h1>Projeto indisponível</h1>
        <a href="/">Voltar aos projetos</a>
      </main>
    )
  return (
    <Directory.Provider value={{ projects: projects || [], offline }}>
      {prefix ? children : <Home />}
    </Directory.Provider>
  )
}
