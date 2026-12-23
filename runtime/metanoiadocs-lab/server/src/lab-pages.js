import {registerAuditActivity, logAuditChanges} from './activity-backend.mjs';
// Registered only behind the pilot's authenticated, local human sessions.
import { randomUUID } from 'node:crypto';
import * as Y from 'yjs';
import { pool, defaultSpaceId } from './db.js';
import { buildDocState, extractText } from './blocks.js';
import { rewriteDoc } from './restore.js';
import { registerLabWiki } from './lab-wiki.js';

function requireValue(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), { labStatus: status });
}

function parsePages(pages, old) {
  requireValue(Array.isArray(pages) && pages.length <= 2000, 'Coleção de páginas inválida.');
  const byId = new Map();
  for (const p of pages) {
    requireValue(
      typeof p?.id === 'string' && /^[a-zA-Z0-9_.-]{1,160}$/.test(p.id) && !byId.has(p.id),
      'ID ausente, inválido ou repetido.',
    );
    requireValue(
      typeof p.title === 'string' && p.title.trim() && p.title.length <= 360,
      'Informe um título para a página.',
    );
    requireValue(
      (['product', 'library', 'design'].includes(p.area) ||
        (process.env.LAB_GRAPH === '1' && p.area === 'records')) &&
        Array.isArray(p.blocks),
      'Área ou blocos inválidos.',
    );
    requireValue(p.markdown == null || typeof p.markdown === 'string', 'Corpo inicial inválido.');
    byId.set(p.id, p);
  }
  if (process.env.LAB_OBJECTS === '1')
    for (const page of pages) {
      if (!page.properties9) continue;
      requireValue(
        Array.isArray(page.properties9) && page.properties9.length <= 500,
        'Propriedades inválidas.',
      );
      const ids = new Set();
      for (const field of page.properties9) {
        requireValue(
          field &&
            typeof field.id === 'string' &&
            /^[a-z0-9_-]{1,100}$/i.test(field.id) &&
            !ids.has(field.id),
          'Identificador inválido.',
        );
        ids.add(field.id);
        requireValue(
          typeof field.name === 'string' && field.name.trim() && field.name.length <= 100,
          'Nome de propriedade inválido.',
        );
        requireValue(
          ['text', 'date', 'number', 'relation', 'embed'].includes(field.type),
          'Tipo de propriedade inválido.',
        );
        if (['relation', 'embed'].includes(field.type)) {
          requireValue(byId.has(field.target), 'Objeto de destino indisponível.');
          for (const key of ['from', 'to'])
            requireValue(
              field[key] == null || (typeof field[key] === 'string' && field[key].length <= 240),
              'Referência de bloco inválida.',
            );
        } else
          requireValue(
            typeof field.value === 'string' && field.value.length <= 4000,
            'Valor de propriedade inválido.',
          );
      }
    }
  for (const p of old) requireValue(byId.has(p.id), 'Arquive a página em vez de removê-la.');
  for (const p of pages) {
    const seen = new Set([p.id]);
    let parent = p.parent;
    while (parent != null) {
      const page = byId.get(parent);
      requireValue(
        page && page.area === p.area && !seen.has(parent),
        'Página pai inválida ou referência circular.',
      );
      seen.add(parent);
      parent = page.parent;
    }
  }
  return byId;
}

async function savePages(db, incoming, state, user) {
  parsePages(incoming, state.pages);
  const old = new Map(state.pages.map((p) => [p.id, p]));
  const space = await defaultSpaceId(db);
  for (const p of incoming) {
    const before = old.get(p.id);
    p.docId = before?.docId || randomUUID();
    if (!before && process.env.LAB_GRAPH === '1' && p.id === 'story-0-2-1') {
      p.docId = (
        await db.query('SELECT doc_id FROM tasks JOIN lab_story ON tasks.id=lab_story.task_id LIMIT 1')
      ).rows[0].doc_id;
    } else if (!before) {
      const body = Buffer.from(buildDocState(p.title, p.markdown || ''));
      await db.query(
        `INSERT INTO docs(id,title,icon,created_by,visibility,kind,space_id,search_text)
        VALUES($1,$2,'📄',$3,'team','doc',$4,$5)`,
        [p.docId, p.title, user.id, space, extractText(body).text.slice(0, 100000)],
      );
      await db.query("INSERT INTO doc_access(doc_id,user_id,role) VALUES($1,$2,'owner')", [p.docId, user.id]);
      await db.query('INSERT INTO doc_states(doc_id,state) VALUES($1,$2)', [p.docId, body]);
    } else if (before.title !== p.title) {
      await db.query('UPDATE docs SET title=$2,updated_at=now(),updated_by=$3 WHERE id=$1', [
        p.docId,
        p.title,
        user.id,
      ]);
    }
    delete p.markdown;
    p.parent ??= null;
  }
  for (const p of incoming) {
    const before = old.get(p.id);
    if (before?.parent !== p.parent)
      await db.query('UPDATE docs SET parent_id=$2 WHERE id=$1', [
        p.docId,
        incoming.find((x) => x.id === p.parent)?.docId ?? null,
      ]);
  }
  return (
    await db.query('UPDATE lab_tree SET revision=revision+1,pages=$1::jsonb RETURNING revision,pages', [
      JSON.stringify(incoming),
    ])
  ).rows[0];
}

async function versions(db, id) {
  const { rows } = await db.query(
    `SELECT v.id,v.label,u.name AS author,v.created_at AS at,s.revision
    FROM lab_layout_versions s JOIN doc_versions v ON v.id=s.id LEFT JOIN users u ON u.id=v.created_by
    WHERE s.page_id=$1 ORDER BY v.created_at DESC`,
    [id],
  );
  return { versions: rows };
}

export async function registerLabPages(app, getHub) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS lab_tree(singleton boolean PRIMARY KEY CHECK(singleton),revision integer NOT NULL,pages jsonb NOT NULL);
    INSERT INTO lab_tree VALUES(true,0,'[]') ON CONFLICT DO NOTHING;
    CREATE TABLE IF NOT EXISTS lab_graph_history(revision integer PRIMARY KEY,actor text,record_id text,changes jsonb,at timestamptz DEFAULT now());
    CREATE TABLE IF NOT EXISTS lab_layout_versions(
      id text PRIMARY KEY REFERENCES doc_versions(id) ON DELETE CASCADE,
      page_id text NOT NULL,revision integer NOT NULL,layout jsonb NOT NULL);
  `);
  await pool.query(`CREATE TABLE IF NOT EXISTS lab_audit_activity(
    page_id text NOT NULL, actor text NOT NULL, at timestamptz NOT NULL DEFAULT now());
    CREATE INDEX IF NOT EXISTS lab_audit_activity_page ON lab_audit_activity(page_id, at DESC);`);
  await registerAuditActivity(app, pool);
  if (process.env.ADL_WORKSPACE && process.env.LAB_OBJECTS === '1')
    await registerLabWiki(app, { pool, savePages, getHub, logAuditChanges });
  const path = '/api/lab/pages';
  app.get(path, async (req, res) =>
    res.json(
      (
        await pool.query(
          req.query.revision
            ? 'SELECT revision,CASE WHEN revision=$1 THEN NULL ELSE pages END AS pages FROM lab_tree'
            : 'SELECT revision,pages FROM lab_tree',
          req.query.revision ? [Number(req.query.revision)] : [],
        )
      ).rows[0],
    ),
  );
  app.get(path + '/:id/versions', async (req, res) => res.json(await versions(pool, req.params.id)));
  const write = (command) => async (req, res) => {
    const db = await pool.connect();
    let afterCommit;
    try {
      await db.query('BEGIN');
      const state = (await db.query('SELECT revision,pages FROM lab_tree FOR UPDATE')).rows[0];
      requireValue(
        state.revision === req.body?.revision,
        'A organização mudou em outra janela. Reabra a página e tente novamente.',
        409,
      );
      let response;
      if (command === 'save') {
        response = await savePages(db, req.body.pages, state, req.user);
        await logAuditChanges(db, state.pages, response.pages, req.user.id);
      }
      else {
        const p = state.pages.find((x) => x.id === req.params.id);
        requireValue(p, 'Página indisponível.', 404);
        const hub = getHub();
        const live = hub.documents.get(p.docId) || (await hub.loadingDocuments?.get(p.docId));
        const body = live
          ? Buffer.from(Y.encodeStateAsUpdate(live))
          : (await db.query('SELECT state FROM doc_states WHERE doc_id=$1', [p.docId])).rows[0]?.state;
        requireValue(body, 'Documento indisponível.', 404);
        const version = randomUUID();
        const label =
          command === 'restore'
            ? 'Antes da restauração'
            : String(req.body.label || 'Versão salva').slice(0, 180);
        await db.query('INSERT INTO doc_versions(id,doc_id,state,label,created_by) VALUES($1,$2,$3,$4,$5)', [
          version,
          p.docId,
          body,
          label,
          req.user.id,
        ]);
        await db.query('INSERT INTO lab_layout_versions VALUES($1,$2,$3,$4)', [
          version,
          p.id,
          state.revision,
          p,
        ]);
        if (command === 'snapshot') response = await versions(db, p.id);
        else {
          const {
            rows: [v],
          } = await db.query(
            `SELECT a.layout,b.state FROM lab_layout_versions a JOIN doc_versions b ON b.id=a.id
            WHERE a.id=$1 AND a.page_id=$2 AND b.doc_id=$3`,
            [req.body.versionId, p.id, p.docId],
          );
          requireValue(v, 'Versão não encontrada.', 404);
          const copy = new Y.Doc();
          Y.applyUpdate(copy, body);
          rewriteDoc(copy, v.state);
          const restored = Buffer.from(Y.encodeStateAsUpdate(copy));
          const next = {
            ...v.layout,
            id: p.id,
            docId: p.docId,
            area: p.area,
            parent: p.parent,
            archived: p.archived,
          };
          response = await savePages(
            db,
            state.pages.map((x) => (x.id === p.id ? next : x)),
            state,
            req.user,
          );
          await db.query('UPDATE doc_states SET state=$2,updated_at=now() WHERE doc_id=$1', [
            p.docId,
            restored,
          ]);
          await db.query('UPDATE docs SET search_text=$2,updated_by=$3,updated_at=now() WHERE id=$1', [
            p.docId,
            extractText(restored).text.slice(0, 100000),
            req.user.id,
          ]);
          afterCommit = async () => {
            const current = hub.documents.get(p.docId) || (await hub.loadingDocuments?.get(p.docId));
            if (current) {
              Y.applyUpdate(current, restored);
              current.broadcastStateless(
                JSON.stringify({ type: 'doc-restored', versionId: req.body.versionId }),
              );
            }
          };
        }
      }
      await db.query('COMMIT');
      if (afterCommit) await afterCommit();
      res.json(response);
    } catch (e) {
      await db.query('ROLLBACK');
      if (e.labStatus) return res.status(e.labStatus).json({ error: e.message });
      throw e;
    } finally {
      db.release();
    }
  };
  app.post(path, write('save'));
  app.post(path + '/:id/snapshot', write('snapshot'));
  app.post(path + '/:id/restore', write('restore'));
}

// Dedicated non-browser capability, after the local pilot's bearer check.
export function registerGraphAgent(app) {
  const route = '/api/lab/agent/records';
  app.get(route, async (req, res) => {
    const { revision, pages } = (await pool.query('SELECT revision,pages FROM lab_tree')).rows[0];
    res.json({
      revision,
      pages: pages.filter(
        (p) =>
          !p.archived &&
          (!req.query.id || p.id === req.query.id) &&
          (!req.query.source || p.source === req.query.source),
      ),
    });
  });
  app.post(route, async (req, res) => {
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      const state = (await db.query('SELECT revision,pages FROM lab_tree FOR UPDATE')).rows[0];
      const { id, revision, patch = {}, link, unlink, property, removeProperty } = req.body;
      requireValue(revision === state.revision, 'Releia a versão atual antes de gravar.', 409);
      const pages = structuredClone(state.pages),
        p = pages.find((x) => x.id === id && !x.archived);
      requireValue(p, 'Registro indisponível.', 404);
      for (const [k, v] of Object.entries(patch)) {
        requireValue(
          [
            'title',
            'summary',
            'actor',
            'trigger',
            'outcome',
            'domain',
            'rule',
            'accept',
            'tech',
            'release',
            'group',
          ].includes(k) &&
            Object.hasOwn(p, k) &&
            typeof v === 'string' &&
            v.length <= 4000,
          'Propriedade inválida.',
        );
        if (k === 'release')
          requireValue(
            process.env.LAB_OBJECTS === '1'
              ? pages.some((x) => x.source === 'releases' && x.sourceKey === v)
              : /^(r[1-5]|none)$/.test(v),
            'Release inválida.',
          );
        p[k] = v.trim();
      }
      if (process.env.LAB_OBJECTS === '1' && property) {
        const next = { ...property, id: property.id || randomUUID() };
        p.properties9 = [...(p.properties9 || []).filter((x) => x.id !== next.id), next];
      }
      if (process.env.LAB_OBJECTS === '1' && removeProperty)
        p.properties9 = (p.properties9 || []).filter((x) => x.id !== removeProperty);
      if (link) {
        requireValue(link !== id && pages.some((x) => x.id === link && !x.archived), 'Destino inválido.');
        if (!p.blocks.some((x) => x.target === link))
          p.blocks.push({ id: randomUUID(), type: 'ref', target: link });
      }
      if (unlink) p.blocks = p.blocks.filter((x) => x.type !== 'ref' || x.target !== unlink);
      requireValue(
        JSON.stringify(p) !== JSON.stringify(state.pages.find((x) => x.id === id)),
        'Nenhuma mudança.',
      );
      const next = await savePages(db, pages, state, req.user);
      await db.query('INSERT INTO lab_graph_history(revision,actor,record_id,changes) VALUES($1,$2,$3,$4)', [
        next.revision,
        req.user.id,
        id,
        req.body,
      ]);
      await db.query('COMMIT');
      res.json({ revision: next.revision, page: p });
    } catch (e) {
      await db.query('ROLLBACK');
      if (e.labStatus) return res.status(e.labStatus).json({ error: e.message });
      throw e;
    } finally {
      db.release();
    }
  });
}
