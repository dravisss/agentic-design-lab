import { MarkImage, focusNow } from './Desk'
import { useEffect } from 'react'
import { useState } from 'react'
import { prefix } from './Projects'
import { ArrowLeft, ArrowRight, MessageSquare } from 'lucide-react'
const norm = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export function Archive({ d, thread, data, initial, design, annotate }: any) {
  const items: any[] = data.surfaces || []
  const [evidence, origin] = useState('')
  const [query, search] = useState(''),
    [group, filter] = useState(''),
    [page, to] = useState(0),
    [id, pick] = useState(initial?.id || ''),
    [shot, view] = useState(
      Number(new URLSearchParams(location.search).get('shot')) || 0,
    )
  const matches = items.filter(
    (x) =>
      (!evidence || x.evidence === evidence) &&
      (!group || x.group === group) &&
      norm(
        [x.id, x.title, x.detail, x.evidence, data.labels?.[x.screen]].join(
          ' ',
        ),
      ).includes(norm(query)),
  )
  const item = items.find((x) => x.id === id)
  useEffect(() => {
    if (!item) return
    const q = '?archive=1&item=' + item.id + '&shot=' + shot
    window.history.replaceState(null, '', location.pathname + q)
    focusNow(q)
  }, [id, shot])
  const img = (src: string) => prefix + '/evidence/' + src
  function select(key: string) {
    pick(key)
    view(0)
    scrollTo(0, 0)
  }
  return (
    <div className="adl-archive">
      <button onClick={() => (item ? select('') : design('screen'))}>
        <ArrowLeft />
        {item ? 'Inventário visual' : 'Mapa do produto'}
      </button>
      {item ? (
        <>
          <div className="line">
            <h1>{item.title}</h1>
            <button
              className="outline"
              onClick={() => annotate('surface', id, item.title)}
            >
              <MessageSquare /> Comentar
            </button>
          </div>
          <small>
            {id.toUpperCase()} · {item.group} · {item.evidence}
          </small>
          <p>{item.detail}</p>
          {item.screen && (
            <button
              className="primary"
              onClick={() => design('screen', item.screen)}
            >
              Ver componentes da tela <ArrowRight />
            </button>
          )}
          <p>
            <small>{item.source}</small>
          </p>
          {item.images.length > 1 && (
            <div className="flex">
              {item.images.map((x: string, i: number) => (
                <button
                  aria-pressed={shot === i}
                  key={x}
                  onClick={() => view(i)}
                >
                  Captura {i + 1}
                </button>
              ))}
            </div>
          )}
          {item.images[shot] ? (
            <MarkImage
              item={item}
              kind="surface"
              index={shot}
              d={d}
              annotate={annotate}
              thread={thread}
            />
          ) : (
            <p>Sem captura vinculada a este registro.</p>
          )}
        </>
      ) : (
        <>
          <h1>Inventário visual</h1>
          <p>
            {items.length} registros ·{' '}
            {new Set(items.flatMap((i) => i.images)).size} capturas distintas. A
            origem indica o que foi observado, simulado ou inferido no
            levantamento.
          </p>
          <div className="flex">
            <input
              type="search"
              aria-label="Buscar no inventário"
              placeholder="Buscar tela, estado ou código"
              value={query}
              onChange={(e) => {
                search(e.target.value)
                to(0)
              }}
            />
            <select
              aria-label="Tipo de interface"
              value={group}
              onChange={(e) => {
                filter(e.target.value)
                to(0)
              }}
            >
              <option value="">Todos os tipos</option>
              {[...new Set(items.map((x) => x.group))].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
            <select
              aria-label="Origem da evidência"
              value={evidence}
              onChange={(e) => {
                origin(e.target.value)
                to(0)
              }}
            >
              <option value="">Todas as origens</option>
              {[...new Set(items.map((x) => x.evidence))].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <button disabled={!page} onClick={() => to(page - 1)}>
              <ArrowLeft />
            </button>
            {matches.length ? 1 + page * 12 : 0}–
            {Math.min(page * 12 + 12, matches.length)} de {matches.length}
            <button
              disabled={(page + 1) * 12 >= matches.length}
              onClick={() => to(page + 1)}
            >
              <ArrowRight />
            </button>
          </div>
          <div className="archive-grid">
            {matches.slice(page * 12, page * 12 + 12).map((x) => (
              <button key={x.id} onClick={() => select(x.id)}>
                {x.images.length ? (
                  <img loading="lazy" alt="" src={img(x.images[0])} />
                ) : (
                  <span>{x.group}</span>
                )}
                <small>
                  {x.id.toUpperCase()}　{x.evidence}
                </small>
                <strong>
                  {(x.group === 'Rotas' && data.labels?.[x.screen]) || x.title}
                </strong>
                {x.group === 'Rotas' && <small>{x.title}</small>}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
