function kcId8(source, key) {
  if (["journeys", "steps", "stories"].includes(source)) return key;
  return "asset-" + (source === "brand" ? "rounds" : source) + "-" + key;
}
function collectionSeed8(pages = []) {
  const seen = new Set(pages.map((p) => p.id)),
    out = [];
  const types = {
    screens: "Interface",
    components: "Componente",
    studies: "Estudo",
    tokens: "Token",
    rounds: "Rodada",
    diagrams: "Diagrama",
  };
  for (const [source, kind] of Object.entries(types)) {
    for (const row of kcRows({ source }, true)) {
      const id = kcId8(source, row.id);
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({
        id,
        area: "records",
        kind,
        title: String(row.t),
        summary: String(row.d || ""),
        icon: row.mark || "FileText",
        blocks: [{ type: "body", id: "body", title: "" }],
        parent: null,
        markdown: "",
        source,
        sourceKey: row.id,
        group: row.group,
      });
    }
  }
  return out;
}
