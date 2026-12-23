import { createHash, randomUUID } from 'node:crypto';
import { registerMemory, readMemory } from './lab-wiki-memory.js';
import * as Y from 'yjs';
import { docToMarkdown } from './blocks.js';

const path = '/api/lab/wiki/stories/:id';
const relation = (id, name, target) => ({ id, name, target, type: 'relation', from: '', to: '' });
const edges = (page) => (page.properties9 || []).filter((field) => field.type === 'relation');
const digest = (buffer) => createHash('sha256').update(buffer).digest('hex');

function requireValue(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { wikiStatus: status });
}

function text(value, label, limit) {
  requireValue(typeof value === 'string' && value.trim() && value.length <= limit, label + ' inválido.');
  return value.trim();
}

function checkpoint(body) {
  requireValue(body && typeof body === 'object', 'Informe os dados do checkpoint.');
  requireValue(typeof body.requestId === 'string' &&
    /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(body.requestId), 'Informe um UUID em requestId.');
  requireValue(Number.isSafeInteger(body.revision) && body.revision >= 0, 'Informe a revisão lida.');
  requireValue(body.project === process.env.ADL_WORKSPACE, 'Projeto divergente.', 409);
  requireValue(Array.isArray(body.sources) && body.sources.length >= 1 && body.sources.length <= 5,
    'Informe de uma a cinco fontes.');
  const sourceIds = new Set();
  const sources = body.sources.map((source) => {
    requireValue(source && typeof source.id === 'string' && !sourceIds.has(source.id) &&
      typeof source.version === 'string' && /^[a-f0-9]{64}$/.test(source.version), 'Fonte ou versão inválida.');
    sourceIds.add(source.id);
    return { id: source.id, version: source.version };
  }).sort((a, b) => a.id.localeCompare(b.id));
  return {
    requestId: body.requestId,
    revision: body.revision,
    topicId: text(body.topicId, 'Página da wiki', 160),
    result: text(body.result, 'Resultado', 2000),
    limits: text(body.limits, 'Limites ou pendências', 1500),
    next: text(body.next, 'Próxima ação', 800),
    sources,
  };
}

function payloadKey({ requestId, revision, topicId, result, limits, next, sources }) {
  return JSON.stringify([requestId, revision, topicId, result, limits, next,
    sources.map(({ id, version }) => [id, version])]);
}

async function storyGraph(db, state, id) {
  const active = state.pages.filter((p) => !p.archived);
  const story = active.find((p) => p.id === id && p.source === 'stories');
  requireValue(story, 'Story indisponível.', 404);
  const storyTargets = new Set(edges(story).map((field) => field.target));
  const topics = active.filter((p) => p.area !== 'records' && p.kind !== 'Checkpoint' && storyTargets.has(p.id));
  const relevant = new Set([story.id, ...storyTargets]);
  const topicIds = new Set(topics.map((p) => p.id));
  for (const topic of topics) for (const edge of edges(topic)) relevant.add(edge.target);
  for (const page of active)
    if (edges(page).some((field) => field.target === story.id || topicIds.has(field.target)))
      relevant.add(page.id);
  const candidates = active.filter((p) => relevant.has(p.id) && p.kind !== 'Checkpoint');
  // Checkpoints are visible to the project. Only reference content already visible to the team.
  const { rows } = await db.query(
    "SELECT id FROM docs WHERE id=ANY($1::text[]) AND visibility='team' AND deleted_at IS NULL",
    [candidates.map((p) => p.docId)],
  );
  const visible = new Set(rows.map((row) => row.id));
  requireValue(visible.has(story.docId), 'Story indisponível.', 404);
  return {
    story,
    topics: topics.filter((p) => visible.has(p.docId)),
    sources: candidates.filter((p) => p !== story && visible.has(p.docId)),
  };
}

// Freeze planning fields with the version of the text the agent actually saw.
function planningFields(page) {
  if (page.source === 'stories') return {
    parent: page.parent, rule: page.rule ?? '', accept: page.accept ?? '',
    release: page.release ?? 'none', stage: page.stage ?? '',
  };
  if (page.source === 'journeys') return {
    trigger: page.trigger ?? '', outcome: page.outcome ?? '',
    minimum: edges(page).filter(f => f.id.startsWith('first-test-') || f.name === 'Story do primeiro ensaio')
      .map(f => f.target),
  };
  if (page.source === 'steps') return { parent: page.parent, outcome: page.outcome ?? '' };
  return undefined;
}

async function capture(db, hub, page) {
  const live = hub?.documents.get(page.docId);
  const state = live
    ? Buffer.from(Y.encodeStateAsUpdate(live))
    : (await db.query('SELECT state FROM doc_states WHERE doc_id=$1', [page.docId])).rows[0]?.state;
  requireValue(state, 'Documento indisponível.', 404);
  // Hash the rendered evidence rather than the Yjs serialization, which may coalesce updates.
  const markdown = docToMarkdown(state).markdown;
  return { state, markdown, version: digest(JSON.stringify({ title: page.title, summary: page.summary, markdown, fields: planningFields(page) })) };
}

function pageView(page, captured) {
  return {
    id: page.id, title: page.title, kind: page.kind, summary: page.summary ?? '',
    path: '/#p/' + page.id,
    ...(captured ? { fields: planningFields(page), markdown: captured.markdown.slice(0, 12000), version: captured.version,
      truncated: captured.markdown.length > 12000 } : {}),
  };
}

function plannedWork(story, topics) {
  const instruction = story.properties9?.find((field) => field.id === 'wiki-work' && field.type === 'text')?.value;
  const target = edges(story).find((field) => field.id === 'wiki-work-topic')?.target;
  if (!instruction || !target) return null;
  const topic = topics.find((page) => page.id === target);
  return { instruction, topic: topic ? pageView(topic) : null };
}

function endpoint(fn) {
  return async (req, res, next) => {
    try { await fn(req, res); }
    catch (error) {
      if (error.wikiStatus) res.status(error.wikiStatus).json({ error: error.message });
      else next(error);
    }
  };
}

const latest = `SELECT id, story_id AS "storyId", payload, receipt, status, author, requested_by AS "requestedBy", at
                FROM lab_wiki_checkpoints`;
const latestForStory = latest + " WHERE story_id=$1 ORDER BY (receipt->>'revision')::integer DESC LIMIT 1";
const feedback = (row) => ({
  ...row.receipt, status: row.status, author: row.author, requestedBy: row.requestedBy, storyId: row.storyId,
  at: row.at,
});

async function readableCheckpoint(db, state, id) {
  const page = state.pages.find((p) => p.id === id && p.kind === 'Checkpoint' && !p.archived);
  if (!page) return null;
  const access = await db.query("SELECT id FROM docs WHERE id=$1 AND visibility='team' AND deleted_at IS NULL",
    [page.docId]);
  return access.rowCount ? page : null;
}

export async function registerLabWiki(app, { pool, savePages, getHub, logAuditChanges }) {
  await pool.query(`CREATE TABLE IF NOT EXISTS lab_wiki_checkpoints (
    id text PRIMARY KEY, story_id text NOT NULL, payload jsonb NOT NULL,
    receipt jsonb NOT NULL, status text NOT NULL DEFAULT 'recorded',
    actor_id text NOT NULL, author text NOT NULL, requested_by text, at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX IF NOT EXISTS lab_wiki_story_revision
    ON lab_wiki_checkpoints(story_id, ((receipt->>'revision')::integer) DESC);`);

  app.get(path, endpoint(async (req, res) => {
    const { rows: [state] } = await pool.query('SELECT revision,pages FROM lab_tree');
    const graph = await storyGraph(pool, state, req.params.id);
    const { story, topics, sources } = graph;
    const { rows: [last] } = await pool.query(latestForStory, [story.id]);
    res.json({
      project: process.env.ADL_WORKSPACE, revision: state.revision,
      story: { ...pageView(story), accept: story.accept ??
        story.properties9?.find((p) => p.id === 'accept')?.value ?? '' },
      memory: await readMemory(pool, state, graph, req.user, req.query),
      work: plannedWork(story, topics),
      topics: topics.map((p) => pageView(p)),
      sources: sources.map((p) => pageView(p)),
      checkpoint: last && await readableCheckpoint(pool, state, last.id) ? feedback(last) : null,
      help: '/api/lab/wiki/skills?q=retomar',
    });
  }));

  app.get(path + '/sources/:sourceId', endpoint(async (req, res) => {
    const { rows: [state] } = await pool.query('SELECT revision,pages FROM lab_tree');
    const { story, sources } = await storyGraph(pool, state, req.params.id);
    const source = [story, ...sources].find((page) => page.id === req.params.sourceId);
    if (source) return res.json(pageView(source, await capture(pool, getHub(), source)));
    const { rows: [entry] } = await pool.query(latest + ' WHERE story_id=$1 AND id=$2',
      [story.id, req.params.sourceId]);
    const page = entry && await readableCheckpoint(pool, state, entry.id);
    requireValue(page, 'Fonte indisponível.', 404);
    return res.json({ ...pageView(page, await capture(pool, getHub(), page)), checkpoint: feedback(entry) });
  }));

  const transaction = (fn) => endpoint(async (req, res) => {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      const { rows: [state] } = await db.query('SELECT revision,pages FROM lab_tree FOR UPDATE');
      const result = await fn(req, db, state);
      await db.query('COMMIT');
      res.status(result.created ? 201 : 200).json(result.body);
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally { db.release(); }
  });

  await registerMemory(app, path + '/memory', {
    pool, transaction, endpoint, storyGraph, getHub, capture,
  });

  const saveCheckpoint = async (req, db, state) => {
    const input = checkpoint(req.body);
    const { story, topics, sources } = await storyGraph(db, state, req.params.id);
    const id = 'wiki-' + input.requestId;
    const { rows: [previous] } = await db.query(latest + ' WHERE id=$1 AND actor_id=$2',
      [id, req.user.id]);
    // A retry after losing the response may still carry the revision from before the first write.
    if (previous) {
      requireValue(previous.storyId === story.id && payloadKey(previous.payload) === payloadKey(input),
        'Chave de checkpoint já usada com outro conteúdo.', 409);
      return { body: feedback(previous) };
    }
    requireValue(!state.pages.some((page) => page.id === id), 'Identificador de checkpoint ocupado.', 409);
    requireValue(input.revision === state.revision, 'A árvore mudou. Reabra a Story e as fontes.', 409);
    const topic = topics.find((p) => p.id === input.topicId);
    requireValue(topic, 'Escolha uma página da wiki ligada à Story.');
    const work = plannedWork(story, topics);
    requireValue(!work || work.topic?.id === topic.id,
      'Use a página de memória indicada no trabalho da Story.', 409);
    const evidence = [];
    for (const ref of input.sources) {
      const source = sources.find((p) => p.id === ref.id);
      requireValue(source, 'Fonte indisponível neste contexto.', 404);
      const captured = await capture(db, getHub(), source);
      requireValue(captured.version === ref.version, 'A fonte mudou. Reabra a evidência antes de gravar.', 409);
      evidence.push({ source, captured, snapshot: randomUUID() });
    }
    for (const { source, captured, snapshot } of evidence)
      await db.query(`INSERT INTO doc_versions(id,doc_id,state,label,created_by)
        VALUES($1,$2,$3,'Fonte do checkpoint',$4)`, [snapshot, source.docId, captured.state, req.user.id]);
    const title = 'Checkpoint · ' + story.title.slice(0, 320);
    const record = {
      id, title, area: topic.area, parent: topic.id, kind: 'Checkpoint', icon: 'BookOpen',
      summary: input.result.slice(0, 240),
      blocks: [{ id: id + '-corpo', type: 'body', title: '' }],
      properties9: [
        relation('wiki-story', 'Story', story.id),
        relation('wiki-topic', 'Decisão ou página da wiki', topic.id),
        ...evidence.map(({ source }, i) => relation('wiki-evidence-' + i, 'Fonte', source.id)),
      ],
      markdown: '## Resultado\n\n' + input.result + '\n\n## Limites e pendências\n\n' + input.limits +
        '\n\n## Próxima ação\n\n' + input.next,
    };
    const linked = (page) => {
      if (page.id !== story.id && page.id !== topic.id) return page;
      return { ...page, properties9: [...(page.properties9 || []).filter((field) => field.id !== 'wiki-last-checkpoint'),
        relation('wiki-last-checkpoint', 'Checkpoint mais recente', id)] };
    };
    const next = await savePages(db, [...state.pages.map(linked), record], state, req.user);
    await logAuditChanges(db, state.pages, next.pages, req.user.id);
    const receipt = {
      id, path: '/#p/' + id, title, result: input.result, limits: input.limits, next: input.next,
      topic: pageView(topic), revision: next.revision, storyFields: planningFields(story),
      sources: evidence.map(({ source, snapshot }) => ({ ...pageView(source), fields: planningFields(source), snapshot,
        versionPath: '/api/docs/' + source.docId + '/versions/' + snapshot + '/text' })),
    };
    const { rows: [saved] } = await db.query(
      `INSERT INTO lab_wiki_checkpoints(id,story_id,payload,receipt,actor_id,author)
       VALUES($1,$2,$3,$4,$5,$6) RETURNING at`, [id, story.id, input, receipt, req.user.id, req.user.name],
    );
    return { created: true, body: { ...receipt, storyId: story.id, status: 'recorded',
      author: req.user.name, requestedBy: null, at: saved.at } };
  };
  app.post(path + '/checkpoints', transaction(saveCheckpoint));

  if (process.env.ADL_GENERATION) {
    const { registerDelegation } = await import('./lab-delegation.js');
    await registerDelegation({ pool, getHub, savePages, logAuditChanges, transaction, saveCheckpoint,
      checkpoint, payloadKey, storyGraph, plannedWork, capture, pageView, latest, feedback, readableCheckpoint });
  }


  app.post(path + '/checkpoints/:checkpointId/review', transaction(async (req, db, state) => {
    requireValue(req.body?.project === process.env.ADL_WORKSPACE, 'Projeto divergente.', 409);
    const { story } = await storyGraph(db, state, req.params.id);
    const { rows: [last] } = await db.query(latestForStory, [story.id]);
    requireValue(last?.id === req.params.checkpointId && await readableCheckpoint(db, state, last.id),
      'Abra o checkpoint vigente antes de pedir revisão.', 409);
    if (last.status !== 'ready_for_review') {
      const pages = state.pages.map((page) => page.id !== last.id ? page : {
        ...page,
        properties9: [...(page.properties9 || []).filter((field) => field.id !== 'wiki-review'), {
          id: 'wiki-review', name: 'Revisão', type: 'text', value: 'Pronto para revisão · ' + req.user.name,
        }],
      });
      const next = await savePages(db, pages, state, req.user);
      await logAuditChanges(db, state.pages, next.pages, req.user.id);
      last.status = 'ready_for_review';
      last.requestedBy = req.user.name;
      await db.query('UPDATE lab_wiki_checkpoints SET status=$2, requested_by=$3 WHERE id=$1',
        [last.id, last.status, last.requestedBy]);
    }
    return { body: feedback(last) };
  }));
}
