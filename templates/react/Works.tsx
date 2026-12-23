import React from 'react'
export const works = [
  {
    id: '01',
    title: 'Intervalo',
    year: 1974,
    colors: ['#e95732', '#f6bf45', '#232c27'],
    text: 'Uma sequência de arcos atravessa uma pausa vertical.',
  },
  {
    id: '02',
    title: 'Ritmo de maré',
    year: 1981,
    colors: ['#213c8a', '#e5e6bc', '#d36c45'],
    text: 'O desenho da água aparece entre duas linhas de cor.',
  },
  {
    id: '03',
    title: 'Sol de inverno',
    year: 1968,
    colors: ['#e3af36', '#9c372e', '#f9edcf'],
    text: 'A luz se divide em duas metades de um mesmo círculo.',
  },
]
export function Print({ work: w }: { work: (typeof works)[number] }) {
  const [a, b, c] = w.colors
  return (
    <svg
      viewBox="0 0 300 330"
      role="img"
      aria-label={w.title}
      data-node={'print-' + w.id}
    >
      <rect width="300" height="330" fill={a} />
      {w.id === '01' ? (
        <>
          {Array.from({ length: 9 }, (_, i) => (
            <circle
              key={i}
              cx="145"
              cy="169"
              r={20 + i * 16}
              stroke={b}
              fill="none"
              strokeWidth={9}
            />
          ))}
          <path fill={c} d="M150 0h51v330h-51zM0 150h150v51H0z" />
        </>
      ) : w.id === '02' ? (
        <>
          {Array.from({ length: 14 }, (_, i) => (
            <path
              key={i}
              d="M-25 0 Q60 -75 150 0 T325 0"
              fill="none"
              strokeWidth="10"
              stroke={i === 6 ? c : b}
              transform={'translate(0 ' + (36 + i * 20) + ')'}
            />
          ))}
        </>
      ) : (
        <>
          <circle cx="150" cy="161" r="124" fill={b} />
          <path d="M26 161a124 124 0 0 0 248 0" fill={c} />
          {Array.from({ length: 7 }, (_, i) => (
            <rect
              key={i}
              x="14"
              y={162 + 16 * i}
              width="272"
              height="5"
              fill={a}
            />
          ))}
        </>
      )}
    </svg>
  )
}
