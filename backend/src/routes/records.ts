import { Router, Request, Response } from 'express';
import { getDb } from '../db/index';
import { buildCSV } from '../utils/csv';

const router = Router();

router.get('/:id/records', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const records = db.prepare(
      'SELECT * FROM records WHERE user_id = ? ORDER BY recorded_at DESC LIMIT 30'
    ).all(req.params.id);
    return res.json(records);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch records';
    return res.status(500).json({ error: message });
  }
});

router.post('/:id/records', (req: Request, res: Response) => {
  const { id } = req.params;
  const { value_a, value_b, value_c, value_d, memo } = req.body as {
    value_a?: number;
    value_b?: number;
    value_c?: number;
    value_d?: number;
    memo?: string;
  };

  if (value_a == null && value_b == null && value_c == null && value_d == null && !memo) {
    return res.status(400).json({ error: 'At least one record field is required' });
  }

  try {
    const db = getDb();
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const result = db.prepare(
      'INSERT INTO records (user_id, value_a, value_b, value_c, value_d, memo) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(id, value_a ?? null, value_b ?? null, value_c ?? null, value_d ?? null, memo ?? null);

    const record = db.prepare('SELECT * FROM records WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json(record);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save record';
    return res.status(500).json({ error: message });
  }
});

router.get('/:id/records/export', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const { id } = req.params;
    const { from, to } = req.query as { from?: string; to?: string };

    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const map = db.prepare(
      'SELECT display_name, workspace_id FROM user_id_map WHERE pseudo_id = ?'
    ).get(id) as { display_name: string; workspace_id: string } | undefined;

    let sql = 'SELECT * FROM records WHERE user_id = ?';
    const params: unknown[] = [id];
    if (from) { sql += ' AND recorded_at >= ?'; params.push(from); }
    if (to)   { sql += ' AND recorded_at <= ?'; params.push(to); }
    sql += ' ORDER BY recorded_at DESC';

    const records = db.prepare(sql).all(...params) as Record<string, unknown>[];
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const csv = buildCSV([
      ['recorded_at', 'user_id', 'display_name', 'workspace_id', 'value_a', 'value_b', 'value_c', 'value_d', 'memo'],
      ...records.map(r => [
        r.recorded_at, r.user_id, map?.display_name ?? '', map?.workspace_id ?? '',
        r.value_a, r.value_b, r.value_c, r.value_d, r.memo,
      ])
    ]);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="records_${id}_${today}.csv"`);
    return res.send(csv);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Export failed';
    return res.status(500).json({ error: message });
  }
});

export default router;
