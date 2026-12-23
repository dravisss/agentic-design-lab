import { useState, type ReactNode } from "react";
const clean = (s: string) =>
  s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function Pages<T>({
  items,
  label,
  render,
  index,
  selected = 0,
  size = 7,
}: {
  items: T[];
  label: string;
  render: (t: T) => ReactNode;
  index: (t: T) => string;
  selected?: number;
  size?: number;
}) {
  const [q, search] = useState(""),
    [page, jump] = useState(Math.max(0, Math.floor(selected / size)));
  if (items.length <= size) return <>{items.map(render)}</>;
  const filtered = items.filter((t) =>
    clean(index(t)).includes(clean(q.trim())),
  );
  const last = Math.max(0, Math.ceil(filtered.length / size) - 1),
    n = Math.min(page, last);
  return (
    <div className="adl-pages">
      <input
        type="search"
        placeholder={label}
        aria-label={label}
        value={q}
        onChange={(e) => {
          search(e.target.value);
          jump(0);
        }}
      />
      <div>
        <button
          disabled={!n}
          aria-label="Página anterior"
          onClick={() => jump(n - 1)}
        >
          ‹
        </button>
        <small>
          {filtered.length
            ? n * size +
              1 +
              "–" +
              Math.min(filtered.length, (n + 1) * size) +
              " de " +
              filtered.length
            : "Sem resultados"}
        </small>
        <button
          disabled={n === last}
          aria-label="Próxima página"
          onClick={() => jump(n + 1)}
        >
          ›
        </button>
      </div>
      <div className="page-items" key={q + ":" + n}>
        {filtered.slice(n * size, (n + 1) * size).map(render)}
      </div>
    </div>
  );
}
