import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { works, Print } from './Works'
import tokens from './tokens.json'
import layout from './layout.json'
import './styles.css'
for (const [key, value] of Object.entries(tokens))
  document.documentElement.style.setProperty('--' + key, String(value))
type View = { selected: string; favorites: string[]; filter: boolean }
function Collection() {
  const [view, set] = useState<View>({
    selected: '',
    favorites: [],
    filter: false,
  })
  const update = (patch: Partial<View>) => set((v) => ({ ...v, ...patch }))
  const selected = works.find((w) => w.id === view.selected),
    visible = works.filter((w) => !view.filter || view.favorites.includes(w.id))
  useEffect(() => {
    ;(window as any).adlState = view
  }, [view])
  useEffect(() => {
    const restore = (e: Event) => {
      const s = (e as CustomEvent).detail
      if (Array.isArray(s?.favorites)) set(s)
    }
    window.addEventListener('adl:restore', restore)
    return () => window.removeEventListener('adl:restore', restore)
  }, [])
  return (
    <>
      <header>
        <b>◐　Forma Aberta</b>
        <nav>
          {['Coleção', 'Salvas · ' + view.favorites.length].map((t, i) => (
            <button
              data-node={'tab-' + i}
              key={i}
              aria-pressed={view.filter === !!i}
              onClick={() => update({ filter: !!i, selected: '' })}
            >
              {t}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {selected ? (
          <section>
            <Print work={selected} />
            <div>
              <button data-node="back" onClick={() => update({ selected: '' })}>
                ← Voltar
              </button>
              <h1 data-node="title">{selected.title}</h1>
              <p>{selected.year}　/　Serigrafia</p>
              <p>{selected.text}</p>
              <button
                className="primary"
                data-node={'save-' + selected.id}
                onClick={() =>
                  update({
                    favorites: view.favorites.includes(selected.id)
                      ? view.favorites.filter((id) => id !== selected.id)
                      : [...view.favorites, selected.id],
                  })
                }
              >
                {view.favorites.includes(selected.id)
                  ? 'Remover da seleção'
                  : 'Salvar gravura'}
              </button>
            </div>
          </section>
        ) : (
          <>
            <small>ACERVO GRÁFICO　 /　 1968 – 1981</small>
            <h1 data-node="heading">
              {view.filter ? 'Sua seleção' : 'Estudos de cor'}
            </h1>
            <div className={layout.mode}>
              {visible.map((w) => (
                <button
                  className="work"
                  key={w.id}
                  data-node={'work-' + w.id}
                  onClick={() => update({ selected: w.id })}
                >
                  <Print work={w} />
                  <span>{w.title}</span>
                  <small>{w.year} ↗</small>
                </button>
              ))}
            </div>
            {!visible.length && (
              <p>Abra uma gravura da coleção e salve para vê-la aqui.</p>
            )}
          </>
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<Collection />)
