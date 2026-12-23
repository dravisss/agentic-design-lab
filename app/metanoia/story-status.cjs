const defaultStoryStatuses = [
  { id: "status-todo", label: "A fazer" },
  { id: "status-doing", label: "Em andamento" },
  { id: "status-review", label: "Em revisão" },
  { id: "status-done", label: "Concluída" },
];
const storyStatusPalette = ["#59655f", "#395d91", "#895823", "#27634e", "#894358"];
function buildStoryStatuses(tree) {
  const counts = new Map();
  const active = new Set();
  for (const p of tree.pages) {
    if (p.source !== "stories" || p.simulated || !p.stage) continue;
    counts.set(p.stage, (counts.get(p.stage) || 0) + 1);
    if (!p.archived) active.add(p.stage);
  }
  const configured = tree.pages.find(p => p.id === "db-stories")?.storyStatuses;
  const hasLegacy = [...active].some(id =>
    id !== "Sem revisão" && !defaultStoryStatuses.some(status => status.id === id));
  const options = [...(configured ?? (hasLegacy ? [] : defaultStoryStatuses))];
  // Existing label-valued Stories keep their assignments and links.
  for (const id of active) {
    if (!options.some(status => status.id === id)) options.push({ id, label: id });
  }
  const byId = new Map(options.map((status, index) => [status.id, {
    ...status, color: storyStatusPalette[index % storyStatusPalette.length],
  }]));
  byId.set("", { id: "", label: "Sem status", color: storyStatusPalette[0] });
  return { tree, options, byId, counts };
}

function statusLabelKey(label) {
  return label.trim().normalize("NFC").toLocaleLowerCase("pt-BR");
}

function checkStatusLabel(label) {
  if (!label.trim() || label.trim().length > 48 || /[\r\n\t]/.test(label))
    return "Use um nome de 1 a 48 caracteres em uma linha.";
  if (["sem status", "todos os status"].includes(statusLabelKey(label)))
    return "Esse nome é reservado pelo filtro. Escolha outro.";
}

if (typeof module !== "undefined") module.exports = { buildStoryStatuses, statusLabelKey, checkStatusLabel };
