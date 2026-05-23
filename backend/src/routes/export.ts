import { Router, Request, Response } from 'express';
import { getDb } from '../db/index';
import { buildCSV } from '../utils/csv';

const router = Router();

router.get('/records', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { from, to } = req.query as { from?: string; to?: string };

    let sql = `
      SELECT r.recorded_at, r.user_id, m.display_name, m.workspace_id,
             r.value_a, r.value_b, r.value_c, r.value_d, r.memo
      FROM records r
      LEFT JOIN user_id_map m ON m.pseudo_id = r.user_id
    `;
    const params: string[] = [];
    const conds: string[] = [];
    if (from) { conds.push('r.recorded_at >= ?'); params.push(from); }
    if (to)   { conds.push('r.recorded_at <= ?'); params.push(to); }
    if (conds.length) sql += ' WHERE ' + conds.join(' AND ');
    sql += ' ORDER BY r.recorded_at DESC';

    const rows = db.prepare(sql).all(...params) as Record<string, unknown>[];
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const csv = buildCSV([
      ['recorded_at', 'user_id', 'display_name', 'workspace_id', 'value_a', 'value_b', 'value_c', 'value_d', 'memo'],
      ...rows.map(r => [r.recorded_at, r.user_id, r.display_name, r.workspace_id, r.value_a, r.value_b, r.value_c, r.value_d, r.memo])
    ]);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="all_records_${today}.csv"`);
    res.send(csv);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Export failed';
    res.status(500).json({ error: message });
  }
});

export default router;
