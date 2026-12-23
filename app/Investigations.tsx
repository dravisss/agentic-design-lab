import { useState } from 'react'
import { ArrowUpRight, MessageSquare, Search } from 'lucide-react'
import { prefix } from './Projects'
export type Investigation = {
  id: string
  version: number
  section: string
  title: string
  question: string
  finding: string
  open: string
  next: string
  limits: string
  date: string
  options: { title: string; url: string; observe: string; image?: string }[]
  sources: { path: string; note: string }[]
}
type Props = {
  rounds: { section: string; title: string; id: string }[]
  rows: Investigation[]
  vision: string
  name: string
  annotate: (kind: string, id: string, title: string) => void
  notes: {
    id: string
    text: string
    closed: boolean
    target?: { kind: string; id: string; version?: number }
  }[]
  thread: (id: string) => void
}
const norm = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export function Investigations({
  rows,
  rounds,
  vision,
  name,
  annotate,
  notes,
  thread,
}: Props) {
  const [query, filter] = useState('')
  const params = new URLSearchParams(location.search)
  const active = params.get('investigation')
  const seen = new Set<string>()
  const latest = rows.filter((r) => !seen.has(r.id) && seen.add(r.id))
  const matches = latest.filter((r) =>
    norm(
      [r.title, r.question, r.section, ...r.options.map((x) => x.title)].join(
        ' ',
      ),
    ).includes(norm(query.trim())),
  )
  const current = active ? latest.find((r) => r.id === active) : latest[0]
  const link = (id: string) =>
    prefix + '/?investigation=' + encodeURIComponent(id)
  const versions = rows.filter((r) => r.id === current?.id)
  const note = params.has('v')
    ? versions.find((x) => x.version === Number(params.get('v')))
    : current
  const comments = notes.filter(
    (n) =>
      n.target?.kind === 'investigation' &&
      n.target.id === current?.id &&
      n.target.version === note?.version &&
      !n.closed,
  )
  return (
    <div className="inq">
      <aside>
        <div className="inq-project">
          <strong>{name}</strong>
          <p>{vision}</p>
        </div>
        <div className="line">
          <strong>Investigações</strong>
          <small>{latest.length}</small>
        </div>
        {latest.length > 3 && (
          <label className="inq-filter">
            <Search />
            <input
              type="search"
              aria-label="Buscar investigação"
              placeholder="Buscar investigação"
              value={query}
              onChange={(e) => filter(e.target.value)}
            />
          </label>
        )}
        <div className="inq-list">
          {matches.map((r) => (
            <a
              key={r.id}
              href={link(r.id)}
              aria-current={current?.id === r.id ? 'page' : undefined}
            >
              {r.title}
            </a>
          ))}
          {!matches.length && <p>Nenhuma investigação encontrada.</p>}
        </div>
      </aside>
      {note && current ? (
        <section key={note.id + ':' + note.version}>
          <div className="line">
            <small className="kicker">
              {note.title} · v{note.version}
            </small>
            {note === current ? (
              <button
                className="outline"
                onClick={() =>
                  annotate(
                    'investigation',
                    note.id,
                    note.title + ' · v' + note.version,
                  )
                }
              >
                <MessageSquare />
                Comentar
              </button>
            ) : (
              <a href={link(note.id)}>Voltar à versão atual</a>
            )}
          </div>
          <h1>{note.question}</h1>
          <p className="inq-finding">{note.finding}</p>
          <div className="inq-task">
            <strong>Para experimentar</strong>
            <p>{note.next}</p>
          </div>
          <div className="inq-options">
            {note.options.map((o, i) => {
              const match = rounds.filter(
                (r) => r.section === note.section && r.title === o.title,
              )
              const url =
                note === current && match.length === 1
                  ? prefix + '/?round=' + match[0].id
                  : null
              return (
                <a
                  key={i}
                  href={url || o.url}
                  target={url ? undefined : '_blank'}
                  rel="noreferrer"
                >
                  {o.image && <img alt="" src={prefix + '/study/' + o.image} />}
                  <strong>
                    {o.title} {url ? '· Abrir no Lab' : <ArrowUpRight />}
                  </strong>
                  <span>{o.observe}</span>
                </a>
              )
            })}
          </div>
          <div className="inq-bottom">
            <div>
              <strong>Em aberto</strong>
              <p>{note.open}</p>
            </div>
            <div>
              <strong>Limites do ensaio</strong>
              <p>{note.limits}</p>
            </div>
          </div>
          {note === current &&
            rounds.some((r) => r.section === note.section) && (
              <details>
                <summary>Rodadas da seção</summary>
                {rounds
                  .filter((r) => r.section === note.section)
                  .map((r) => (
                    <p key={r.id}>
                      <a href={prefix + '/?round=' + r.id}>{r.title}</a>
                    </p>
                  ))}
              </details>
            )}
          {comments.map((c) => (
            <button key={c.id} onClick={() => thread(c.id)}>
              <MessageSquare />
              {c.text}
            </button>
          ))}
          <details>
            <summary>Fontes e evidências · {note.sources.length}</summary>
            {note.sources.map((s, i) => (
              <p key={i}>
                {s.note}
                <br />
                {/^https?:/.test(s.path) ? (
                  <a href={s.path} target="_blank" rel="noreferrer">
                    {s.path}
                  </a>
                ) : (
                  <code>{s.path}</code>
                )}
              </p>
            ))}
          </details>
          {versions.length > 1 && (
            <details>
              <summary>Versões da investigação · {versions.length}</summary>
              {versions.map((v) => (
                <p key={v.version}>
                  <a href={link(v.id) + '&v=' + v.version}>
                    v{v.version} ·{' '}
                    {new Date(v.date).toLocaleDateString('pt-BR')} ·{' '}
                    {v.question}
                  </a>
                </p>
              ))}
            </details>
          )}
        </section>
      ) : (
        <p>Investigação ou versão indisponível. Escolha outra na lista.</p>
      )}
    </div>
  )
}
