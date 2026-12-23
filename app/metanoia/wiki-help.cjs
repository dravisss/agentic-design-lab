const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const root = join(__dirname, "../..");
const helpPath = "/api/lab/wiki/skills";
const fold = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const common = new Set([
  "adl", "lab", "uma", "para", "como", "com", "que", "quero", "isto", "pelo", "pela",
  "preciso", "skill", "das", "dos", "nos", "nas", "por", "sem", "meu", "minha", "mesma",
  "mesmo", "qual", "ser", "esta", "esse", "essa", "quando", "tem", "fazer", "usar",
]);
function words(text) {
  const tokens = fold(text).match(/[a-z0-9]{3,}/g) || [];
  return tokens.filter(word => !common.has(word)).map(word =>
    word.replace(/oes$/, "ao").replace(/eis$/, "el").replace(/([aeiou])s$/, "$1"));
}

// Vocabulary of the work, including terms that don't appear in the short menu.
const hints = {
  "adl-colaborar": "sala equipe colaborar colaboração convite convidar compartilhar revogar permissão análise remota",
  "adl-offline": "offline viagem avião rede desconectado conexão sincronização sincronizar fila cópia reconectar reenvio",
  "adl-novo-projeto": "instalar instalação iniciar provisionar zero brief criar projeto novo",
  "adl-adotar": "existente legado adotar reversa migrar reconstruir",
  "adl-retomar": "continue continuar retomada contexto voltar recuperar reabrir pendente aberto prática anterior parou handoff",
  "adl-produto": "visão escopo proposta público problema recorte princípio limite estratégia propósito",
  "adl-necessidades": "job jtbd papel papéis ator usuário necessidade hipótese suposição dificuldade dor motivação",
  "adl-pesquisa": "pesquisar investigar investigação pergunta dúvida evidência uso observação referência testar entrevista benchmark",
  "adl-jornadas": "jornada percurso início chegada gatilho desfecho desvio caminho",
  "adl-stories": "story stories passo etapa ordenar responsável demonstrável mínimo aceite critério status atribuir andamento mapa",
  "adl-releases": "release versão entrega planejar lançar lançamento retrospecto",
  "adl-dominio": "ddd domínio entidade agregado contexto delimitado vocabulário glossário invariante regra",
  "adl-arquitetura": "arquitetura backend restrição técnica prova infraestrutura stack implementação viabilidade adr serviço dependência c4",
  "adl-dados": "dados demonstrativo fictício sintético exemplo amostra massa",
  "adl-divergir": "alternativa opção explorar divergir caminhos abordagem prática insumo variação variante",
  "adl-marca": "marca brandbook branding identidade voz tom logotipo",
  "adl-design": "design interface desenhar navegação layout acessibilidade tipografia",
  "adl-prototipo": "protótipo prototipar navegável interativo prévia html react",
  "adl-inventariar": "inventário mapear levantar rota captura localizar procedência código repositório",
  "adl-extrair": "extração extrair isolar dependência amostra recortar",
  "adl-relacionar": "ligar relacionar relação conectar associar vínculo vincular tela componente token",
  "adl-catalogar": "catalogar catálogo biblioteca padrão reuso reutilizar",
  "adl-reestilizar": "redesign reestilizar tema estilo visual reformular",
  "adl-auditar": "auditoria auditar inconsistência duplicidade aderência conformidade divergência",
  "adl-sincronizar": "catálogo inventário biblioteca reconciliar desatualizado divergente",
  "adl-revisao": "revisar revisão feedback comentário observação rodada avaliar comparar alternativa",
  "adl-memoria": "checkpoint memória wiki justificativa razão documentar guardar registrar decisão retorno próxima",
  "adl-entrega": "entregar transferir exportar pacote artefato zip passagem reproduzir",
};

function catalog() {
  return readFileSync(join(root, "docs/workflow.md"), "utf8").split("\n").flatMap((line) => {
    const match = /^- \*\*(.+?)\*\*\. \[(adl-[a-z-]+)\]\([^)]+\)\. (.+)$/.exec(line);
    if (!match) return [];
    const [, task, skill, outcome] = match;
    return { task, skill, outcome, path: helpPath + "/" + skill };
  });
}

module.exports = function wikiHelp(url, res) {
  if (url.pathname !== helpPath && !url.pathname.startsWith(helpPath + "/")) return false;
  const items = catalog();
  const requested = url.pathname.slice(helpPath.length + 1);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (requested) {
    if (requested !== "agentic-design-lab" && !items.some(({ skill }) => skill === requested)) {
      res.writeHead(404).end(JSON.stringify({ error: "Skill indisponível." }));
      return true;
    }
    res.end(JSON.stringify({
      skill: requested,
      protocol: readFileSync(join(root, "docs/protocolo-agentes.md"), "utf8"),
      markdown: readFileSync(join(root, "skills", requested, "SKILL.md"), "utf8"),
    }));
    return true;
  }
  const query = url.searchParams.get("q")?.slice(0, 300) || "";
  const terms = [...new Set(words(query))];
  const matches = items.map((item) => {
    const strong = new Set(words(item.skill + " " + (hints[item.skill] || "")));
    const listed = new Set(words(item.task + " " + item.outcome.replace(/\]\([^)]+\)/g, "]")));
    const exact = fold(query).trim() === item.skill;
    const score = terms.reduce((total, t) => total + (strong.has(t) ? 4 : 0) + (listed.has(t) ? 1 : 0), exact ? 100 : 0);
    return { item, score };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
  res.end(JSON.stringify({
    query,
    start: { skill: "agentic-design-lab", path: helpPath + "/agentic-design-lab" },
    recommended: matches.slice(0, 3).map(({ item }) => item),
    ...(matches.length ? {} : { catalog: items }),
    commands: [
      "Leia o método com adl_read_skill ou node adl.mjs wiki skill ORIGEM NOME.",
      "Para consultar ou alterar objetos, use adl_objects se disponível ou consulte node adl.mjs objetos --help.",
      "Se tiver o link de uma Story, abra adl_story_context ou node adl.mjs wiki context LINK. Confira as fontes e o checkpoint antes de continuar.",
    ],
  }));
  return true;
};
