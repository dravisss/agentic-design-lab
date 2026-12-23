#!/usr/bin/env python3
"""Manage local Metanoia workspaces. Only runtime data is per project."""
import fcntl, hashlib, json, os, re, shlex, shutil, signal, socket, subprocess, sys, time
import tempfile, zipfile
from pathlib import Path
from urllib.request import urlopen

# A CLI também pode ser iniciada pelo agente fora do shell do instalador.
if sys.platform.startswith('linux') and not shutil.which('pg_ctl'):
    bins = [p.parent for p in Path('/usr/lib/postgresql').glob('*/bin/pg_ctl') if p.parent.parent.name.isdigit()]
    if bins:
        pg_bin = max(bins, key=lambda p: int(p.parent.name))
        os.environ['PATH'] = str(pg_bin) + os.pathsep + os.environ.get('PATH', '')

ROOT = Path(__file__).resolve().parents[1]
SHELL = ROOT / 'app/metanoia'
EDITION = json.loads((SHELL / 'edition.json').read_text())
BUNDLE = ROOT / 'runtime/metanoiadocs-lab'
FORK = Path(os.environ.get('METANOIA_DIR') or BUNDLE).expanduser().resolve()
SERVER = FORK / 'server'
WEB = FORK / 'web-react'
PREBUILT_EDITOR = WEB / 'dist/lab-editor.html'
HOME = Path(os.environ.get('ADL_HOME', Path.home() / '.agentic-design-lab')).resolve()
REGISTRY = HOME / 'metanoia.json'
NODE = shutil.which('node')
SEED = ROOT / 'runtime/metanoia-seed.mjs'
action,*args=sys.argv[1:] or ['status']
as_json = action in ('status', 'start', 'stop') and args[:1] == ['--json']
if as_json:
    args = args[1:]

def requirements():
    missing = [f'ferramenta no PATH: {name}' for name in
               ('node', 'initdb', 'pg_ctl', 'psql', 'createdb', 'pg_dump', 'pg_restore', 'lsof')
               if not shutil.which(name)]
    for path in (SHELL/'server.cjs', SHELL/'common.css', ROOT/'dist/web/italic.woff2',
                 ROOT/'node_modules/react-dom/package.json', ROOT/'node_modules/lucide-react/package.json',
                 SERVER/'src/index.js', SERVER/'node_modules/pg/package.json',
                 SERVER/'node_modules/@modelcontextprotocol/sdk/package.json', SERVER/'node_modules/ws/package.json'):
        if not path.is_file():
            missing.append(str(path))
    if not PREBUILT_EDITOR.is_file():
        for path in (WEB/'lab-editor.html', WEB/'node_modules/vite/package.json'):
            if not path.is_file():
                missing.append(str(path))
        if not shutil.which('npm'):
            missing.append('ferramenta no PATH: npm (para compilar o editor)')
    return dict(pronto=not missing, kit=str(ROOT), runtime=str(FORK), faltando=missing)

if action == 'verificar':
    report = requirements()
    print(json.dumps(report, ensure_ascii=False))
    sys.exit(0 if report['pronto'] else 1)
plan=None
if NODE and action=='new' and len(args)==5 and args[3]=='--plano':
    validation=subprocess.run([NODE,SEED,'--validar',args[4]],stdout=subprocess.PIPE,text=True)
    if validation.returncode: sys.exit(validation.returncode)
    plan=json.loads(validation.stdout)
    args=args[:3]
if action in ('new', 'start', 'sync', 'restore', 'update'):
    missing = requirements()['faltando']
    if missing:
        sys.exit('Instalação do ADL incompleta. Use adl projeto verificar.\nFalta: ' + '\nFalta: '.join(missing))
os.umask(0o077)
HOME.mkdir(exist_ok=True, parents=True)
lock = (HOME / 'metanoia.lock').open('a')
fcntl.flock(lock, fcntl.LOCK_EX)
# Registries are independent, but the loopback port pool belongs to the host.
# Keep allocation and startup together even when two harnesses use different homes.
if action in ('new', 'start', 'sync', 'restore', 'update', 'stop'):
    try:
        allocation_lock = os.open('/tmp/adl-ports-'+str(os.getuid())+'.lock',
                                  os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
        if os.fstat(allocation_lock).st_uid != os.getuid():
            sys.exit('O bloqueio de portas pertence a outro usuário.')
    except PermissionError:
        # Sandboxed clients may only share read access to this installation.
        allocation_lock = os.open(__file__, os.O_RDONLY)
    fcntl.flock(allocation_lock, fcntl.LOCK_EX)
projects = json.loads(REGISTRY.read_text()) if REGISTRY.exists() else []

def write(path, data):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False)+'\n')
    tmp.replace(path)

def editor(build):
    if PREBUILT_EDITOR.is_file():
        return PREBUILT_EDITOR.parent
    # Build once per source revision. A failed build leaves the previous editor usable.
    h = hashlib.sha256()
    for folder in ('src','vendor'):
        for f in sorted((WEB/folder).rglob('*')):
            if f.is_file():
                h.update(str(f.relative_to(WEB)).encode())
                h.update(hashlib.sha256(f.read_bytes()).digest())
    for name in ('lab-editor.html','vite.config.ts','package.json','package-lock.json'):
        h.update((WEB/name).read_bytes())
    target = WEB/'dist'/('adl-'+h.hexdigest()[:16])
    if build and not (target/'lab-editor.html').is_file():
        tmp = target.with_name(target.name+'-build-'+str(os.getpid()))
        subprocess.run(['npm','run','lab:build','--','--outDir',str(tmp),'--logLevel','warn'],cwd=WEB,check=True,stdout=sys.stderr)
        if not (tmp/'lab-editor.html').is_file(): sys.exit('Compilação incompleta')
        tmp.rename(target)
    return target

def version():
    h = hashlib.sha256()
    for root in (SHELL, SERVER / 'src', EDITOR):
        if not root.is_dir(): sys.exit(f'Falta {root}')
        for f in sorted(root.rglob('*')):
            if f.is_file() and not f.name.startswith('.'):
                h.update(str(f.relative_to(root)).encode()+b'\0')
                h.update(hashlib.sha256(f.read_bytes()).digest())
    for f in (SERVER/'package-lock.json', ROOT/'dist/web/dm-sans.woff2',
              ROOT/'dist/web/newsreader.woff2', ROOT/'dist/web/italic.woff2'):
        h.update(f.read_bytes())
    return h.hexdigest()[:16]

def get(port, path):
    with urlopen(f'http://127.0.0.1:{port}{path}', timeout=2) as r:
        return r.read()

def listening(port):
    with socket.socket() as s:
        return s.connect_ex(('127.0.0.1',port)) == 0

def listener(port):
    return subprocess.run(['lsof','-nP','-tiTCP:'+str(port),'-sTCP:LISTEN'],capture_output=True,text=True).stdout.strip()

def ports(c):
    return (c['port'],c['port']+1,c['api'])

def data(c):
    return HOME / c['storage']

def db(c):
    ident = c['id']
    if not re.fullmatch('[a-z][a-z0-9-]{0,38}',ident): sys.exit('ID inválido')
    return 'adl_pilot9_audit' if ident == EDITION['legacyId'] else 'adl_'+ident.replace('-','_')

def socket_dir(c):
    run = data(c)/'run'
    # macOS allows 103 bytes for the complete Unix socket path.
    if len(os.fsencode(run/('.s.PGSQL.'+str(c['pg'])))) <= 103:
        return run
    key = hashlib.sha256(os.fsencode(data(c).resolve())).hexdigest()[:32]
    short = Path('/tmp')/f'adl-pg-{os.getuid()}-{key}'
    short.mkdir(mode=0o700, exist_ok=True)
    st = short.lstat()
    if short.is_symlink() or st.st_uid != os.getuid() or st.st_mode & 0o077:
        sys.exit('Diretório de socket não é privado: '+str(short))
    return short

def database(c):
    d = data(c)
    run, pg = socket_dir(c), d/'pg'
    run.mkdir(parents=True,exist_ok=True)
    port = str(c['pg'])
    if not (pg/'PG_VERSION').exists():
        if not c.get('new'): sys.exit('Banco existente ausente. Recuso iniciar vazio.')
        subprocess.run(['initdb','-D',pg,'--no-locale','-E','UTF8','--auth-local=peer','--auth-host=reject'],check=True,stdout=subprocess.DEVNULL)
    if subprocess.call(['pg_ctl','-D',pg,'status'],stdout=subprocess.DEVNULL):
        subprocess.run(['pg_ctl','-D',pg,'-l',d/'postgres.log','-o',f"-k '{run}' -h '' -p {port}",'start'],check=True,stdout=sys.stderr)
    args=['-h',run,'-p',port]
    name=db(c)
    if name not in subprocess.check_output(['psql','-X',*args,'-At','-d','postgres','-c','SELECT datname FROM pg_database'],text=True).splitlines():
        if not c.get('new'): sys.exit('Base ausente: '+name)
        subprocess.run(['createdb',*args,name],check=True)
    return f'postgresql://localhost/{name}?host={run}&port={port}'

def stop(c):
    d = data(c)
    for role,port in [('shell',c['port']),('api',c['api'])]:
        if not listening(port): continue
        pid = listener(port)
        if not pid: continue
        record = d/('shared-'+role+'.pid')
        if not record.exists() or record.read_text().strip()!=pid:
            sys.exit(f'Porta {port} ocupada por outro serviço. Nenhum encerramento forçado.')
        os.kill(int(pid),signal.SIGTERM)
        for _ in range(100):
            if not listening(port): break
            time.sleep(.1)
        else: sys.exit(f'Serviço {port} não encerrou')
        record.unlink(missing_ok=True)

def stop_database(c):
    pg=data(c)/'pg'
    if (pg/'postmaster.pid').exists():
        subprocess.run(['pg_ctl','-D',pg,'-m','fast','stop'],check=True,stdout=sys.stderr)

def current(c):
    try:
        # A different registry can reuse a stopped project's port, slug and kit.
        for role, port in [('shell', c['port']), ('api', c['api'])]:
            if (data(c)/('shared-'+role+'.pid')).read_text().strip() != listener(port):
                return False
        if json.loads(get(c['port'],'/version')) != dict(project=c['id'],version=release): return False
        if json.loads(get(c['port']+1,'/version')) != dict(project=c['id'],version=release): return False
        if get(c['port'],'/lab-editor.html') != (EDITOR/'lab-editor.html').read_bytes(): return False
        if json.loads(get(c['api'],'/api/lab/version')) != dict(project=c['id'],version=release): return False
        return True
    except (OSError, ValueError): return False

def start(c):
    if current(c) and not c.get('new'): return
    d = data(c)
    url = database(c)
    if not current(c):
        stop(c)
        if any(listening(p) for p in ports(c)): sys.exit('Portas ocupadas')
        env = dict(USER=subprocess.check_output(['id','-un'],text=True).strip(),PATH=os.environ['PATH'],HOME=str(d),TZ='America/Sao_Paulo',
                   ADL_WORKSPACE=c['id'],ADL_VERSION=release,ADL_SHELL_PORT=str(c['port']))
        api = dict(PORT=str(c['api']),BASE_URL='http://127.0.0.1:'+str(c['api']),
                   DATABASE_URL=url,LAB_PILOT='1',LAB_PAGES='1',LAB_GRAPH='1',LAB_OBJECTS='1',
                   LAB_REVIEW_KEY_FILE=str(d/'review.key'))
        # A per-start secret lets the Manager reject a stale or reused port
        # before forwarding any browser session, including after a crash.
        challenge = os.urandom(32).hex()
        api['ADL_GENERATION'] = challenge
        write(d/'shell-generation.json',dict(key=challenge))
        shell = dict(ADL_GENERATION=challenge, ADL_DEFAULT_HOME='1' if HOME == (Path.home()/'.agentic-design-lab').resolve() else '0', ADL_CONFIG=json.dumps(c),ADL_EDITOR_DIR=str(EDITOR),ADL_REGISTRY=str(REGISTRY))
        for role,folder,script,extra in [('api',SERVER,'src/index.js',api),('shell',SHELL,'server.cjs',shell)]:
            log=d/('shared-'+role+'.log')
            with log.open('ab') as out:
                proc=subprocess.Popen([NODE,script],cwd=folder,env={**env,**extra},
                    stdin=subprocess.DEVNULL,stdout=out,stderr=out,start_new_session=True)
            (d/('shared-'+role+'.pid')).write_text(str(proc.pid))
            deadline=time.monotonic()+120
            while time.monotonic()<deadline:
                if proc.poll() is not None: sys.exit('Consulte '+str(log))
                if role=='shell' and current(c): break
                if role=='api' and listening(c['api']): break
                time.sleep(.25)
            else: sys.exit('Timeout. Consulte '+str(log))
    if c.get('new'):
        draft=d/'initial-plan.json'
        command=[NODE,SEED,'http://127.0.0.1:'+str(c['port']),c['name']]
        if draft.is_file(): command.append(draft)
        seeded=subprocess.check_output(command,text=True)
        del c['new']
        write(REGISTRY,projects)
        draft.unlink(missing_ok=True)
        if seeded:
            return json.loads(seeded)

def allocate(ident, name, folder):
    folder=Path(folder).expanduser().resolve()
    if not name.strip() or len(name)>90 or not folder.is_dir(): sys.exit('Informe nome e diretório existente')
    if any(c['id']==ident or c['name']==name or c.get('folder')==str(folder) for c in projects) or (folder/'metanoia-local').exists():
        sys.exit('Projeto ou lançador já existe')
    c=dict(id=ident,name=name,label=name,folder=str(folder),storage='project-'+ident,new=True)
    db(c)
    if ident in (EDITION['legacyId'], EDITION['methodId']) or data(c).exists(): sys.exit('Identificador reservado ou ocupado')
    taken={p for item in projects for p in ports(item)}
    manager=HOME/'manager.json'
    if manager.is_file(): taken.add(json.loads(manager.read_text())['port'])
    def free(p): return p not in taken and not listening(p)
    c['port']=next(p for p in range(5100,6000,2) if free(p) and free(p+1))
    c['api']=next(p for p in range(53400,54500) if free(p))
    c['pg']=56770 # Unix sockets are private to each workspace
    return c

def launcher(c):
    return Path(c['folder'])/'metanoia-local/Abrir Design Lab.command'

def launcher_contents(c, root, node):
    ident=c['id']
    prefix=('#!/bin/bash\nset -eu\nexport PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"\n'
            'export ADL_HOME='+shlex.quote(str(HOME))+'\npython3 ')
    suffix=' start '+ident+'\nopen http://127.0.0.1:'+str(c['port'])+'/#p/produto\n'
    command=prefix+shlex.quote(str(root/'scripts/metanoia.py'))+suffix
    # Reuse the project's own registry. Open a stable host after adoption,
    # preserving the direct launcher on installations without a Manager.
    managed=(prefix.removesuffix('python3 ')+
             'if [ -f "$ADL_HOME/manager.json" ]; then\n'+
             '  receipt="$('+shlex.quote(node)+' '+shlex.quote(str(root/'adl.mjs'))+
             ' manager abrir '+ident+')"\n'+
             '''  open "$(printf '%s' "$receipt" | python3 -c 'import sys,json;print(json.load(sys.stdin)["url"])')"
'''+
             'else\n  '+command[len(prefix)-8:]+'fi\n')
    return command, managed

def generated_launcher(c, existing):
    # Compare the entire launcher to the generated forms. Only its previous
    # installation directory and Node executable may differ across upgrades.
    lines = existing.splitlines()
    try:
        direct = next(line.lstrip() for line in lines if line.lstrip().startswith('python3 '))
        _, script, _, _ = shlex.split(direct)
        source = Path(script)
        if not source.is_absolute() or source.parts[-2:] != ('scripts', 'metanoia.py'):
            return False
        receipt = next((line for line in lines if line.startswith('  receipt="$(')), '')
        node = shlex.split(receipt.removeprefix('  receipt="$(').removesuffix(')"'))[0] if receipt else NODE
        return existing in launcher_contents(c, source.parents[1], node)
    except (ValueError, IndexError, StopIteration):
        return False

def write_launcher(c):
    launch = launcher(c)
    _, managed = launcher_contents(c, ROOT, NODE)
    if launch.is_symlink() or launch.parent.is_symlink():
        return False
    if launch.exists():
        existing = launch.read_text()
        if existing == managed:
            return True
        if not generated_launcher(c, existing):
            return False
    with tempfile.NamedTemporaryFile(mode='w',dir=launch.parent,delete=False) as target:
        target.write(managed)
    tmp=Path(target.name)
    try:
        tmp.chmod(0o700)
        tmp.replace(launch)
    finally:
        tmp.unlink(missing_ok=True)
    return True

def register(c):
    launch=launcher(c)
    launch.parent.mkdir()
    try:
        write_launcher(c)
        write(REGISTRY,projects+[c])
    except BaseException:
        launch.unlink(missing_ok=True)
        launch.parent.rmdir()
        raise
    projects.append(c)
    return launch

def add(ident, name, folder, plan):
    c=allocate(ident,name,folder)
    if plan is not None:
        data(c).mkdir()
        write(data(c)/'initial-plan.json',plan)
    return register(c)

def pg_args(c):
    return ['-h',socket_dir(c),'-p',str(c['pg']),'-d',db(c)]

def inspect_database(c):
    query = """SELECT json_build_object(
      'revisao',revision, 'paginas',jsonb_array_length(pages),
      'documentos',(SELECT count(*) FROM docs),
      'anexos',(SELECT count(*) FROM blobs),
      'versoes',(SELECT count(*) FROM doc_versions))
      FROM lab_tree WHERE jsonb_array_length(pages)>0"""
    row=subprocess.check_output(['psql','-X',*pg_args(c),'-At','-c',query],text=True)
    if not row.strip():
        sys.exit('Base sem páginas do ADL.')
    return json.loads(row)

def digest_file(path):
    digest=hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024*1024), b''):
            digest.update(chunk)
    return digest.hexdigest()

def backup(c, filename):
    target=Path(filename).expanduser().absolute()
    if target.exists() or target.is_symlink() or not target.parent.is_dir():
        sys.exit('Escolha um arquivo novo em um diretório existente.')
    if c.get('new'):
        sys.exit('Conclua a criação do projeto antes do backup.')
    was_running=(data(c)/'pg'/'postmaster.pid').exists()
    try:
        database(c)
        return dump_database(c,target)
    finally:
        if not was_running:
            stop_database(c)

def dump_database(c,target):
    inspect_database(c)
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        dump=Path(tmp)/'database.dump'
        archive=Path(tmp)/'backup.zip'
        excluded=['lab_delegations','sessions','magic_tokens','api_tokens','fcm_tokens','user_calendar_tokens']
        subprocess.run(['pg_dump',*pg_args(c),'-Fc','--no-owner','--no-privileges',
                        *['--exclude-table-data=public.'+table for table in excluded],
                        '-f',dump],check=True)
        meta=dict(formato='adl-backup-v1',origem=c['id'],nome=c['name'],sha256=digest_file(dump))
        with zipfile.ZipFile(archive,'x') as bundle:
            bundle.writestr('manifest.json',json.dumps(meta,ensure_ascii=False))
            bundle.write(dump,'database.dump')
        # Publish only a complete archive, refusing even a concurrent file creation.
        os.link(archive,target)
    return dict(arquivo=str(target),**meta)

def restore(filename, ident, name, folder):
    c=allocate(ident,name,folder)
    with tempfile.TemporaryDirectory(dir=HOME) as tmp:
        dump=Path(tmp)/'database.dump'
        with zipfile.ZipFile(Path(filename).expanduser()) as bundle:
            if sorted(bundle.namelist())!=['database.dump','manifest.json']:
                sys.exit('Conteúdo inesperado no backup.')
            meta=json.loads(bundle.read('manifest.json'))
            if not isinstance(meta,dict) or meta.get('formato')!='adl-backup-v1' or not meta.get('origem'):
                sys.exit('Formato de backup inválido.')
            with bundle.open('database.dump') as src, dump.open('xb') as dst:
                shutil.copyfileobj(src,dst)
        if digest_file(dump)!=meta.get('sha256'):
            sys.exit('A base do backup diverge do manifesto.')
        # Allocate a fresh private cluster. Never seed or restore over a registered database.
        data(c).mkdir()
        try:
            database(c)
            subprocess.run(['pg_restore',*pg_args(c),'--single-transaction','--no-owner',
                            '--no-privileges',dump],check=True)
            inspect_database(c)
            del c['new']
            start(c)
            report=inspect_database(c)
            register(c)
        except BaseException:
            try:
                stop(c)
            finally:
                stop_database(c)
            shutil.rmtree(data(c))
            raise
    return dict(id=ident,origem=meta['origem'],projeto=f"http://127.0.0.1:{c['port']}/#p/produto",
                versao=release,**report)

def recover_command():
    if action=='restore':
        if len(args)!=4: sys.exit('Use restore ARQUIVO ID NOME PASTA')
        return restore(*args)
    if len(args)!=2: sys.exit('Informe o ID e um arquivo novo de backup.')
    c=next((item for item in projects if item['id']==args[0]),None)
    if not c: sys.exit('Projeto desconhecido')
    receipt=backup(c,args[1])
    if action=='backup':
        return receipt
    start(c)
    if not current(c): sys.exit('A versão atualizada não foi confirmada.')
    updated_launcher=bool(c.get('folder') and launcher(c).is_file() and write_launcher(c))
    return dict(id=c['id'],projeto=f"http://127.0.0.1:{c['port']}/#p/produto",
                versao=release,backup=receipt,lancadorAtualizado=updated_launcher,**inspect_database(c))

only = action == 'sync' and args[:1] == ['--only']
if only:
    args = args[1:]
    if len(args) != 1: sys.exit('Use sync --only ID')
EDITOR=editor(action in ('sync','start','new','update','restore')) if action not in ('stop','backup') and (
    PREBUILT_EDITOR.is_file() or (WEB/'lab-editor.html').is_file()
) else WEB/'dist'
release=version() if (EDITOR/'lab-editor.html').is_file() else 'rebuild-required'
if action in ('backup','update','restore'):
    try:
        print(json.dumps(recover_command(),ensure_ascii=False))
    except (OSError, subprocess.CalledProcessError, zipfile.BadZipFile, json.JSONDecodeError) as error:
        sys.exit(f'Falha na operação do projeto: {error}')
    sys.exit(0)
if action=='new':
    if len(args)!=3: sys.exit('new ID NOME PASTA [--plano ARQUIVO.json]')
    launch=add(*args,plan)
    if plan is None: print(launch)
    args=args[:1]
elif action not in ('status','start','sync','stop'):
    sys.exit('Use new, start, sync, status ou stop')
if action in ('start','stop') and len(args)!=1: sys.exit('Informe o ID')
if args and not any(c['id']==args[0] for c in projects): sys.exit('Projeto desconhecido')
bad=False
reports=[]
for c in projects:
    selected=not args or c['id']==args[0]
    if args and not selected:
        continue
    if action=='stop':
        stop(c)
        stop_database(c)
        reports.append(dict(id=c['id'],estado='parado'))
        continue
    active=any(listening(p) for p in ports(c))
    if action=='start' and os.environ.get('ADL_MANAGER_START')=='1' and active and not current(c):
        sys.exit('Serviço divergente ou porta ocupada. Confira o status e atualize explicitamente.')
    report=start(c) if action!='status' else None
    ok=current(c)
    bad |= not ok and (active or (action!='status' and selected))
    if as_json:
        reports.append(dict(id=c['id'], nome=c['name'], pasta=c['folder'],
                            projeto=f"http://127.0.0.1:{c['port']}/#p/produto",
                            estado='pronto' if ok else 'divergente' if active else 'parado',
                            versao=release if ok else None))
    elif report and ok:
        print(json.dumps(dict(id=c['id'],versao=release,pasta=c['folder'],**report),ensure_ascii=False))
    elif plan is None:
        print(c['id'],f"http://127.0.0.1:{c['port']}/#p/produto",release if ok else 'divergente' if active else 'parado')
if as_json:
    print(json.dumps(reports if action == 'status' else reports[0], ensure_ascii=False))
if bad: sys.exit(1)
