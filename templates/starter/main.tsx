import React from 'react'
import { createRoot } from 'react-dom/client'
import tokens from './tokens.json'
import brief from './brief.json'
import './style.css'

for (const [key, value] of Object.entries(tokens))
  document.documentElement.style.setProperty('--' + key, String(value))

function Study() {
  return (
    <main>
      <small data-node="product">{brief.name}　/　Estudo inicial</small>
      <h1 data-node="section">{brief.title}</h1>
      <p data-node="task">{brief.task}</p>
      <details data-node="vision">
        <summary>Visão do produto</summary>
        <p>{brief.vision}</p>
      </details>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Study />)
