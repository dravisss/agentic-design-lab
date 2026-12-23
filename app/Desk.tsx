import { Thumbnail } from './Library'
import { Production } from './Production'
import { useEffect, useState, useRef } from 'react'
import { prefix, currentId } from './Projects'
import { linked, screenOf, selection, visibleRounds } from '#adl/classico/lens'
import {
  ArrowRight,
  ArrowLeft,
  Check,
  MessageSquare,
  Layers,
  Search,
  Download,
  ArrowUpRight,
} from 'lucide-react'
const href = (q: Record<string, string>) =>
  prefix + '/?' + new URLSearchParams(q)
const label = (d: any, x: any) => d.library.labels?.[x.id] || x.title
const text = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
function shots(d: any, id: string) {
  return (d.library.surfaces || [])
    .filter((x: any) => x.screen === id)
    .sort(
      (a: any, b: any) =>
        Number(b.evidence === 'App local') - Number(a.evidence === 'App local'),
    )
}
export function focusNow(query: string) {
  if (document.visibilityState === 'hidden' || !query) return
  fetch(prefix + '/focus', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
    keepalive: true,
  }).catch(() => {})
}
export function ProjectMap({ d, home = false }: any) {
  const [search, filter] = useState(''),
    [future, toggle] = useState(
      new URLSearchParams(location.search).has('future'),
    ),
    [last, resume] = useState<any>(null)
  useEffect(() => {
    fetch(prefix + '/focus')
      .then((r) => r.json())
      .then(resume)
      .catch(() => {})
  }, [])
  function switchView(v: boolean) {
    toggle(v)
    const u = new URL(location.href)
    if (v) u.searchParams.set('future', '1')
    else u.searchParams.delete('future')
    history.replaceState(null, '', u)
  }
  if (!home && new URLSearchParams(location.search).get('production') === '1')
    return <Production d={d} />
  const lib = d.library,
    sections = d.product.sections,
    rounds = visibleRounds(d),
    latest = rounds.find((r) => !r.study),
    chosen = rounds.filter((r) => selection(d, r))
  const areas = sections
    .filter((s: any) => !s.role || s.role === 'area')
    .sort((a: any, b: any) => (a.order ?? 999) - (b.order ?? 999))
  const groups = [...areas, { id: 'other', title: 'Outras telas' }]
    .map((s) => ({
      ...s,
      items: lib.screens.filter(
        (x: any) =>
          (areas.find((z: any) =>
            z.primary ? z.primary === x.id : z.screens?.includes(x.id),
          )?.id || 'other') === s.id &&
          text(
            [s.title, label(d, x), x.route, ...(x.states || [])].join(' '),
          ).includes(text(search)),
      ),
    }))
    .filter((s) => s.items.length)
  const previous = new URLSearchParams(last?.query || ''),
    prev =
      rounds.find((r) => r.id === previous.get('round')) ||
      lib.screens.find((x: any) => x.id === previous.get('screen')) ||
      sections.find((s: any) => s.id === previous.get('section'))
  return (
    <div className="atlas">
      {home && (
        <section className="atlas-intro">
          <div>
            <small className="kicker">Projeto</small>
            <h1>{d.product.name}</h1>
            <p>{d.product.vision}</p>
          </div>
          <div className="atlas-continue">
            {prev && (
              <a href={prefix + '/' + last.query}>
                <small>Continuar de onde parei</small>
                <strong>
                  {lib.labels?.[prev.id] || prev.title} <ArrowRight />
                </strong>
              </a>
            )}
            {latest && prev?.id !== latest.id && (
              <a
                href={href({
                  round: latest.id,
                  ...(latest.from ? { compare: latest.from } : {}),
                })}
              >
                <small>
                  {selection(d, latest)
                    ? 'Versão escolhida'
                    : 'Exploração recente'}{' '}
                  · {sections.find((s: any) => s.id === latest.section)?.title}
                </small>
                <strong>
                  {latest.title} <ArrowRight />
                </strong>
                {latest.summary}
              </a>
            )}
          </div>
        </section>
      )}
      <div className="line">
        <h2>{home ? 'Mapa do produto' : 'Telas do produto'}</h2>
        <div className="flex">
          <a className="prod-entry" href={href({map:'1', production:'1'})}>Produção <ArrowRight size={16} /></a>
          <div className="flex atlas-switch">
          <button aria-pressed={!future} onClick={() => switchView(false)}>
            Hoje
          </button>
          <button aria-pressed={future} onClick={() => switchView(true)}>
            Em construção
          </button>
          </div>
        </div>
      </div>
      {home && (
        <div className="flex desk-links">
          <a href={href({ data: '1' })}>Dados e fontes</a>
          {d.investigations?.length > 0 && (
            <a href={href({ investigation: d.investigations[0].id })}>
              Investigações
            </a>
          )}
          <a href={href({ archive: '1' })}>Inventário visual</a>
        </div>
      )}
      <div className="atlas-layout">
        <aside>
          <label>
            <Search />
            <input
              type="search"
              placeholder="Buscar uma tela"
              value={search}
              onChange={(e) => filter(e.target.value)}
            />
          </label>
          <small>Áreas do produto</small>
          {areas
            .filter((s: any) => !s.screens?.length)
            .map((s: any) => (
              <a key={s.id} href={href({ section: s.id })}>
                {s.title} ↗
              </a>
            ))}
          {groups.map((g) => (
            <a key={g.id} href={'#area-' + g.id}>
              {g.title}
              <span>{g.items.length}</span>
            </a>
          ))}
          {['journey', 'study', 'design'].map((k, i) => {
            const a = sections.filter((s: any) => s.role === k)
            return (
              a.length > 0 && (
                <div key={k}>
                  <small>
                    {['Jornadas', 'Estudos transversais', 'Design'][i]}
                  </small>
                  {a.map((s: any) => (
                    <a key={s.id} href={href({ section: s.id })}>
                      {s.title} <ArrowRight />
                    </a>
                  ))}
                </div>
              )
            )
          })}
        </aside>
        <div>
          {future && (
            <p>
              As escolhas substituem a referência de cada tela nesta visão. Onde
              a decisão segue aberta, a tela atual permanece visível.
            </p>
          )}
          {future &&
            chosen
              .filter((r) => !screenOf(d, r))
              .map((r) => (
                <a className="desk-row" key={r.id} href={href({ round: r.id })}>
                  <Check />
                  {r.title} ·{' '}
                  {r.part ||
                    sections.find((s: any) => s.id === r.section)?.title}
                </a>
              ))}
          {!groups.length && <p>Nenhuma tela encontrada.</p>}
          {groups.map((g) => (
            <section id={'area-' + g.id} key={g.id}>
              <div className="line">
                <h3>{g.title}</h3>
                {g.task && (
                  <a href={href({ section: g.id })}>
                    Abrir seção <ArrowRight />
                  </a>
                )}
              </div>
              {g.items.map((x: any) => {
                const ss = shots(d, x.id),
                  current = ss.find(
                    (s: any) => s.evidence === 'App local' && s.images.length,
                  ),
                  rr = rounds.filter((r) => screenOf(d, r) === x.id),
                  choices = rr.filter((r) => selection(d, r)),
                  exp = rr.filter((r) => !r.study)
                return (
                  <a
                    key={x.id}
                    className="atlas-row"
                    href={href(
                      future && choices.length
                        ? { screen: x.id, tab: 'chosen' }
                        : { screen: x.id },
                    )}
                  >
                    {future && choices.length ? (
                      <Thumbnail
                        round={choices[0].id}
                        title={choices[0].title}
                      />
                    ) : current ? (
                      <img
                        loading="lazy"
                        alt=""
                        src={prefix + '/evidence/' + current.images[0]}
                      />
                    ) : (
                      <span className="atlas-picked">
                        <Layers />
                      </span>
                    )}
                    <div>
                      <strong>{label(d, x)}</strong>
                      <small>
                        {x.route} ·{' '}
                        {current ? 'Captura local' : 'Sem captura local'}
                      </small>
                    </div>
                    <div className="atlas-progress">
                      {future
                        ? choices.length
                          ? choices.map((r) => r.title).join(' · ')
                          : 'Mantém a referência'
                        : exp.length
                          ? exp.length + ' em exploração'
                          : rr.length
                            ? rr.length + ' do acervo'
                            : ss.length + ' registros'}
                      <small>
                        {choices.length
                          ? 'Escolha registrada'
                          : future && exp.length
                            ? 'Em exploração'
                            : ''}
                      </small>
                    </div>
                    <ArrowRight />
                  </a>
                )
              })}
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
export function MarkImage({
  item,
  kind,
  index,
  d,
  annotate,
  thread,
  active,
}: any) {
  const [mark, set] = useState(false),
    [rect, box] = useState<any>(null),
    start = useRef<any>(null)
  const file = item.images[index],
    src = prefix + (kind === 'study' ? '/study/' : '/evidence/') + file
  const notes = d.comments.filter(
    (n: any) =>
      n.target?.kind === kind &&
      n.target.id === item.id &&
      n.anchor.image === file &&
      (!n.closed || n.id === active),
  )
  function xy(e: any) {
    const b = e.currentTarget.getBoundingClientRect(),
      unit = (n: number) => Math.min(1, Math.max(n, 0))
    return {
      x: unit((e.clientX - b.left) / b.width),
      y: unit((e.clientY - b.top) / b.height),
    }
  }
  function region(e: any) {
    const p = start.current,
      q = xy(e)
    return {
      index,
      x: Math.min(p.x, q.x),
      y: Math.min(p.y, q.y),
      w: Math.abs(q.x - p.x),
      h: Math.abs(q.y - p.y),
    }
  }
  const style = (p: any) => ({
    left: p.x * 100 + '%',
    top: p.y * 100 + '%',
    width: p.w * 100 + '%',
    height: p.h * 100 + '%',
  })
  const slots: number[] = []
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (active)
      container.current
        ?.querySelector('.pin-active')
        ?.scrollIntoView({ block: 'center' })
  }, [active, file])
  return (
    <div ref={container}>
      <div className="line desk-tools">
        <button
          className={mark ? 'primary' : 'outline'}
          onClick={() => set(!mark)}
        >
          <MessageSquare />
          {mark ? 'Cancelar marcação' : 'Marcar na imagem'}
        </button>
        {mark ? (
          <span>Clique em um ponto ou arraste para marcar uma região.</span>
        ) : (
          <a href={src} target="_blank" rel="noreferrer">
            Ampliar ↗
          </a>
        )}
      </div>
      <div
        className={'desk-img ' + (mark ? 'marking' : '')}
        onPointerDown={(e) => {
          if (mark) {
            e.currentTarget.setPointerCapture(e.pointerId)
            start.current = xy(e)
          }
        }}
        onPointerMove={(e) => {
          if (start.current) box(region(e))
        }}
        onPointerCancel={() => {
          start.current = null
          box(null)
        }}
        onPointerUp={(e) => {
          if (!start.current) return
          const p = region(e)
          start.current = null
          box(null)
          set(false)
          annotate(kind, item.id, item.title, p)
        }}
      >
        <img draggable={false} src={src} alt={item.title} />
        {rect && <i style={style(rect)} />}
        {notes.map((n: any, i: number) => {
          const { x, y } = n.anchor
          let shift = 0
          while (
            notes.slice(0, i).some((prev: any, j: number) => {
              const a = prev.anchor
              return (
                Math.abs(a.x - x) < 0.055 &&
                Math.abs(a.y - y) < 0.055 &&
                slots[j] === shift
              )
            })
          )
            shift++
          slots.push(shift)
          return (
            <i
              className={active === n.id ? 'pin-active' : ''}
              key={n.id}
              style={style(n.anchor)}
            >
              <button
                style={{
                  left: (x > 0.5 ? -1 : 1) * shift * 34,
                  zIndex: active === n.id ? 3 : 1,
                }}
                title={n.text}
                onClick={() => thread(n)}
              >
                {n.number}
              </button>
            </i>
          )
        })}
      </div>
      {notes.map((n: any) => (
        <button key={n.id} onClick={() => thread(n)}>
          #{n.number}　{n.text}
        </button>
      ))}
    </div>
  )
}
export function Desk({ d, annotate, thread, guide, preview }: any) {
  const q = new URLSearchParams(location.search),
    id = q.get('screen') || '',
    lib = d.library || {},
    x = lib.screens?.find((s: any) => s.id === id),
    study = lib.studies?.find((s: any) => s.id === q.get('study'))
  const tabs = ['Hoje', 'Acervo', 'Explorações', 'Proposta atual', 'Histórico'],
    keys = ['today', 'collection', 'experiments', 'chosen', 'history']
  const groups = linked(d, id),
    area =
      groups.find(
        (s) =>
          (!s.role || s.role === 'area') && (!s.primary || s.primary === id),
      ) || groups[0],
    ss = shots(d, id),
    item =
      study ||
      ss.find((s: any) => s.id === q.get('state')) ||
      ss.find((s: any) => s.images.length) ||
      ss[0]
  const index = item?.images[Number(q.get('shot'))] ? Number(q.get('shot')) : 0,
    tab = study ? 'reference' : q.get('tab') || 'today'
  const rounds = visibleRounds(d),
    rr = rounds.filter((r) => id && screenOf(d, r) === id),
    related = groups.filter((s) => s !== area && s.role !== 'journey')
  const shared = rounds.filter(
    (r) => related.some((s) => s.id === r.section) && !rr.includes(r),
  )
  const studies = (lib.studies || []).filter((s: any) =>
    area?.studies?.includes(s.id),
  )
  const query = {
    ...(id ? { screen: id } : {}),
    ...(study ? { study: study.id } : {}),
  }
  const list = rr.filter((r) =>
    tab === 'chosen'
      ? selection(d, r)
      : tab === 'experiments'
        ? !r.study
        : tab === 'collection'
          ? r.study
          : true,
  )
  const notes = d.comments.filter((c: any) =>
    study
      ? c.target?.id === study.id
      : c.target?.id === id ||
        ss.some((s: any) => s.id === c.target?.id) ||
        rr.some((r) => r.id === c.round),
  )
  const split = rr.find((r) => r.id === q.get('split'))
  const row = (r: any) => (
    <a className="desk-row" key={r.id} href={href({ round: r.id, screen: id })}>
      <span>
        <strong>{r.title}</strong>
        <small>{r.summary}</small>
      </span>
      {selection(d, r) ? <Check /> : <ArrowRight />}
    </a>
  )
  if (!x && !study) return <a href={href({ map: '1' })}>Voltar ao mapa</a>
  return (
    <div className="atlas">
      <a
        href={href(
          study && id
            ? { screen: id, tab: 'collection' }
            : study
              ? { studies: study.group }
              : { map: '1' },
        )}
      >
        <ArrowLeft />
        {study ? 'Acervo' : 'Telas do produto'}
      </a>
      <div className="line desk-heading">
        <div>
          <small className="kicker">
            {study?.group || area?.title}　{x?.route}
          </small>
          <h1>{study?.title || label(d, x)}</h1>
        </div>
        <button className="dark" onClick={guide}>
          Continuar com agente <ArrowRight />
        </button>
      </div>
      {!study && (
        <div className="flex desk-tabs">
          {keys.map((k, i) => (
            <a
              key={k}
              aria-current={tab === k ? 'page' : undefined}
              href={href({ screen: id, tab: k })}
            >
              {tabs[i]}
            </a>
          ))}
        </div>
      )}
      {split && (
        <div className="line desk-tools">
          <strong>Hoje × {split.title}</strong>
          <a href={href({ screen: id })}>Sair da comparação</a>
        </div>
      )}
      <div className={'desk-layout ' + (split ? 'desk-split' : '')}>
        <div>
          {['today', 'reference'].includes(tab) ? (
            <>
              {ss.length > 1 && !study && (
                <div className="flex">
                  {ss.map((s: any) => (
                    <a
                      key={s.id}
                      aria-current={s === item ? 'page' : undefined}
                      href={href({
                        screen: id,
                        state: s.id,
                        ...(split ? { split: split.id } : {}),
                      })}
                    >
                      {s.title} · {s.evidence}
                    </a>
                  ))}
                </div>
              )}
              {item && (
                <>
                  <div className="line">
                    <p>{item.evidence || study?.group}</p>
                    {study && (
                      <a href={study.url} target="_blank" rel="noreferrer">
                        Estúdio original ↗
                      </a>
                    )}
                  </div>
                  {item.images.length > 1 && (
                    <div className="flex">
                      {item.images.map((_: any, i: number) => (
                        <a
                          key={i}
                          aria-current={index === i ? 'page' : undefined}
                          href={href({
                            ...query,
                            state: item.id,
                            shot: String(i),
                            ...(split ? { split: split.id } : {}),
                          })}
                        >
                          Captura {i + 1}
                        </a>
                      ))}
                    </div>
                  )}
                </>
              )}
              {item?.images.length ? (
                <MarkImage
                  {...{ item, d, index, annotate, thread }}
                  kind={study ? 'study' : 'surface'}
                  active={q.get('comment')}
                />
              ) : (
                <p>
                  Sem imagem local. Consulte o código e os estados
                  identificados.
                </p>
              )}
              {!study && (
                <details>
                  <summary>Fontes e limites desta captura</summary>
                  <p>{item?.detail}</p>
                  <p>{x.path}</p>
                </details>
              )}
            </>
          ) : (
            <>
              {tab === 'chosen' && !list.length && (
                <p>
                  A tela atual permanece como referência até você escolher uma
                  proposta.
                </p>
              )}
              {tab === 'experiments' && !list.length && (
                <p>
                  Sem exploração nova para esta tela. Indique o que deseja mudar
                  ao agente. Os estudos anteriores estão no acervo.
                </p>
              )}
              {list.map(row)}
              {tab === 'chosen' &&
                list.map((r) => <div key={r.id}>{preview(r)}</div>)}
              {tab === 'collection' &&
                studies.map((s: any) => (
                  <a
                    className="desk-row"
                    key={s.id}
                    href={href({ screen: id, study: s.id })}
                  >
                    {s.title} · {s.group}
                    <ArrowUpRight />
                  </a>
                ))}
              {tab === 'collection' && !list.length && !studies.length && (
                <p>Sem estudos exclusivos desta tela.</p>
              )}
              {tab === 'history' && list.length === 0 && notes.length === 0 && (
                <p>Sem revisões ou versões registradas para esta tela.</p>
              )}
              {tab === 'history' &&
                notes.map((n: any) => (
                  <button key={n.id} onClick={() => thread(n)}>
                    #{n.number}　{n.text}
                  </button>
                ))}
              {tab === 'history' &&
                d.history
                  .filter((h: any) => rr.some((r) => r.id === h.round))
                  .map((h: any) => (
                    <p key={h.id}>
                      {h.summary} · {new Date(h.date).toLocaleDateString()}
                    </p>
                  ))}
            </>
          )}
        </div>
        {split ? (
          <div className="desk-version">{preview(split)}</div>
        ) : (
          <aside>
            {rr.length > 0 && (
              <>
                <small>Comparar com a tela atual</small>
                <select
                  aria-label="Comparar com a tela atual"
                  value=""
                  onChange={(e) =>
                    location.assign(
                      href({
                        screen: id,
                        split: e.target.value,
                        state: item?.id || '',
                        shot: String(index),
                      }),
                    )
                  }
                >
                  <option disabled value="">
                    Escolha uma versão
                  </option>
                  {rr.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </>
            )}
            {area && (
              <>
                <small>Seção</small>
                <a href={href({ section: area.id })}>
                  {area.title}
                  <ArrowRight />
                </a>
                <p>{area.task}</p>
              </>
            )}
            {rr.length > 0 && (
              <>
                <small>Retomar nesta tela</small>
                {rr.slice(0, 2).map(row)}
              </>
            )}
            {shared.length > 0 && (
              <>
                <small>Estudos relacionados</small>
                {shared.map(row)}
              </>
            )}
            {related.map((s) => (
              <a key={s.id} href={href({ section: s.id })}>
                {s.title} ↗
              </a>
            ))}
            {x && (
              <>
                <small>Estados detectados no código</small>
                <p>{x.states?.join(' · ') || 'A verificar'}</p>
                <a href={href({ kind: 'screen', item: id })}>
                  Componentes · {x.components?.length || 0} <ArrowRight />
                </a>
              </>
            )}
            {notes.length > 0 && (
              <>
                <small>Revisão</small>
                {notes.map((n: any) => (
                  <button key={n.id} onClick={() => thread(n)}>
                    #{n.number}　{n.text}
                  </button>
                ))}
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
export function Decisions({ d, open, thread }: any) {
  const chosen = visibleRounds(d).filter((r) => selection(d, r)),
    kept = d.comments.filter((n: any) => n.keep || n.intent)
  return (
    <div className="atlas">
      <h2>Escolhas para entrega · {chosen.length}</h2>
      {!chosen.length && (
        <p>
          As explorações seguem abertas. Use Escolher na versão que quiser
          incorporar.
        </p>
      )}
      {chosen.map((r) => (
        <div key={r.id} className="line desk-row">
          <button onClick={() => open(r.id)}>
            {d.product.sections.find((s: any) => s.id === r.section)?.title} /{' '}
            {r.part ||
              d.library?.studies?.find((s: any) => s.id === r.study)
                ?.group}{' '}
            · {r.title}
          </button>
          <a className="primary" href={prefix + '/export/' + r.id}>
            <Download /> Baixar ZIP
          </a>
        </div>
      ))}
      <h2>Decisões sobre fragmentos · {kept.length}</h2>
      {!kept.length && (
        <p>Marque o que vale manter ao comentar uma tela ou uma versão.</p>
      )}
      {kept.map((n: any) => (
        <button key={n.id} onClick={() => thread(n)}>
          {n.keep
            ? 'Preservar'
            : n.intent === 'try'
              ? 'Experimentar'
              : 'Evitar'}{' '}
          · #{n.number}　{n.text}
        </button>
      ))}
    </div>
  )
}
