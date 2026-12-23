import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Router } from 'express';
import { docToMarkdown } from './blocks.js';

// Mounted only on the authenticated Manager channel (lab-pilot). There is no
// generic write operation here. All transitions also hold the wiki's tree lock.
export const delegationRouter = Router();
const digest = value => createHash('sha256').update(value).digest('hex');
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const now = () => new Date().toISOString();
function check(ok, message = 'Operação fora da autorização.', wikiStatus = 403) {
  if (!ok) throw Object.assign(new Error(message), { wikiStatus });
}
function validText(value, limit) {
  return typeof value === 'string' && value.trim() && value.length <= limit && !value.includes('\0');
}
const fields = {
  create: ['story', 'client', 'sources', 'topicId'],
  list: ['story'], inspect: ['id'], revoke: ['id'],
  grant: ['id', 'revision', 'ttlSeconds', 'accept'],
  context: ['token', 'story'], source: ['token', 'story', 'source', 'checkpoint'],
  accept: ['token', 'story', 'revision', 'requestId', 'accept'],
  checkpoint: ['token', 'story', 'revision', 'requestId', 'receipt', 'topicId', 'sources', 'result', 'limits', 'next'],
};

export function sessionView(s) {
  const { id, project, story, client, sources, topicId, revision, expiresAt, receipt, checkpoint, history } = s;
  const state = s.revoked ? 'revoked' : checkpoint ? 'complete' : !expiresAt ? 'read'
    : Date.parse(expiresAt) <= Date.now() ? 'expired' : receipt ? 'pending' : 'granted';
  const actions = state === 'revoked' ? [] : ['context', 'source'];
  if (state === 'granted') actions.push('accept');
  if (state === 'pending') actions.push('checkpoint');
  return { id, project, story, client, sources, topicId, revision, expiresAt, receipt, checkpoint, history, state, actions };
}

async function record(db, s, action, details = {}) {
  s.history.push({ action, at: now(), revision: s.revision, ...details });
  await db.query('UPDATE lab_delegations SET data=$2 WHERE id=$1', [s.id, s]);
}

export async function registerDelegation({ pool, getHub, savePages, logAuditChanges, transaction, saveCheckpoint,
  checkpoint, payloadKey, storyGraph, plannedWork, capture, pageView, latest, feedback, readableCheckpoint }) {
  await pool.query(`CREATE TABLE IF NOT EXISTS lab_delegations (
    id uuid PRIMARY KEY, token_hash text UNIQUE NOT NULL, story_id text NOT NULL, data jsonb NOT NULL
  )`);
  delegationRouter.post('/', transaction(async (req, db, state) => {
    const b = req.body;
    const project = process.env.ADL_WORKSPACE;
    check(b?.project === project && project, 'Projeto divergente.', 409);
    const action = b.action;
    check(typeof action === 'string' && Object.hasOwn(fields, action) &&
      Object.keys(b).every(k => ['action', 'project', ...fields[action]].includes(k)));
    if (action === 'list') {
      check(validText(b.story, 160));
      const { rows } = await db.query("SELECT data FROM lab_delegations WHERE story_id=$1 ORDER BY data#>>'{history,0,at}' DESC", [b.story]);
      return { body: { sessions: rows.filter(row => row.data.project === project).map(row => sessionView(row.data)) } };
    }
    if (action === 'create') {
      check(validText(b.client, 160) && validText(b.story, 160) &&
        Array.isArray(b.sources) && b.sources.length <= 6 && new Set(b.sources).size === b.sources.length,
        'Informe cliente, Story e fontes distintas.', 400);
      const graph = await storyGraph(db, state, b.story);
      const planned = plannedWork(graph.story, graph.topics)?.topic?.id;
      const topicId = b.topicId ?? (b.sources.includes(planned) ? planned : null);
      const sources = [...new Set([...b.sources, ...(topicId == null ? [] : [topicId])])];
      check(sources.every(id => graph.sources.some(p => p.id === id)) &&
        (topicId === null || graph.topics.some(p => p.id === topicId && !/decis[aã]o/i.test(p.kind))), 'Fonte ou página de memória indisponível.', 404);
      const token = randomBytes(32).toString('base64url');
      const s = { id: randomUUID(), project, story: b.story, client: b.client.trim(), sources, topicId,
        revision: state.revision, expiresAt: null, receipt: null, checkpoint: null, history: [] };
      await db.query('INSERT INTO lab_delegations(id,token_hash,story_id,data) VALUES ($1,$2,$3,$4)',
        [s.id, digest(token), s.story, s]);
      await record(db, s, action);
      return { created: true, body: { ...sessionView(s), token } };
    }

    const agent = fields[action].includes('token');
    check(agent ? validText(b.token, 128) : typeof b.id === 'string' && uuid.test(b.id));
    const { rows: [row] } = await db.query(agent
      ? 'SELECT data FROM lab_delegations WHERE token_hash=$1 FOR UPDATE'
      : 'SELECT data FROM lab_delegations WHERE id=$1 FOR UPDATE', [agent ? digest(b.token) : b.id]);
    const s = row?.data;
    check(s && s.project === project && (!agent || (b.story === s.story && !s.revoked)));
    if (action === 'inspect') return { body: sessionView(s) };
    if (action === 'revoke') {
      if (!s.revoked) {
        s.revoked = true;
        await record(db, s, action);
      }
      return { body: sessionView(s) };
    }
    const graph = await storyGraph(db, state, s.story);
    const { story } = graph;
    const sources = graph.sources.filter(p => s.sources.includes(p.id));
    const topics = graph.topics.filter(p => s.sources.includes(p.id));
    const visible = id => sources.some(p => p.id === id);
    const permitted = async entry => entry && visible(entry.payload.topicId) &&
      entry.payload.sources.every(ref => visible(ref.id)) && readableCheckpoint(db, state, entry.id);
    if (action === 'context') {
      const { rows: [last] } = await db.query(latest + " WHERE story_id=$1 ORDER BY (receipt->>'revision')::integer DESC LIMIT 1", [story.id]);
      const delegation = sessionView(s);
      if (delegation.checkpoint && !await readableCheckpoint(db, state, delegation.checkpoint.id))
        delegation.checkpoint = null;
      if (!s.sources.every(visible)) {
        delegation.checkpoint = null;
        delegation.actions = ['context', 'source'];
      }
      return { body: { project, revision: state.revision, delegation,
        story: { ...pageView(story), accept: story.accept ?? story.properties9?.find(p => p.id === 'accept')?.value ?? '' },
        work: plannedWork(story, topics), topics: topics.map(p => pageView(p)), sources: sources.map(p => pageView(p)),
        checkpoint: await permitted(last) ? feedback(last) : null } };
    }
    if (action === 'source') {
      check(validText(b.source, 160) && (b.checkpoint === undefined || validText(b.checkpoint, 160)));
      const source = [story, ...sources].find(p => p.id === b.source);
      if (source && !b.checkpoint) return { body: pageView(source, await capture(db, getHub(), source)) };
      const { rows: [entry] } = await db.query(latest + ' WHERE story_id=$1 AND id=$2', [story.id, b.checkpoint || b.source]);
      const page = await permitted(entry);
      check(page, 'Fonte indisponível.', 404);
      if (!b.checkpoint || b.source === entry.id)
        return { body: { ...pageView(page, await capture(db, getHub(), page)), checkpoint: feedback(entry) } };
      const ref = entry.receipt.sources.find(ref => ref.id === b.source);
      check(source && ref, 'Fonte indisponível.', 404);
      const { rows: [snapshot] } = await db.query('SELECT state FROM doc_versions WHERE doc_id=$1 AND id=$2', [source.docId, ref.snapshot]);
      check(snapshot, 'Versão indisponível.', 404);
      const markdown = docToMarkdown(snapshot.state).markdown;
      return { body: { ...ref, version: entry.payload.sources.find(r => r.id === ref.id).version,
        markdown: markdown.slice(0, 12000), truncated: markdown.length > 12000 } };
    }

    // The original request can be replayed after consumption without granting
    // another write. Bind the full normalized payload and the prior receipt.
    let input, key;
    if (agent) {
      check(typeof b.requestId === 'string' && uuid.test(b.requestId), 'Informe um UUID em requestId.', 400);
      if (action === 'accept') {
        check(validText(b.accept, 4000), 'Aceite inválido.', 400);
        key = digest(JSON.stringify([b.requestId, b.revision, b.accept.trim()]));
      } else {
        check(s.receipt && s.receipt.id === b.receipt && s.topicId === b.topicId);
        input = checkpoint(b);
        check(input.sources.every(ref => ref.id !== s.topicId && visible(ref.id)));
        key = digest(payloadKey(input));
      }
      const previous = action === 'accept' ? s.receipt : s.checkpoint;
      if (previous) {
        check(s.keys[action] === key, 'Autorização já consumida.', 409);
        return { body: previous };
      }
      check(sessionView(s).actions.includes(action));
    }
    check(b.revision === state.revision && (!agent || s.revision === state.revision),
      'A revisão mudou. Reabra a Story e renove a autorização.', 409);
    check(s.sources.every(visible) && s.topicId && topics.some(p => p.id === s.topicId && !/decis[aã]o/i.test(p.kind)) &&
      sources.length >= 2, 'A tarefa precisa de uma página de memória e de evidência distinta.', 409);
    const work = plannedWork(story, graph.topics);
    check(!work || work.topic?.id === s.topicId, 'Página de memória divergente.', 409);
    const pages = [story, ...sources];
    const docIds = pages.map(p => p.docId);
    const locked = await db.query(`SELECT d.id FROM docs d JOIN doc_states ds ON ds.doc_id=d.id
      WHERE d.id=ANY($1::text[]) AND d.visibility='team' AND d.deleted_at IS NULL FOR SHARE OF d, ds`, [docIds]);
    check(locked.rowCount === pages.length, 'Uma fonte ficou indisponível.', 409);
    const versions = await Promise.all(pages.map(async p => ({
      id: p.id, version: (await capture(db, getHub(), p)).version,
    })));
    if (action === 'grant') {
      const ttl = b.ttlSeconds ?? 900;
      check(!s.checkpoint && Number.isSafeInteger(ttl) && ttl >= 1 && ttl <= 86400 &&
        (b.accept === undefined || validText(b.accept, 4000)), 'Concessão inválida.', 400);
      check(!s.receipt || (story.accept === s.receipt.accept &&
        (b.accept === undefined || b.accept.trim() === s.receipt.accept)), 'Aceite alterado após o recibo.', 409);
      s.revoked = false;
      s.revision = state.revision;
      s.versions = versions;
      s.expected = b.accept?.trim() ?? null;
      s.expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
      await record(db, s, action, { expiresAt: s.expiresAt, versions });
      return { body: sessionView(s) };
    }
    check(versions.every(ref => s.versions.some(v => v.id === ref.id && v.version === ref.version)),
      'A Story ou uma fonte mudou. Reabra a evidência e renove a autorização.', 409);
    // Persisted text is locked. A live editor may still change its in-memory
    // Yjs document, so check it again immediately before committing the receipt.
    async function verifyWrite(updatedStory) {
      const current = await Promise.all([updatedStory, ...sources].map(p => capture(db, getHub(), p)));
      check(current.every((doc, i) => doc.version === s.versions[i].version),
        'Uma fonte mudou durante a gravação. Renove a autorização.', 409);
      check(Date.parse(s.expiresAt) > Date.now(), 'A autorização expirou.', 403);
    }
    const user = { id: 'lab-quality', name: s.client, kind: 'agent' };
    s.keys ??= {};
    s.keys[action] = key;
    if (action === 'accept') {
      const accept = b.accept.trim();
      check(!s.expected || accept === s.expected);
      const updated = { ...story, accept };
      if (story.properties9) updated.properties9 = story.properties9.map(p =>
        p.id === 'accept' && p.type === 'text' ? { ...p, value: accept } : p);
      s.versions = versions;
      const expected = await capture(db, getHub(), updated);
      const next = await savePages(db, state.pages.map(p => p.id === story.id ? updated : p), state, user);
      await logAuditChanges(db, state.pages, next.pages, user.id);
      s.revision = next.revision;
      s.versions[0] = { id: story.id, version: expected.version };
      s.receipt = { project, id: randomUUID(), requestId: b.requestId, storyId: story.id, revision: s.revision,
        accept, at: now(), client: s.client };
      await record(db, s, action, { receipt: s.receipt.id });
      await verifyWrite(updated);
      return { body: s.receipt };
    }
    check(action === 'checkpoint' && story.accept === s.receipt.accept && b.requestId !== s.receipt.requestId);
    const saved = await saveCheckpoint({ body: b, params: { id: story.id }, user }, db, state);
    check(saved.created, 'Identificador de checkpoint já usado.', 409);
    s.checkpoint = saved.body;
    s.revision = saved.body.revision;
    await record(db, s, action, { receipt: s.receipt.id, checkpoint: s.checkpoint.id });
    await verifyWrite(story);
    return saved;
  }));
}
