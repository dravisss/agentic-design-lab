import { useState } from 'react'
import { ArrowLeft, ArrowRight, Eye, MessageSquare } from 'lucide-react'
import { linked, screenOf, selection, visibleRounds } from '#adl/classico/lens'
import { Thumbnail } from './Library'
import { prefix } from './Projects'

const normalize = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const href = (params: Record<string, string>) =>
  prefix + '/?' + new URLSearchParams(params)

export function Production({ d }: { d: any }) {
  const [query, search] = useState('')
  const [filter, choose] = useState('Todas')
  const [preview, inspect] = useState('')
  const rounds = visibleRounds(d)
  const rows = (d.library.screens as any[]).map((screen) => {
    const history = rounds.filter((r) => screenOf(d, r) === screen.id)
    const proposal = history.find((r) => !r.study)
    const chosen = history.find((r) => selection(d, r))
    const title = d.library.labels?.[screen.id] || screen.title
    const author = proposal?.summary
      ?.match(/Produção\s*·\s*([^.\n]+)\./u)?.[1]
      ?.trim()
    const pending = d.comments.filter(
      (c: any) => !c.closed && history.some((r) => r.id === c.round),
    )
    const status = !proposal
      ? 'Sem proposta'
      : selection(d, proposal)
        ? 'Escolhida'
        : 'Para revisar'
    const area = linked(d, screen.id).find(
      (s) => !s.role || s.role === 'area',
    )?.title
    return { screen, title, area, proposal, chosen, author, status, pending }
  })
  const match = (row: (typeof rows)[number], key: string) =>
    key === 'Todas' ||
    (key === 'Com pendências' ? row.pending.length > 0 : row.status === key)
  const shown = rows.filter(
    (r) =>
      match(r, filter) &&
      normalize(
        [r.title, r.screen.route, r.area, r.author, r.proposal?.title].join(
          ' ',
        ),
      ).includes(normalize(query.trim())),
  )
  return (
    <div className="atlas prod-board">
      <a href={href({ map: '1' })}>
        <ArrowLeft size={16} />
        Todas as telas
      </a>
      <div className="line">
        <h2>Produção</h2>
        <input
          aria-label="Buscar na produção"
          type="search"
          placeholder="Tela, área ou responsável"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="prod-tabs">
        {[
          'Todas',
          'Para revisar',
          'Escolhida',
          'Sem proposta',
          'Com pendências',
        ].map((k) => (
          <button key={k} aria-pressed={k === filter} onClick={() => choose(k)}>
            {k} <strong>{rows.filter((r) => match(r, k)).length}</strong>
          </button>
        ))}
      </div>
      <p className="prod-note" aria-live="polite">
        {shown.length} de {rows.length} telas · Última proposta de cada tela. As
        pendências incluem comentários abertos em versões anteriores.
      </p>
      {!shown.length && <p>Nenhuma tela corresponde aos filtros.</p>}
      {shown.map(
        ({
          screen,
          title,
          area,
          proposal,
          chosen,
          author,
          status,
          pending,
        }) => {
          const target = href({
            screen: screen.id,
            ...(proposal ? { round: proposal.id } : {}),
          })
          return (
            <section className="prod-line" key={screen.id}>
              <div className="prod-row">
                <a href={target} className="prod-title">
                  <strong>{title}</strong>
                  <small>
                    {[area, screen.route].filter(Boolean).join(' · ')}
                  </small>
                </a>
                <div>
                  <strong
                    className={status === 'Escolhida' ? 'prod-chosen' : ''}
                  >
                    {status}
                  </strong>
                  <small>{proposal?.title}</small>
                  {chosen && chosen.id !== proposal?.id && (
                    <a
                      className="prod-other"
                      href={href({ screen: screen.id, round: chosen.id })}
                    >
                      Escolha anterior · {chosen.title}
                    </a>
                  )}
                </div>
                <div>
                  {author && <span>{author}</span>}
                  {pending.length > 0 && (
                    <a
                      className="prod-pending"
                      href={href({
                        screen: screen.id,
                        round: pending[0].round,
                        comment: pending[0].id,
                      })}
                    >
                      <MessageSquare size={15} />
                      {pending.length}{' '}
                      {pending.length === 1 ? 'pendência' : 'pendências'}
                    </a>
                  )}
                </div>
                <div className="prod-actions">
                  {proposal && (
                    <button
                      aria-expanded={preview === proposal.id}
                      aria-label={'Prévia de ' + title}
                      onClick={() =>
                        inspect(preview === proposal.id ? '' : proposal.id)
                      }
                    >
                      <Eye size={17} />
                    </button>
                  )}
                  <a href={target} aria-label={'Abrir ' + title}>
                    Abrir <ArrowRight size={16} />
                  </a>
                </div>
              </div>
              {proposal && preview === proposal.id && (
                <div className="prod-detail">
                  <Thumbnail
                    key={proposal.id}
                    round={proposal.id}
                    title={proposal.title}
                  />
                  <div>
                    <strong>{proposal.title}</strong>
                    <p>{proposal.summary}</p>
                    <a href={target}>
                      Experimentar <ArrowRight size={16} />
                    </a>
                  </div>
                </div>
              )}
            </section>
          )
        },
      )}
    </div>
  )
}
