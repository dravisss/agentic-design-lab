import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureManager, originFor, readManager } from "../manager/manager-registry.mjs";
import { model, readPlan } from "./initial-plan.mjs";

const help = `Iniciar um projeto no Design Lab
  adl projeto verificar                      confere os requisitos da instalação
  adl projeto status                         lista projetos registrados e suas origens
  adl projeto modelo                         mostra um plano JSON de exemplo
  adl projeto validar PLANO.json             confere o plano sem gravar no Lab
  adl projeto novo ID "Nome do projeto" PASTA [PLANO.json]
  adl projeto iniciar ID                     abre ou retoma uma instância registrada
  adl projeto parar ID                       encerra a instância e seu banco local
  adl projeto backup ID ARQUIVO              salva a base em um arquivo novo
  adl projeto atualizar ID ARQUIVO           faz backup e usa a versão deste kit
  adl projeto restaurar ARQUIVO NOVO-ID "Nome" PASTA
                                             recupera em uma base separada

Para partir de um brief, use modelo, escreva o seu plano e valide. Em novo,
informe a pasta existente do projeto e o plano para criar a visão e as fichas
ligadas na nova base. A saída inclui links de revisão do planejamento.

Com o Manager configurado, use projeto para abrir a página inicial, origem para a CLI
e origemRevisao para o segundo perfil. Se o Manager estiver parado, use adl manager iniciar.

Use node /caminho/do/kit/adl.mjs projeto ajuda quando adl não estiver no PATH.
Consulte docs/comecar-adl.md no kit para os campos e as skills do percurso.
Para atualização e recuperação, consulte docs/recuperacao.md.
`;

// Only rewrite known receipt URLs. Project content (including titles and paths)
// must round-trip verbatim even if it looks like a local address.
function stableReceipt(receipt, config) {
  const origin = originFor(config, receipt.id);
  if (!origin) throw Error("O Manager não encontrou o projeto no registro.");
  const old = new URL(receipt.projeto).origin;
  const link = value => value?.startsWith(old + "/") ? origin + value.slice(old.length) : value;
  const result = {
    ...receipt,
    ...(receipt.origem && !receipt.origem.startsWith("http") ? { projetoDeOrigem: receipt.origem } : {}),
    projeto: link(receipt.projeto),
    origem: origin,
    origemRevisao: originFor(config, receipt.id, true),
  };
  for (const key of ["visao", "papeisEJobs"])
    if (receipt[key]) result[key] = link(receipt[key]);
  if (receipt.jornadas) result.jornadas = receipt.jornadas.map(item => ({
    ...item,
    storyMap: link(item.storyMap),
    camadas: link(item.camadas),
    primeiraStoryDoRecorte: link(item.primeiraStoryDoRecorte),
    recorteMinimo: link(item.recorteMinimo),
  }));
  return result;
}

export async function projectCommand([command, ...args]) {
  if (!command || ["ajuda", "help", "--help"].includes(command)) {
    console.log(help);
  } else if (command === "modelo" && args.length === 0) {
    console.log(JSON.stringify(model, null, 2));
  } else if (command === "validar" && args.length === 1) {
    readPlan(args[0]);
    console.log(JSON.stringify({ valido: true }));
  } else if (
    (command === "novo" && [3, 4].includes(args.length)) ||
    (["backup", "atualizar"].includes(command) && args.length === 2) ||
    (command === "restaurar" && args.length === 4) ||
    (["verificar", "status"].includes(command) && args.length === 0) ||
    (["iniciar", "parar"].includes(command) && args.length === 1)
  ) {
    const provisioner = fileURLToPath(
      new URL("../../scripts/metanoia.py", import.meta.url),
    );
    if (!existsSync(provisioner))
      throw Error(
        "Este comando requer o checkout completo do kit e o runtime local do Design Lab.",
      );
    const [id, name, folder, plan] = args;
    const managed = !["verificar", "backup"].includes(command) && readManager();
    if (managed && ["iniciar", "parar", "atualizar"].includes(command)) {
      if (!/^[a-z][a-z0-9-]{0,38}$/.test(id)) throw Error("Identificador inválido.");
      const { managerRequest, startManager } = await import("../manager/manager.mjs");
      if (command === "iniciar") {
        await managerRequest("/__adl/start/" + id, "POST", await startManager());
      } else {
        if (command === "atualizar") {
          const target = name.replace(/^~\//, homedir() + "/");
          if (!target || lstatSync(target, { throwIfNoEntry: false }) ||
              !statSync(dirname(target), { throwIfNoEntry: false })?.isDirectory())
            throw Error("Escolha um arquivo novo em um diretório existente para o backup.");
        }
        const result = await managerRequest("/__adl/stop/" + id, "POST", managed);
        if (command === "parar") {
          console.log(JSON.stringify(result));
          return;
        }
        // update still performs its own backup before applying a new runtime.
      }
    }
    const operations = {
      verificar: ["verificar"],
      status: ["status", "--json"],
      iniciar: [managed ? "status" : "start", "--json", id],
      parar: ["stop", "--json", id],
      backup: ["backup", ...args],
      atualizar: ["update", ...args],
      restaurar: ["restore", ...args],
      novo: ["new", id, name, folder, ...(plan ? ["--plano", plan] : [])],
    };
    const result = spawnSync(
      "python3",
      [provisioner, ...operations[command]],
      {
        stdio: managed ? ["inherit", "pipe", "inherit"] : "inherit",
        encoding: "utf8",
        maxBuffer: 8 * 1024 * 1024,
      },
    );
    if (result.error?.code === "ENOENT")
      throw Error("Python 3 não foi encontrado no PATH. Consulte o guia de instalação do release.");
    if (result.error) throw result.error;
    process.exitCode = result.status ?? 1;
    if (managed && result.stdout) {
      if (result.status !== 0 && command !== "status") {
        process.stdout.write(result.stdout);
        return;
      }
      const config = ensureManager();
      // The provisioner emits the launcher path and a human-readable line
      // for empty projects, and a JSON receipt for all other operations.
      if (command === "novo" && !plan) {
        console.log(JSON.stringify(stableReceipt({
          id, nome: name, pasta: folder, estado: "pronto",
          lancador: result.stdout.split("\n")[0],
          projeto: originFor(config, id) + "/#p/produto",
        }, config)));
        return;
      }
      const report = JSON.parse(result.stdout);
      const value = command === "iniciar" ? report[0] : report;
      console.log(JSON.stringify(Array.isArray(value)
        ? value.map(item => stableReceipt(item, config))
        : stableReceipt(value, config)));
    }
  } else {
    throw Error("Comando ou argumentos inválidos. Use adl projeto ajuda.");
  }
}
