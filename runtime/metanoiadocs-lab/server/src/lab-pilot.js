// Local demonstration only. No imported accounts, access tokens or external agent providers.
import { createHmac, randomUUID, randomBytes, timingSafeEqual } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { pool, createSession } from './db.js';
import { historicalWorkspace, seedPilot } from './lab-pilot-edition.js';
import { stripKey, withKey } from './task-key.js';
import { isPerson } from './approval.js';

// All managed workspaces run this same server. Never accept a database or
// origin supplied by the browser. Older local demos retain their own guard.
const workspace = process.env.ADL_WORKSPACE;
const shellPort = Number(process.env.ADL_SHELL_PORT);
const historical = Boolean(historicalWorkspace) && workspace === historicalWorkspace;
if (workspace && (!/^[a-z][a-z0-9-]{0,38}$/.test(workspace) ||
    !Number.isInteger(shellPort) || shellPort < 1024 || shellPort > 65534 ||
    process.env.LAB_OBJECTS !== '1')) throw Error('Invalid local workspace');
const database = historical ? 'adl_pilot9_audit' : 'adl_' + workspace?.replaceAll('-', '_');
const names = workspace && !historical
  ? {ana: 'Design Lab local', leo: 'Revisão local', quality: 'Agente de qualidade'}
  : { ana: 'Ana', leo: 'Léo', quality: 'Agente de qualidade' };
async function prepare(createDocRow) {
  const {
    rows: [db],
  } = await pool.query('SELECT current_database() AS name');
  if (workspace && db.name !== database) throw Error('Wrong workspace database');
  if (!workspace && !(process.env.LAB_OBJECTS==='1' ? /^adl_pilot9(?:_test)?$/ : process.env.LAB_GRAPH==='1' ? /^adl_pilot8(?:_test)?$/ : process.env.LAB_PAGES === '1' ? /^adl_pilot7(?:_test)?$/ : /^adl_pilot(?:_test)?$/).test(db.name)) throw Error('LAB_PILOT requires a dedicated adl_pilot database');
  const users = (await pool.query('SELECT id,email,kind FROM users')).rows;
  for (const u of users) {
    const key = u.id.slice(4);
    if (
      !Object.hasOwn(names, key) ||
      u.id !== 'lab-' + key ||
      u.email !== key + '@lab.invalid' ||
      u.kind !== (key === 'quality' ? 'agent' : 'person')
    )
      throw Error('LAB_PILOT requires an isolated database without external accounts');
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS lab_story (
      task_id text PRIMARY KEY REFERENCES tasks(id), revision integer NOT NULL, fields jsonb NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lab_event (
      task_id text REFERENCES lab_story(task_id), revision integer NOT NULL,
      actor_id text REFERENCES users(id), requested_by text REFERENCES users(id),
      action text NOT NULL, snapshot jsonb NOT NULL, at timestamptz DEFAULT now(),
      PRIMARY KEY(task_id,revision)
    );
  `);
  for (const [key, name] of Object.entries(names)) {
    await pool.query(
      'INSERT INTO users(id,email,name,kind,email_notify) VALUES ($1,$2,$3,$4,false) ON CONFLICT(id) DO NOTHING',
      ['lab-' + key, key + '@lab.invalid', name, key === 'quality' ? 'agent' : 'person'],
    );
  }
  return seedPilot(workspace, names, createDocRow);
}

const validText = (s, n) => typeof s === 'string' && s.trim().length && s.length <= n && !s.includes('\0');
function parsePatch(body) {
  const patch = {};
  for (const [key, value] of Object.entries(body)) {
    if (key === 'revision') continue;
    if (['title', 'description', 'rule', 'accept'].includes(key)) {
      if (!validText(value, key === 'title' ? 180 : 4000)) return;
      patch[key] = key === 'title' ? stripKey(value.trim()).trim() : value.trim();
      if (!patch[key]) return;
    } else if (key === 'release' && /^(?:r[1-5]|none)$/.test(value) && typeof value === 'string')
      patch.release = value;
    else if (key === 'links' && Array.isArray(value) && value.length <= 80) {
      const seen = new Set();
      patch.links = [];
      for (const item of value) {
        if (
          !item ||
          !['research', 'screen', 'architecture', 'design'].includes(item.type) ||
          !validText(item.id, 240) ||
          !validText(item.title, 360)
        )
          return;
        const id = item.type + '/' + item.id;
        if (seen.has(id)) return;
        seen.add(id);
        patch.links.push({ type: item.type, id: item.id, title: item.title });
      }
    } else return;
  }
  if (Object.keys(patch).length) return patch;
}

export async function registerLabPilot(app, { requireUser, wrap, createDocRow, setSessionCookie }) {
  const id = await prepare(createDocRow);
  const origins = (workspace ? [shellPort, shellPort + 1, process.env.PORT] : process.env.LAB_OBJECTS==='1' ? ['5026','5027','53220','53224'] : process.env.LAB_GRAPH==='1' ? ['5006','5007','53210'] : process.env.LAB_PAGES==='1' ? ['4986','4987','53200'] : ['4966', '4967', '53190']).map((port) => 'http://127.0.0.1:' + port);
  app.use('/api/lab', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (
      req.socket.remoteAddress !== '127.0.0.1' ||
      !origins.includes('http://' + req.get('host')) ||
      (req.get('origin') && !origins.includes(req.get('origin'))) ||
      (req.method !== 'GET' && !req.is('application/json'))
    )
      return res.status(403).json({ error: 'Disponível apenas na demonstração local.' });
    next();
  });
  if (workspace) app.get('/api/lab/version', (_req,res) => res.json({project:workspace,version:process.env.ADL_VERSION}));
  app.post(
    '/api/lab/session',
    wrap(async (req, res) => {
      const key = req.body?.persona;
      if (!['ana', 'leo'].includes(key)) return res.status(400).json({ error: 'Perfil inválido.' });
      const uid = 'lab-' + key;
      setSessionCookie(res, await createSession(uid, 1));
      res.json({ user: { id: uid, name: names[key] } });
    }),
  );
  // A dedicated capability for one pilot story. Never issue a generic workspace token.
  if (process.env.LAB_REVIEW_KEY_FILE) {
    const key = randomBytes(32).toString('hex');
    writeFileSync(process.env.LAB_REVIEW_KEY_FILE, key, {mode: 0o600});
    app.use('/api/lab/agent', (req,res,next) => {
      const provided = Buffer.from(req.get('authorization') || '');
      const expected = Buffer.from('Bearer '+key);
      if (req.get('origin') || provided.length!==expected.length || !timingSafeEqual(provided,expected))
        return res.sendStatus(403);
      req.user={id:'lab-quality',name:names.quality,kind:'agent'};
      next();
    });
    if (process.env.LAB_GRAPH==='1') {
      const {registerGraphAgent}=await import('./lab-pages.js');
      registerGraphAgent(app);
    }
    if (id) app.get('/api/lab/agent', wrap(async(req,res)=>res.json(await result(req.user))));
    if (id) app.post('/api/lab/agent', (req,res,next)=>{
      if(!validText(req.body?.example,1200))return res.sendStatus(400);
      return mutate('propose')(req,res,next);
    });
  }
  if (workspace && process.env.ADL_GENERATION) {
    const generation = process.env.ADL_GENERATION;
    const direct = req => req.socket.remoteAddress === '127.0.0.1' &&
      req.get('host') === '127.0.0.1:' + process.env.PORT && !req.get('origin') && !req.get('cookie');
    app.get('/__adl/challenge', (req, res) => {
      const nonce = req.get('x-adl-challenge');
      if (!direct(req) || !/^[0-9a-f]{32}$/i.test(nonce)) return res.sendStatus(403);
      res.set('Cache-Control', 'no-store').json({ proof: createHmac('sha256', generation).update(nonce).digest('hex') });
    });
    const { delegationRouter } = await import('./lab-delegation.js');
    app.use('/api/lab/delegation', (req, res, next) => {
      const provided = Buffer.from(req.get('x-adl-generation') || '');
      const expected = Buffer.from(generation);
      if (!direct(req) || provided.length !== expected.length || !timingSafeEqual(provided, expected))
        return res.sendStatus(403);
      next();
    }, delegationRouter);
  }
  app.use('/api/lab', requireUser, (req, res, next) => {
    if (!isPerson(req) || req.token || !['lab-ana', 'lab-leo'].includes(req.user.id))
      return res.status(403).json({ error: 'É necessária uma sessão humana.' });
    next();
  });
  if (!id) return;
  const read = `SELECT s.fields, s.revision, d.id AS "docId", d.title, p.key, t.num
    FROM lab_story s JOIN tasks t ON t.id=s.task_id JOIN projects p ON p.id=t.project_id
    JOIN docs d ON d.id=t.doc_id WHERE s.task_id=$1`;
  async function result(user) {
    const {
      rows: [state],
    } = await pool.query(
      `SELECT q.*,
      (SELECT json_agg(evt) FROM (SELECT e.revision,u.name AS author,e.action,e.at
       FROM lab_event e JOIN users u ON u.id=e.actor_id WHERE e.task_id=$1 ORDER BY e.revision DESC LIMIT 12) evt) AS history
       FROM (${read}) q`,
      [id],
    );
    const { fields, revision, docId, title, history } = state;
    return { ...fields, revision, docId, title, history, user: { id: user.id, name: user.name } };
  }
  app.get(
    '/api/lab/story',
    wrap(async (req, res) => res.json(await result(req.user))),
  );
  const mutate = (op) =>
    wrap(async (req, res) => {
      const client = await pool.connect();
      const stop = async (status, error) => {
        await client.query('ROLLBACK');
        return res.status(status).json({ error });
      };
      try {
        await client.query('BEGIN');
        const {
          rows: [q],
        } = await client.query(read + ' FOR UPDATE OF s,t,d', [id]);
        if (req.body?.revision !== q.revision)
          return await stop(409, 'A story mudou. Confira a versão mais recente.');
        let title = q.title,
          actor = req.user.id,
          action;
        const f = q.fields;
        if (op === 'edit') {
          const patch = parsePatch(req.body);
          if (!patch) return await stop(400, 'Campos inválidos.');
          if (patch.title) {
            title = patch.title;
            delete patch.title;
            await client.query('UPDATE docs SET title=$2,updated_by=$3,updated_at=now() WHERE id=$1', [
              q.docId,
              title,
              actor,
            ]);
            await client.query('UPDATE tasks SET title=$2,updated_by=$3,updated_at=now() WHERE id=$1', [
              id,
              withKey(q.key, q.num, title),
              actor,
            ]);
          }
          if (patch.accept && f.proposal?.status === 'pending')
            return await stop(409, 'Decida a proposta pendente antes de editar o aceite.');
          action = patch.release
            ? 'Story movida para ' + (patch.release === 'none' ? 'Sem release' : patch.release.toUpperCase())
            : patch.links
              ? 'Vínculos atualizados'
              : 'Ficha editada';
          Object.assign(f, patch);
        } else if (op === 'propose') {
          if (f.proposal?.status === 'pending') return await stop(409, 'Já existe uma proposta pendente.');
          actor = 'lab-quality';
          const example = req.user.kind==='agent' ? req.body.example.trim() : f.accept.includes('12 narrativas')
            ? 'Ao retornar de uma fala, a seleção e o nível de zoom anteriores são preservados.'
            : 'Com 12 narrativas e apenas 9 posições conhecidas, o mapa mostra 9 pontos e informa que 3 narrativas ficaram de fora.';
          if ((f.accept+' '+example).length>4000) return await stop(400,'Encurte o exemplo de aceite.');
          if (f.accept.includes(example)) return await stop(409, 'Os dois exemplos já foram incorporados.');
          f.proposal = {
            id: randomUUID(),
            author: names.quality,
            source: req.user.kind==='agent'?'cli':'rules',
            text: f.accept + ' ' + example,
            status: 'pending',
          };
          action = 'Exemplo de aceite sugerido';
        } else {
          if (f.proposal?.status !== 'pending' || typeof req.body.accept !== 'boolean')
            return await stop(409, 'Nenhuma proposta pronta para decisão.');
          if (req.body.accept) f.accept = f.proposal.text;
          f.proposal.status = req.body.accept ? 'accepted' : 'rejected';
          action = req.body.accept ? 'Sugestão aceita' : 'Sugestão rejeitada';
        }
        await client.query('UPDATE lab_story SET revision=revision+1,fields=$2 WHERE task_id=$1', [id, f]);
        await client.query(
          'INSERT INTO lab_event(task_id,revision,actor_id,requested_by,action,snapshot) VALUES ($1,$2,$3,$4,$5,$6)',
          [id, q.revision + 1, actor, req.user.id, action, { title, ...f }],
        );
        await client.query('COMMIT');
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
      res.json(await result(req.user));
    });
  app.patch('/api/lab/story', mutate('edit'));
  app.post('/api/lab/propose', mutate('propose'));
  app.post('/api/lab/decide', mutate('decide'));
}
