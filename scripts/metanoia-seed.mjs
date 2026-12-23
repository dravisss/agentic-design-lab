// Only invoked for a newly registered empty workspace.
import { createHash } from "node:crypto";
import { planningPages, readPlan } from "../lib/initial-plan.mjs";

const [origin, name, file] = process.argv.slice(2);
if (origin === "--validar") {
  try {
    console.log(JSON.stringify(readPlan(name)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
} else {
  await seed(origin, name, file);
}

async function seed(origin, name, file) {
  const plan = file ? readPlan(file) : null;
  const fingerprint = plan
    ? createHash("sha256")
        .update(JSON.stringify([name, plan]))
        .digest("hex")
    : null;
  async function post(path, body, cookie = "") {
    const r = await fetch(origin + "/api/lab/" + path, {
      method: "POST",
      redirect: "error",
      headers: {
        Origin: origin,
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (!r.ok)
      throw Error(
        path + " HTTP " + r.status + " " + (await r.text()).slice(0, 180),
      );
    return r;
  }
  const page = (
    id,
    title,
    {
      area = "product",
      parent = null,
      summary = "",
      icon = "FileText",
      kind = "Documento",
      markdown = "",
      blocks = [],
      ...fields
    } = {},
  ) => ({
    id,
    title,
    area,
    parent,
    summary,
    icon,
    kind,
    markdown,
    blocks: [{ id: id + "-corpo", type: "body", title: "" }, ...blocks],
    ...fields,
  });
  const children = (id, title) => ({
    id: id + "-paginas",
    type: "children",
    title,
  });
  const relation = (id, label, target) => ({
    id,
    name: label,
    type: "relation",
    target,
    from: "",
    to: "",
  });
  const templates = [
    ["jobs", "Jobs"],
    ["roles", "Papéis"],
    ["journeys", "Jornadas", "Passos", "steps"],
    ["steps", "Passos", "Stories", "stories"],
    ["stories", "Stories", "Planejadas em", "releases"],
    ["releases", "Releases"],
    ["screens", "Interfaces", "Componentes", "components"],
    ["components", "Componentes"],
    ["tokens", "Tokens"],
    ["diagrams", "Diagramas"],
    ["rounds", "Rodadas"],
    ["studies", "Estudos", "Rodadas", "rounds"],
    ["brand", "Explorações de marca"],
    ["research", "Investigações", "Documentos", "documents"],
    ["documents", "Documentos"],
    ["history", "Histórico"],
  ];
  const initialPages = [
    page("produto", name, {
      kind: "Projeto",
      icon: "FolderOpen",
      summary: "",
      markdown:
        "Este projeto tem uma base própria. Comece pela visão do produto e desenvolva os próximos recortes conforme o trabalho avançar.",
      ...(plan ? { initialPlan: fingerprint } : {}),
      blocks: [children("produto", "Páginas do projeto")],
    }),
    page("visao", "Visão do produto", {
      parent: "produto",
      summary: "",
      icon: "BookOpen",
      markdown: plan?.visao || "",
      properties9: plan
        ? [relation("visao-necessidades", "Papéis e Jobs", "necessidades")]
        : [],
    }),
    page("journeys", "Experiência", {
      parent: "produto",
      summary: "Atores, jornadas, passos e stories",
      icon: "Route",
      releases: [],
      properties9: [
        relation("experiencia-jornadas", "Jornadas", "db-journeys"),
        relation("experiencia-passos", "Passos", "db-steps"),
        relation("experiencia-stories", "Stories", "db-stories"),
      ],
    }),
    page("marca", "Design", {
      area: "design",
      kind: "Área",
      icon: "PenTool",
      summary: "Interface, marca e arquitetura",
      properties9: [
        relation("design-interfaces", "Interfaces", "db-screens"),
        relation("design-diagramas", "Diagramas", "db-diagrams"),
        relation("design-rodadas", "Rodadas", "db-rounds"),
      ],
      blocks: [children("marca", "Páginas de design")],
    }),
    page("investigacoes", "Biblioteca", {
      area: "library",
      kind: "Área",
      icon: "LibraryBig",
      summary: "Fontes, estudos e investigações",
      properties9: [
        relation("biblio-estudos", "Estudos", "db-studies"),
        relation("biblio-fontes", "Investigações", "db-research"),
      ],
      blocks: [children("investigacoes", "Páginas de pesquisa")],
    }),
    ...templates.map(([id, title, label, linked]) =>
      page("db-" + id, title, {
        area: "records",
        kind: "Base",
        icon: "Database",
        source: "databases",
        sourceKey: id,
        group: name,
        ...(linked
          ? {
              properties9: [
                relation("base-" + id + "-" + linked, label, "db-" + linked),
              ],
            }
          : {}),
      }),
    ),
  ];
  const records = plan ? planningPages(plan, page, relation) : [];

  const session = await post("session", {});
  const cookie = session.headers.getSetCookie()[0].split(";")[0];
  const response = await fetch(origin + "/api/lab/pages", {
    headers: { Cookie: cookie, Origin: origin },
  });
  if (!response.ok) throw Error("Falha ao ler projeto");
  const state = await response.json();
  let saved = state;
  if (!state.pages.length) {
    saved = await (
      await post(
        "pages",
        { revision: state.revision, pages: [...initialPages, ...records] },
        cookie,
      )
    ).json();
  } else if (
    !plan ||
    !state.pages.some(
      (page) => page.id === "produto" && page.initialPlan === fingerprint,
    )
  ) {
    throw Error("Base ocupada. Criação cancelada.");
  }
  const byId = new Map(saved.pages.map((page) => [page.id, page]));
  for (const page of [...initialPages, ...records]) {
    const actual = byId.get(page.id);
    if (
      !actual?.docId ||
      actual.parent !== page.parent ||
      actual.source !== page.source ||
      (page.properties9 || []).some(
        (field) =>
          !actual.properties9?.some(
            (value) =>
              value.id === field.id &&
              value.type === field.type &&
              (field.type === "relation"
                ? value.target === field.target
                : value.value === field.value),
          ),
      )
    ) {
      throw Error(`Não foi possível confirmar a ficha ${page.id}.`);
    }
  }
  if (plan) {
    const routes = (journey) => {
      const params = new URLSearchParams({
        jornada: `journey-${journey.id}`,
        leitura: "1",
      });
      const first = journey.passos
        .flatMap((step) => step.stories)
        .find((story) => story.recorteMinimo);
      return {
        titulo: journey.titulo,
        storyMap: `${origin}/#stories?${params}`,
        camadas: `${origin}/#camadas?${params}`,
        primeiraStoryDoRecorte: `${origin}/#p/story-${first.id}`,
        recorteMinimo: `${origin}/#stories?${params}&recorte=minimo`,
      };
    };
    console.log(
      JSON.stringify({
        projeto: `${origin}/#p/produto`,
        visao: `${origin}/#p/visao`,
        papeisEJobs: `${origin}/#p/necessidades`,
        revisao: saved.revision,
        jornadas: plan.jornadas.map(routes),
        fichas: Object.fromEntries(
          ["roles", "jobs", "journeys", "steps", "stories"].map((source, i) => [
            ["papeis", "jobs", "jornadas", "passos", "stories"][i],
            records.filter((item) => item.source === source).length,
          ]),
        ),
      }),
    );
  }
}
