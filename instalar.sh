#!/bin/bash
# Agentic Design Lab · instalador local do kit.
set -euo pipefail
umask 077
cd -P -- "$(dirname -- "$0")"
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/usr/sbin"
unset METANOIA_DIR
for bin in /usr/lib/postgresql/*/bin /opt/homebrew/opt/postgresql@*/bin /usr/local/opt/postgresql@*/bin /Applications/Postgres.app/Contents/Versions/latest/bin; do
  if [[ -x "$bin/pg_ctl" ]]; then PATH="$PATH:$bin"; fi
done
case "${1-}" in
  --remover) tools=(node) ;;
  *) tools=(node npm python3 initdb pg_ctl psql createdb pg_dump pg_restore lsof) ;;
esac
missing=()
for tool in "${tools[@]}"; do
  if ! command -v "$tool" >/dev/null; then missing+=("$tool"); fi
done
if [[ ${#missing[@]} -gt 0 ]]; then
  echo "Faltam ferramentas no PATH — ${missing[*]}." >&2
  echo "Veja docs/instalar.md. Instale Node.js 22.13+ com npm, Python 3 e PostgreSQL e tente de novo." >&2
  exit 1
fi
node - "$@" <<'JS'
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const args = process.argv.slice(2)
const remove = args[0] === '--remover'
const launch = args[0] === '--abrir'
const mac = process.platform === 'darwin'
const shortcut = mac ? 'Abrir ADL.command' : 'abrir-adl.sh'
const format = mac ? 'adl-mac-1' : 'adl-linux-1'
const record = '.adl-instalacao.json'
const script = '#!/bin/bash\ncd -P -- "$(dirname -- "$0")" || exit 1\nexec /bin/bash ./' + (mac ? 'Instalar.command' : 'instalar.sh') + ' --abrir "$@"\n'
const cli = (...args) => JSON.parse(execFileSync(process.execPath, ['adl.mjs', ...args], {
  encoding: 'utf8', stdio: ['ignore','pipe','inherit']
}))
function fail(msg) { throw Error(msg) }
function read(name) {
  const stat = fs.lstatSync(name, {throwIfNoEntry:false})
  if (!stat) return null
  if (!stat.isFile() || stat.uid !== process.getuid()) fail('Arquivo de outro tipo ou usuário. Confira ' + name)
  return fs.readFileSync(name, 'utf8')
}
function main() {
  if (!mac && process.platform !== 'linux') fail('Use um ambiente Linux ou macOS. No Windows, execute dentro de uma distribuição Linux no WSL 2.')
  if (process.getuid() === 0) fail('Execute com seu usuário, sem sudo.')
  if (args.length !== Number(remove || launch) + Number(args.includes('--sem-abrir')))
    fail('Para instalar no Terminal, use bash instalar.sh [--sem-abrir].')
  const [major, minor] = process.versions.node.split('.').map(Number)
  if (major < 22 || (major === 22 && minor < 13))
    fail('Atualize o Node.js para 22.13 ou posterior. Versão atual ' + process.versions.node)
  const prior = JSON.parse(read(record))
  if (prior && (prior.format !== format || !path.isAbsolute(prior.home)))
    fail('O registro da instalação é desconhecido. Preserve ' + record + ' para revisão.')
  const adlHome = process.env.ADL_HOME || prior?.home || path.join(os.homedir(), '.agentic-design-lab')
  if (!path.isAbsolute(adlHome) || (prior && prior.home !== adlHome))
    fail('Use um ADL_HOME absoluto e a mesma pasta de dados da instalação. Para outro registro, extraia o ZIP em outra pasta.')
  process.env.ADL_HOME = adlHome
  const current = read(shortcut)
  if (current !== null && (current !== script || !prior))
    fail('Atalho preexistente ou modificado. Guarde o arquivo ' + shortcut + ' com outro nome antes de continuar.')
  if (remove) {
    if (!prior) return console.log('Esta pasta não tem integração criada pelo instalador.')
    const manager = cli('manager','status')
    if (manager.ativo && manager.pid === prior.pid) {
      if (manager.login) fail('O início automático está ativo. Confira docs/instalar.md antes de retirar o kit.')
      const projects = cli('projeto','status').filter(p => p.estado !== 'parado')
      if (projects.length) fail('Salve, feche as abas e pare estes projetos antes de remover o atalho — ' + projects.map(p=>p.id).join(', ') + '. Veja docs/instalar.md.')
      cli('manager','encerrar')
    } else if (manager.ativo || manager.login) {
      console.log('O Manager ou o login foi configurado separadamente. Confira essa configuração antes de mover o kit.')
    }
    if (current === script) fs.unlinkSync(shortcut)
    fs.unlinkSync(record)
    console.log('Integração retirada. Os projetos e os dados estão preservados em ' + adlHome)
    console.log('Guarde o kit até terminar os backups e conferir os lançadores dos projetos.')
    return
  }
  const runtime = 'runtime/metanoiadocs-lab'
  const server = runtime + '/server'
  for (const file of ['adl.mjs','package-lock.json', server + '/package-lock.json',runtime + '/web-react/dist/lab-editor.html']) {
    if (!fs.existsSync(file)) fail('ZIP incompleto. Falta ' + file + '. Extraia o kit inteiro antes de instalar.')
  }
  if (!launch) {
    for (const cwd of ['.',server]) {
      if (fs.existsSync(cwd+'/node_modules')) {
        try {
          execFileSync('npm',['ls','--omit=dev','--all','--silent'],{cwd,stdio:'ignore'})
          continue
        } catch {}
      }
      console.log('Preparando as dependências de ' + (cwd === '.' ? 'interface' : 'servidor') + '…')
      try {
        execFileSync('npm',['ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund'],{cwd,stdio:'inherit'})
      } catch { fail('Confira a conexão, o acesso ao registro npm e a mensagem acima. Execute bash instalar.sh novamente.') }
    }
  }
  if (!cli('projeto','verificar').pronto) fail('Confira a instalação com node adl.mjs projeto verificar.')
  const before = cli('manager','status')
  const manager = cli('manager','iniciar')
  if (!manager.ativo || !/^http:\/\/127\.0\.0\.1:\d+\/$/.test(manager.origem))
    fail('Não foi possível confirmar o endereço do Manager.')
  const pid = !before.ativo || prior?.pid === manager.pid ? manager.pid : null
  fs.writeFileSync(record,JSON.stringify({format,home:adlHome,pid})+'\n',{flag:prior?'w':'wx',mode:0o600})
  if (current === null) fs.writeFileSync(shortcut, script, {flag:'wx',mode:0o700})
  console.log('\nO Design Lab está pronto. Acesse ' + manager.origem)
  console.log(mac ? 'Para voltar, abra ' + shortcut + ' nesta pasta.' : 'Para voltar, execute bash abrir-adl.sh nesta pasta.')
  console.log('Pasta para o agente — ' + path.join(process.cwd(),'agentes'))
  console.log('Dados locais — ' + adlHome)
  if (!manager.projetos.length) console.log('Nenhum projeto ainda. Veja o primeiro exemplo em docs/instalar.md.')
  if (!args.includes('--sem-abrir') && (mac || process.env.DISPLAY || process.env.WAYLAND_DISPLAY)) {
    try { execFileSync(mac ? '/usr/bin/open' : 'xdg-open',[manager.origem]) }
    catch { console.log('Abra o endereço acima no navegador.') }
  }
}
try { main() } catch (error) { console.error(error.message);process.exitCode=1 }
JS
