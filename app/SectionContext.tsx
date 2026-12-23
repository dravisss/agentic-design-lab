import { useState } from 'react'
import { prefix } from './Projects'
import type { Investigation } from './Investigations'
import { ArrowUpRight } from 'lucide-react'
type Row = { id: string; title: string; study?: string }
type Props = {
  area: { id: string; screens?: string[]; studies?: string[]; gallery?: string }
  sections: { id: string; title: string; screens?: string[] }[]
  data: any
  notes: Investigation[]
  versions: Row[]
  design: (kind: string, id?: string) => void
  open: (id: string, alt?: string) => void
}
export function SectionContext({
  area,
  sections,
  data,
  notes,
  versions,
  design,
  open,
}: Props) {
  const [panel, select] = useState(versions.length ? '' : 'current')
  const screens = (area.screens || [])
    .map((id) => data.screens?.find((x: Row) => x.id === id))
    .filter(Boolean)
  const studies = (data.studies || []).filter((x: Row) =>
    area.studies?.includes(x.id),
  )
  const inquiries = notes.filter(
    (n, i) =>
      n.section === area.id && notes.findIndex((x) => x.id === n.id) === i,
  )
  const components = new Set(screens.flatMap((x: any) => x.components || []))
  const items = (data.components || []).filter((x: Row) => components.has(x.id))
  if (!screens.length && !studies.length && !inquiries.length && !area.gallery)
    return null
  const toggle = (k: string) => select(k === panel ? '' : k)
  const show = panel === 'current' && !screens.length ? 'studies' : panel
  return (
    <div className="flow-section">
      <div className="flex">
        {area.gallery && (
          <button className="primary" onClick={() => design(area.gallery!)}>
            Abrir biblioteca de design <ArrowUpRight />
          </button>
        )}
        {!!screens.length && (
          <button
            aria-expanded={show === 'current'}
            onClick={() => toggle('current')}
          >
            Produto atual · {screens.length}
          </button>
        )}
        {!!items.length && (
          <button
            aria-expanded={show === 'parts'}
            onClick={() => toggle('parts')}
          >
            Componentes · {items.length}
          </button>
        )}
        {!!studies.length && (
          <button
            aria-expanded={show === 'studies'}
            onClick={() => select(show === 'studies' ? '' : 'studies')}
          >
            Estudos · {studies.length}
          </button>
        )}
        {inquiries.map((n) => (
          <a key={n.id} href={prefix + '/?investigation=' + n.id}>
            Investigação · {n.title} ↗
          </a>
        ))}
      </div>
      {show === 'current' && (
        <div className="flow-cards">
          {screens.map((x: any) => {
            const evidence = (data.surfaces || []).filter(
              (s: any) => s.screen === x.id && s.images.length,
            )
            const snap = evidence.find((s: any) => s.evidence === 'App local')
            return (
              <article key={x.id}>
                {snap && (
                  <button onClick={() => design('surface', snap.id)}>
                    <img
                      src={prefix + '/evidence/' + snap.images[0]}
                      alt={'Captura de ' + x.route}
                    />
                  </button>
                )}
                <strong>{data.labels?.[x.id] || x.title}</strong>
                <small>
                  {x.route} · {snap ? 'Captura local' : 'Referência de código'}
                </small>
                <button onClick={() => design('screen', x.id)}>
                  Examinar tela <ArrowUpRight />
                </button>
                {sections
                  .filter(
                    (s) =>
                      s.id !== area.id &&
                      s.screens?.includes(x.id) &&
                      s.screens.length < screens.length,
                  )
                  .map((s) => (
                    <a key={s.id} href={prefix + '/?section=' + s.id}>
                      {s.title} ↗
                    </a>
                  ))}
              </article>
            )
          })}
        </div>
      )}
      {show === 'studies' && (
        <div className="flow-cards">
          {studies.map((x: any) => {
            const local = versions.filter((r) => r.study === x.id)
            return (
              <article key={x.id}>
                <a href={x.url} target="_blank" rel="noreferrer">
                  {x.images?.length > 0 && (
                    <img
                      src={prefix + '/study/' + x.images[0]}
                      loading="lazy"
                      alt=""
                    />
                  )}
                  {x.title} ↗
                </a>
                <small>{x.detail}</small>
                {local.map((r) => (
                  <button key={r.id} onClick={() => open(r.id)}>
                    Abrir {r.title}
                  </button>
                ))}
              </article>
            )
          })}
        </div>
      )}
      {show === 'parts' && (
        <div className="flex flow-parts">
          {items.map((x: Row) => (
            <button key={x.id} onClick={() => design('component', x.id)}>
              {x.title}
            </button>
          ))}
        </div>
      )}
      {inquiries.map((n) => (
        <div key={n.id} className="flow-brief">
          <strong>{n.question}</strong> {n.next}
        </div>
      ))}
    </div>
  )
}
