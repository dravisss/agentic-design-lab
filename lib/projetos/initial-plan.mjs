import { readFileSync } from "node:fs";

export const model = {
  visao:
    "## Problema\n\nQuem precisa fazer um reparo doméstico nem sempre tem a ferramenta certa.\n\n## Proposta\n\nUma biblioteca de ferramentas do bairro. Começamos pela confirmação de disponibilidade para buscar uma ferramenta hoje.\n\n## Hipótese\n\nO horário de retirada pesa na escolha da ferramenta.",
  papeis: [
    {
      id: "morador",
      titulo: "Pessoa que faz um reparo",
      descricao: "Procura uma ferramenta para um reparo pontual.",
    },
  ],
  jobs: [
    {
      id: "obter-ferramenta",
      titulo: "Conseguir a ferramenta a tempo",
      situacao: "Ao descobrir que falta uma ferramenta no meio de um reparo.",
      necessidade:
        "Saber se a ferramenta pode ser retirada antes de sair de casa.",
      papeis: ["morador"],
      hipotese: "A pessoa escolhe outra ferramenta se o horário não servir?",
    },
  ],
  jornadas: [
    {
      id: "confirmar-retirada",
      titulo: "Da busca à confirmação de retirada",
      papel: "morador",
      job: "obter-ferramenta",
      gatilho: "A pessoa percebe que precisa de uma furadeira hoje.",
      resultado:
        "Encontra a furadeira e confirma onde e quando pode retirá-la.",
      passos: [
        {
          id: "ver-disponibilidade",
          titulo: "Conferir o horário de retirada",
          resultado: "A pessoa sabe se dá tempo de buscar a furadeira.",
          stories: [
            {
              id: "exibir-horario",
              titulo: "Ver horário e local de retirada",
              descricao:
                "Como pessoa que precisa da furadeira, quero consultar a retirada antes de me deslocar.",
              aceite:
                "Dada uma furadeira disponível hoje, ao abrir a ficha, vejo a janela de retirada e o local no mesmo detalhe.",
              recorteMinimo: true,
            },
          ],
        },
      ],
    },
  ],
};

const fail = (at, message) => {
  throw Error(`${at}: ${message}`);
};
const slug = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

function shape(value, at, required, optional = []) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    fail(at, "informe um objeto");
  for (const key of Object.keys(value)) {
    if (!required.includes(key) && !optional.includes(key))
      fail(`${at}.${key}`, "campo desconhecido. Consulte o modelo");
  }
  for (const key of required) {
    if (!Object.hasOwn(value, key)) fail(`${at}.${key}`, "campo obrigatório");
  }
}

function string(value, at, max) {
  if (typeof value !== "string" || !value.trim() || value.length > max)
    fail(at, `informe um texto de até ${max} caracteres`);
  return value.trim();
}

function items(value, at, max, parse) {
  if (!Array.isArray(value) || !value.length || value.length > max)
    fail(at, `informe uma lista com 1 a ${max} entradas`);
  return value.map((item, i) => parse(item, `${at}[${i}]`));
}

export function readPlan(file) {
  const input = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
  if (Buffer.byteLength(input) > 500_000)
    fail("Plano", "o arquivo pode ter até 500 KB");
  let plan;
  try {
    plan = JSON.parse(input);
  } catch (error) {
    fail("JSON inválido", error.message);
  }
  return validatePlan(plan);
}

export function validatePlan(plan) {
  shape(plan, "plano", ["visao", "papeis", "jobs", "jornadas"]);
  const identifiers = {
    papeis: new Set(),
    jobs: new Set(),
    jornadas: new Set(),
    passos: new Set(),
    stories: new Set(),
  };
  function record(value, at, type, required, optional) {
    shape(value, at, ["id", "titulo", ...required], optional);
    const id = string(value.id, `${at}.id`, 60);
    if (!slug.test(id) || id !== value.id)
      fail(`${at}.id`, "comece com uma letra minúscula e use letras minúsculas, números e hífens");
    if (identifiers[type].has(id))
      fail(`${at}.id`, `ID repetido em ${type}: ${id}`);
    identifiers[type].add(id);
    return { id, titulo: string(value.titulo, `${at}.titulo`, 240) };
  }
  function ref(value, at, type) {
    if (!identifiers[type].has(value))
      fail(at, `informe o ID de um registro em ${type}`);
    return value;
  }
  const field = (value, at, key, max = 2000) =>
    string(value[key], `${at}.${key}`, max);
  const optional = (value, at, key) =>
    Object.hasOwn(value, key) ? { [key]: field(value, at, key) } : {};
  const visao = field(plan, "plano", "visao", 24000);
  const papeis = items(plan.papeis, "papeis", 40, (value, at) => ({
    ...record(value, at, "papeis", ["descricao"], ["hipotese"]),
    descricao: field(value, at, "descricao"),
    ...optional(value, at, "hipotese"),
  }));
  const jobs = items(plan.jobs, "jobs", 60, (value, at) => {
    const base = record(
      value,
      at,
      "jobs",
      ["situacao", "necessidade", "papeis"],
      ["hipotese"],
    );
    return {
      ...base,
      situacao: field(value, at, "situacao"),
      necessidade: field(value, at, "necessidade"),
      papeis: [
        ...new Set(
          items(value.papeis, `${at}.papeis`, 40, (id, index) =>
            ref(id, index, "papeis"),
          ),
        ),
      ],
      ...optional(value, at, "hipotese"),
    };
  });
  const jobsById = new Map(jobs.map((job) => [job.id, job]));
  const jornadas = items(plan.jornadas, "jornadas", 15, (value, at) => {
    const base = record(
      value,
      at,
      "jornadas",
      ["papel", "job", "gatilho", "resultado", "passos"],
      ["descricao", "desvios"],
    );
    const papel = ref(value.papel, `${at}.papel`, "papeis");
    const job = ref(value.job, `${at}.job`, "jobs");
    if (!jobsById.get(job).papeis.includes(papel))
      fail(`${at}.papel`, "o papel precisa estar ligado ao Job de origem");
    const passos = items(value.passos, `${at}.passos`, 25, (step, stepAt) => ({
      ...record(
        step,
        stepAt,
        "passos",
        ["resultado", "stories"],
        ["descricao"],
      ),
      resultado: field(step, stepAt, "resultado"),
      ...optional(step, stepAt, "descricao"),
      stories: items(
        step.stories,
        `${stepAt}.stories`,
        15,
        (story, storyAt) => {
          const entry = record(
            story,
            storyAt,
            "stories",
            ["aceite", "recorteMinimo"],
            ["descricao", "regra"],
          );
          if (typeof story.recorteMinimo !== "boolean")
            fail(`${storyAt}.recorteMinimo`, "use true ou false");
          return {
            ...entry,
            aceite: field(story, storyAt, "aceite"),
            recorteMinimo: story.recorteMinimo,
            ...optional(story, storyAt, "descricao"),
            ...optional(story, storyAt, "regra"),
          };
        },
      ),
    }));
    if (
      !passos.some((step) => step.stories.some((story) => story.recorteMinimo))
    )
      fail(at, "marque pelo menos uma Story no recorte mínimo");
    return {
      ...base,
      papel,
      job,
      gatilho: field(value, at, "gatilho"),
      resultado: field(value, at, "resultado"),
      passos,
      ...optional(value, at, "descricao"),
      ...optional(value, at, "desvios"),
    };
  });
  if (
    Object.values(identifiers).reduce((total, set) => total + set.size, 0) > 200
  )
    fail("Plano", "use até 200 fichas para o planejamento inicial");
  return { visao, papeis, jobs, jornadas };
}

export function planningPages(plan, page, relation) {
  const property = (id, name, value) => ({ id, name, type: "text", value });
  const record = (id, item, source, icon, kind, fields) =>
    page(id, item.titulo, {
      area: "records",
      parent: `db-${source}`,
      source,
      sourceKey: item.id,
      icon,
      kind,
      ...fields,
    });
  const hypothesis = (item) =>
    item.hipotese
      ? [property("hypothesis", "Hipótese a revisar", item.hipotese)]
      : [];
  const vision = () => relation("visao-origem", "Visão de origem", "visao");
  const pages = [
    page("necessidades", "Papéis e Jobs", {
      parent: "visao",
      icon: "Users",
      blocks: [
        {
          id: "necessidades-jobs",
          type: "collection",
          source: "jobs",
          view: "grid",
          title: "Jobs",
        },
      ],
    }),
    ...plan.papeis.map((role) =>
      record(`role-${role.id}`, role, "roles", "UserRound", "Papel", {
        summary: role.descricao,
        properties9: [vision(), ...hypothesis(role)],
      }),
    ),
    ...plan.jobs.map((job) =>
      record(`job-${job.id}`, job, "jobs", "Target", "Job", {
        summary: job.situacao,
        properties9: [
          property("need", "Necessidade", job.necessidade),
          ...job.papeis.map((role) =>
            relation(`papel-${role}`, "Papel", `role-${role}`),
          ),
          vision(),
          ...hypothesis(job),
        ],
      }),
    ),
  ];
  for (const journey of plan.jornadas) {
    const journeyId = `journey-${journey.id}`;
    const stepPages = [];
    const minimum = [];
    for (const step of journey.passos) {
      const stepId = `step-${step.id}`;
      stepPages.push(
        record(stepId, step, "steps", "Footprints", "Passo", {
          parent: journeyId,
          summary: step.descricao || "",
          outcome: step.resultado,
        }),
      );
      for (const story of step.stories) {
        const storyId = `story-${story.id}`;
        if (story.recorteMinimo)
          minimum.push(
            relation(
              `first-test-${story.id}`,
              "Story do primeiro ensaio",
              storyId,
            ),
          );
        stepPages.push(
          record(storyId, story, "stories", "FileText", "Story", {
            parent: stepId,
            summary: story.descricao || "",
            rule: story.regra || "",
            accept: story.aceite,
            properties9: [
              relation("visao-origem", "Visão de origem", "visao"),
              relation("jornada-origem", "Jornada de origem", journeyId),
            ],
          }),
        );
      }
    }
    pages.push(
      record(journeyId, journey, "journeys", "Route", "Jornada", {
        summary: journey.descricao || "",
        trigger: journey.gatilho,
        outcome: journey.resultado,
        markdown: journey.desvios
          ? `## Desvios e retornos\n\n${journey.desvios}`
          : "",
        properties9: [
          relation("job", "Job de origem", `job-${journey.job}`),
          relation("papel", "Papel", `role-${journey.papel}`),
          ...minimum,
        ],
      }),
      ...stepPages,
    );
  }
  return pages;
}
