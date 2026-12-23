import { useState } from 'react'
import { prefix } from './Projects'
import { ArrowUpRight, ArrowRight } from 'lucide-react'
const normalize = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
const href = (group: string) =>
  prefix + '/?studies=' + encodeURIComponent(group)
function External({ url, children }: any) {
  return (
    <a className="source-link" href={url} target="_blank" rel="noreferrer">
      {children}
      <ArrowUpRight />
    </a>
  )
}
export function Studies({ data, sections, rounds, open }: any) {
  const { studies, baseline: b = {} } = data
  const groups = [...new Set<string>(studies.map((s: any) => s.group))]
  const g = new URLSearchParams(location.search).get('studies') || ''
  const [group, select] = useState(groups.includes(g) ? g : groups[0]),
    [q, search] = useState(''),
    [theme, choose] = useState(3)
  const themes = studies.filter((x: any) => x.theme != null)
  const ids = new Set(
    studies.filter((x: any) => x.group === group).map((x: any) => x.id),
  )
  const linked = sections.filter((s: any) =>
    s.studies?.some((id: string) => ids.has(id)),
  )
  const screens = new Set(linked.flatMap((s: any) => s.screens || []))
  const surfaces = (data.surfaces || [])
    .filter((s: any) => screens.has(s.screen) && s.images.length)
    .sort(
      (a: any, b: any) =>
        Number(b.evidence === 'App local') - Number(a.evidence === 'App local'),
    )
  const base = surfaces[0]
  const [snapshot, setSnapshot] = useState('')
  const options = base
    ? [...surfaces].flatMap((x: any) =>
        x.images.map((image: string, i: number) => ({
          ...x,
          image,
          key: x.id + '-' + i,
          caption:
            x.title +
            (x.images.length > 1 ? ' · ' + (i + 1) : '') +
            ' · ' +
            x.evidence,
        })),
      )
    : []
  const source = options.find((x: any) => x.key === snapshot) || options[0]
  const [comparison, compare] = useState<any>(null)
  const matches = studies.filter((x: any) =>
    q
      ? normalize([x.title, x.group, x.detail].join(' ')).includes(normalize(q))
      : x.group === group,
  )
  return (
    <div className="continuity">
      <div className="line">
        <div>
          <small className="kicker">{b.title}</small>
          <h1>Estudos de redesign</h1>
        </div>
        <div className="flex">
          {b.origin && <External url={b.origin}>Estúdio original</External>}
          {b.feedback && (
            <External url={b.feedback}>Decisões e favoritos</External>
          )}
        </div>
      </div>
      <p>
        Abra uma rodada para experimentar e comentar no Lab. As prévias levam ao
        acervo original, onde ficam as avaliações anteriores.
      </p>
      <div className="flex study-tabs">
        {groups.map((x) => (
          <button
            key={x}
            aria-pressed={!q && group === x}
            onClick={() => {
              search('')
              compare(null)
              setSnapshot('')
              select(x)
              window.history.replaceState(null, '', href(x))
            }}
          >
            {x}
          </button>
        ))}
        <input
          type="search"
          value={q}
          onChange={(e) => {
            compare(null)
            search(e.target.value)
          }}
          placeholder="Buscar em todos os estudos"
        />
      </div>
      {!q &&
        studies.some((x: any) => x.group === group && x.num) &&
        themes.length > 0 && (
          <div className="flex">
            <label>
              Identidade nos mapas　
              <select
                value={theme}
                onChange={(e) => choose(Number(e.target.value))}
              >
                {themes.map((t: any) => (
                  <option key={t.id} value={t.theme}>
                    {t.title}
                  </option>
                ))}
              </select>
            </label>
            {b.original && (
              <External url={b.original}>Mapas originais</External>
            )}
            {b.maps && <External url={b.maps}>Galeria completa</External>}
          </div>
        )}
      {!q && source && (
        <div className="source-pair">
          <div>
            <small>
              {source.evidence === 'App local' ? 'Produto atual' : 'Inventário'}{' '}
              · {source.id.toUpperCase()} · {source.evidence}
            </small>
            <select
              aria-label="Captura para comparar"
              style={{
                display: 'block',
                width: '100%',
                fontSize: 13,
                marginTop: 5,
              }}
              value={source.key}
              onChange={(e) => setSnapshot(e.target.value)}
            >
              {options.map((x: any) => (
                <option key={x.key} value={x.key}>
                  {x.caption}
                </option>
              ))}
            </select>
            <a href={prefix + '/?archive&item=' + source.id}>
              <img
                src={prefix + '/evidence/' + source.image}
                alt={source.caption}
              />
            </a>
          </div>
          {comparison ? (
            <div>
              <small>Estudo · {comparison.title}</small>
              <img
                src={
                  prefix +
                  '/study/' +
                  comparison.images[comparison.num ? theme : 0]
                }
                alt={comparison.title}
              />
              <button onClick={() => compare(null)}>Fechar comparação</button>
            </div>
          ) : (
            <div>
              <strong>{group} no produto</strong>
              <p>
                Esta captura vem do inventário. Escolha um estudo abaixo para
                comparar as duas telas aqui.
              </p>
              <a
                className="source-link"
                href={prefix + '/?archive&item=' + source.id}
              >
                Ver registro e capturas <ArrowRight />
              </a>
            </div>
          )}
        </div>
      )}
      {!q && themes.some((x: any) => x.group === group) && b.brand && (
        <External url={b.brand}>Consultar a marca atual do produto</External>
      )}
      <div className="present-grid">
        {matches.map((x: any) => {
          const url = x.num ? x.url.replace(/-\d+$/, '-' + theme) : x.url
          return (
            <article key={x.id}>
              <a href={url} target="_blank" rel="noreferrer">
                {x.images.length > 0 && (
                  <img
                    loading="lazy"
                    src={prefix + '/study/' + x.images[x.num ? theme : 0]}
                    alt={x.title}
                  />
                )}
                {x.palette && (
                  <div className="identity-strip">
                    {x.palette.map((c: string, i: number) => (
                      <i key={i} style={{ backgroundColor: c }} />
                    ))}
                  </div>
                )}
                <div className="line">
                  <strong>{x.title}</strong>
                  <ArrowUpRight />
                </div>
                <small>
                  {q ? x.group + ' · ' : ''}
                  {x.detail}
                </small>
              </a>
              {x.images.length > 0 && (
                <a
                  className="desk-ref"
                  href={
                    prefix + '/?study=' + x.id + '&shot=' + (x.num ? theme : 0)
                  }
                >
                  Marcar referência ↗
                </a>
              )}
              {rounds
                .filter((r: any) => r.study === x.id)
                .map((r: any) => (
                  <button
                    key={r.id}
                    onClick={() => open(r.id, x.num ? theme : r.previewTheme)}
                  >
                    Abrir {r.title} no Lab <ArrowRight />
                  </button>
                ))}
              {!q && source && x.images.length > 0 && (
                <button
                  className="outline"
                  onClick={() => {
                    compare(x)
                    requestAnimationFrame(() =>
                      document
                        .querySelector('.source-pair')
                        ?.scrollIntoView({ block: 'center' }),
                    )
                  }}
                >
                  Comparar com o produto
                </button>
              )}
            </article>
          )
        })}
      </div>
      {!matches.length && <p>Nenhum estudo encontrado.</p>}
    </div>
  )
}
