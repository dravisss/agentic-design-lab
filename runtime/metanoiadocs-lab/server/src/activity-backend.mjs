// Register on the pilot router, after its origin and session checks.
export async function registerAuditActivity(app, pool) {
  app.get('/api/lab/activity/:id', async (req, res, next) => {
    try {
      const { rows: [page] } = await pool.query(
        `SELECT doc.id
         FROM lab_tree t
         CROSS JOIN LATERAL jsonb_array_elements(t.pages) AS p
         JOIN docs doc ON doc.id=p->>'docId'
         LEFT JOIN doc_access a ON a.doc_id=doc.id AND a.user_id=$2
         WHERE p->>'id'=$1 AND coalesce(p->>'archived','false')='false'
           AND doc.deleted_at IS NULL AND (a.user_id IS NOT NULL OR doc.visibility='team')`,
        [req.params.id, req.user.id],
      );
      if (!page) return res.status(404).json({ error: "Objeto indisponível." });
      const { rows } = await pool.query(
        `SELECT * FROM (
          SELECT 'Alteração aplicada' AS type, u.name AS author, 'Edição do documento' AS detail,
            e.last_edit_at AS at
          FROM doc_editors e JOIN users u ON u.id=e.user_id WHERE e.doc_id=$1
          UNION ALL
          SELECT 'Alteração aplicada', coalesce(u.name, g.actor), 'Alteração via agente', g.at
          FROM lab_graph_history g LEFT JOIN users u ON u.id=g.actor WHERE g.record_id=$2
          UNION ALL
          SELECT 'Versão registrada', u.name, v.label, v.created_at
          FROM lab_layout_versions l JOIN doc_versions v ON v.id=l.id
          LEFT JOIN users u ON u.id=v.created_by WHERE l.page_id=$2
          UNION ALL
          SELECT 'Alteração aplicada', u.name, 'Campos ou organização do objeto', e.at
          FROM lab_audit_activity e LEFT JOIN users u ON u.id=e.actor WHERE e.page_id=$2
        ) activity ORDER BY at DESC LIMIT 6`,
        [page.id, req.params.id],
      );
      res.json({ entries: rows });
    } catch (error) {
      next(error);
    }
  });
}

export async function logAuditChanges(db, before, after, actor) {
  const previous = new Map(before.map(page => [page.id, JSON.stringify(page)]));
  const changed = after.filter(page => previous.get(page.id) !== JSON.stringify(page));
  if (!changed.length || !before.length) return;
  await db.query(
    `INSERT INTO lab_audit_activity (page_id,actor)
     SELECT id,$2 FROM unnest($1::text[]) AS ids(id)`,
    [changed.map(page => page.id), actor],
  );
}
