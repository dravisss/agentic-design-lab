// Append-only facts scoped to one Story in the project's own database.
// Valid time is chosen by the reviewer. Record time and identity come from the server.
import { createHash } from 'node:crypto';

const ref = (page) => ({ id: page.id, title: page.title, path: '/#p/' + page.id, kind: page.kind });
const hash = (value) => createHash('sha256').update(value).digest('hex');
const secret = /(?:-----BEGIN [\w ]*PRIVATE KEY-----|\b(?:bearer\s+\S+|sk-[\w-]{12,}|gh[pousr]_[\w-]{12,}|(?:password|senha|token|api[_-]?key|secret)["']?\s*[:=]\s*\S+)|https?:\/\/[^\s/]*:[^\s/]*@)/i;
const contact = /(?:[^\s@]+@[^\s@]+\.[^\s@]+|(?:\+?\d[\s.()-]*){9,})/;
function check(ok, message, wikiStatus = 400) {
  if (!ok) throw Object.assign(new Error(message), { wikiStatus });
}
function text(value, limit = 2000) {
  check(typeof value === 'string' && value.trim() && value.length <= limit && !value.includes('\0'),
    'Campo de memória vazio, inválido ou grande demais.');
  check(!secret.test(value), 'Retire as credenciais antes de compartilhar.');
  return value.trim();
}
function instant(value, fallback) {
  if (value === undefined && fallback !== undefined) return fallback;
  check(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/.test(value)
    && Number.isFinite(Date.parse(value)), 'Informe data e hora ISO com fuso.');
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  check(new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) === value.slice(0, 10),
    'Data de calendário inválida.');
  return new Date(value).toISOString();
}
function criteria(story) {
  const read = key => story[key] ?? story.properties9?.find(p => p.id === key)?.value ?? '';
  return { rule: read('rule'), accept: read('accept') };
}
function sameCriteria(group, story) {
  const { rule, accept } = criteria(story);
  return group.observations.every(o => o.rule === rule && o.accept === accept);
}
const canDecide = user => user.id === 'lab-ana' && user.kind !== 'agent';
const baseFields = ['project', 'revision', 'requestId', 'action'];
function exactFields(obj, fields) {
  check(obj && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).every(k => fields.includes(k)),
    'Envie somente os campos autorizados. Notas privadas devem permanecer no dispositivo.');
}
export function memoryInput(body, user) {
  check(body?.project === process.env.ADL_WORKSPACE && body.project, 'Projeto divergente.', 409);
  check(Number.isSafeInteger(body.revision) && body.revision >= 0 &&
    typeof body.requestId === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.requestId),
    'Informe revision e um UUID em requestId.');
  const { action, requestId, revision } = body;
  if (action === 'propose') {
    exactFields(body, [...baseFields, 'topicId', 'source', 'observed', 'commit', 'proposal', 'agent', 'excerpt']);
    exactFields(body.source, ['id', 'version']);
    const excerpt = body.excerpt ? text(body.excerpt, 800) : undefined;
    check(!excerpt || !contact.test(excerpt), 'Retire contatos pessoais do trecho antes de compartilhar.');
    check(!body.agent || user.id === 'lab-leo', 'Use a origem de revisão para registrar uma execução de agente.', 403);
    check(/^[a-f0-9]{64}$/.test(body.source.version), 'Informe a versão da evidência.');
    return { action, requestId, revision, topicId: text(body.topicId, 160),
      source: { id: text(body.source.id, 160), version: body.source.version },
      observed: text(body.observed), commit: text(body.commit, 160), proposal: text(body.proposal),
      agent: body.agent ? text(body.agent, 160) : undefined, excerpt };
  }
  check(canDecide(user), 'A decisão cabe à pessoa responsável pelo projeto.', 403);
  check(['accepted', 'rejected', 'returned'].includes(action), 'Ação inválida.');
  exactFields(body, [...baseFields, 'proposalId', 'reason', 'decision', 'validFrom', 'next']);
  return { action, requestId, revision, proposalId: text(body.proposalId, 160), reason: text(body.reason),
    decision: text(body.decision), validFrom: instant(body.validFrom), next: body.next ? text(body.next, 800) : undefined };
}

function available(graph) {
  return new Map([graph.story, ...graph.sources].map(p => [p.id, p.docId]));
}

// Treat a proposal as one unit: if one evidence item is no longer readable,
// neither its derived summary nor a previous decision may leak through this view.
export function projectMemory(rows, graph, options = {}) {
  const visible = available(graph);
  const proposals = new Map(), history = [], blocked = new Set();
  const at = instant(options.at, new Date().toISOString());
  const knownAt = instant(options.knownAt, new Date().toISOString());
  for (const row of rows) {
    const { proposal_id: proposalId, payload, id } = row;
    if (payload.refs.some(([key, doc]) => !doc || visible.get(key) !== doc)) blocked.add(proposalId);
    if (row.recorded_at.toISOString() > knownAt) continue;
    const recordedAt = row.recorded_at.toISOString();
    const { refs, ...data } = payload;
    if (data.action === 'propose') {
      const { topic, proposal, ...observation } = data;
      if (!proposals.has(proposalId)) proposals.set(proposalId, {
        id: proposalId, topic, proposal, status: 'pending', observations: [],
      });
      const group = proposals.get(proposalId);
      group.observations.push({ ...observation, id, at: recordedAt });
    } else if (proposals.has(proposalId)) {
      proposals.get(proposalId).status = data.action;
      history.push({ ...data, id, proposalId, recordedAt });
    }
  }
  for (const id of blocked) proposals.delete(id);
  const decisions = history.filter(d => proposals.has(d.proposalId));
  // Do not resurrect a superseded decision when its replacement becomes unreadable.
  const applied = history.filter(d => d.action === 'accepted' && d.validFrom <= at);
  applied.sort((a, b) => a.validFrom.localeCompare(b.validFrom));
  const candidate = applied.at(-1);
  const current = candidate && proposals.has(candidate.proposalId) ? candidate : null;
  return { at, knownAt, current, history: decisions, proposals: [...proposals.values()],
    pending: current?.next ? [{ id: current.id, proposalId: current.proposalId, next: current.next }] : [] };
}

const query = 'SELECT id,proposal_id,payload,recorded_at FROM lab_memory_events WHERE story_id=$1 AND revision<=$2 ORDER BY revision';
export async function readMemory(db, state, graph, user, options = {}) {
  const { story, sources } = graph;
  const rows = (await db.query(query, [story.id, state.revision])).rows;
  const result = projectMemory(rows, graph, options);
  // A generic link to the project's vision must not label every Story as affected.
  const links = page => (page.properties9 || []).filter(f => f.type === 'relation').map(f => f.target);
  const direct = new Set(links(story));
  const shared = new Set([story.id, ...result.proposals.map(p => p.topic.id),
    ...result.proposals.flatMap(p => p.observations.map(o => o.source.id))]);
  const impacts = sources.filter(x => (['screens', 'stories'].includes(x.source) ||
    ['Tela', 'Protótipo'].includes(x.kind)) && (direct.has(x.id) || links(x).some(id => shared.has(id)))).map(ref);
  return { project: process.env.ADL_WORKSPACE, revision: state.revision, canDecide: canDecide(user),
    story: { ...ref(story), ...criteria(story) }, ...result, impacts };
}

export async function registerMemory(app, api, { pool, transaction, endpoint, storyGraph, getHub, capture }) {
  await pool.query(`CREATE TABLE IF NOT EXISTS lab_memory_events(
    id uuid PRIMARY KEY, story_id text NOT NULL, revision integer UNIQUE NOT NULL,
    proposal_id uuid NOT NULL, actor_id text NOT NULL, input_digest text NOT NULL,
    recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(), payload jsonb NOT NULL
  );
  CREATE INDEX IF NOT EXISTS lab_memory_story ON lab_memory_events(story_id, revision);`);
  app.get(api, endpoint(async (req, res) => {
    const state = (await pool.query('SELECT revision,pages FROM lab_tree')).rows[0];
    const graph = await storyGraph(pool, state, req.params.id);
    res.json(await readMemory(pool, state, graph, req.user, req.query));
  }));
  app.post(api, transaction(async (req, db, state) => {
    const input = memoryInput(req.body, req.user);
    const graph = await storyGraph(db, state, req.params.id);
    const { story, topics, sources } = graph;
    const id = input.requestId.toLowerCase();
    const project = process.env.ADL_WORKSPACE;
    const inputDigest = hash(JSON.stringify([story.id, story.docId, req.user.id, input]));
    const previous = (await db.query('SELECT input_digest,revision,proposal_id FROM lab_memory_events WHERE id=$1', [id])).rows[0];
    if (previous) {
      check(previous.input_digest === inputDigest, 'UUID já registrado para outra operação.', 409);
      return { body: { id, project, proposalId: previous.proposal_id, revision: previous.revision } };
    }
    check(input.revision === state.revision, 'A revisão mudou. Reabra a Story.', 409);
    const memory = await readMemory(db, state, graph, req.user);
    let proposalId, payload;
    const author = req.user.name;
    const refs = [[story.id, story.docId]];
    if (input.action === 'propose') {
      const topic = topics.find(p => p.id === input.topicId);
      const proof = sources.find(p => p.id === input.source.id && p.id !== input.topicId);
      check(topic && proof, 'Escolha uma página e uma prova distinta ligadas à Story.', 404);
      const source = await capture(db, getHub(), proof);
      const basis = await capture(db, getHub(), topic);
      check(source.version === input.source.version, 'A prova mudou. Reabra a fonte antes de registrar.', 409);
      check(source.markdown.trim() && source.markdown.length <= 12000 &&
        [source.markdown, proof.title, topic.title, ...Object.values(criteria(story))].every(v => !secret.test(v)),
        'Use uma prova com texto compartilhável sem credenciais de até 12.000 caracteres.');
      const { action, proposal, observed, commit, agent, excerpt } = input;
      proposalId = memory.proposals.find(p => p.status === 'pending' && p.topic.id === topic.id && p.topic.version === basis.version &&
        p.proposal === proposal && sameCriteria(p, story))?.id ?? id;
      refs.push([proof.id, proof.docId], [topic.id, topic.docId]);
      payload = { refs, action, topic: { ...ref(topic), version: basis.version }, proposal, observed, commit, author, agent, excerpt,
        ...criteria(story),
        source: { ...ref(proof), version: source.version, markdown: source.markdown } };
    } else {
      const group = memory.proposals.find(p => p.id === input.proposalId);
      check(group?.status === 'pending', 'Proposta indisponível ou já revisada.', 409);
      const topic = topics.find(p => p.id === group.topic.id);
      check(topic, 'A decisão saiu do contexto da Story.', 409);
      if (input.action === 'accepted') {
        check(sameCriteria(group, story), 'A regra ou o aceite mudou. Devolva a proposta e reveja a Story.', 409);
        const basis = await capture(db, getHub(), topic);
        check(basis.version === group.topic.version, 'A página da decisão mudou. Devolva a proposta e revise a nova base.', 409);
      }
      proposalId = group.id;
      const { action, reason, decision, validFrom, next } = input;
      payload = { refs, author, action, reason, decision, validFrom, next };
    }
    const revision = state.revision + 1;
    await db.query('UPDATE lab_tree SET revision=$1', [revision]);
    await db.query(`INSERT INTO lab_memory_events(id,story_id,revision,proposal_id,actor_id,input_digest,payload)
      VALUES($1,$2,$3,$4,$5,$6,$7)`, [id, story.id, revision, proposalId, req.user.id, inputDigest, payload]);
    return { created: true, body: { id, project, proposalId, revision } };
  }));
}
