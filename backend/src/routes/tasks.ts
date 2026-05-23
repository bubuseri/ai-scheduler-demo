import { Router, Request, Response } from 'express';
import { getDb } from '../db/index';

const router = Router();

router.post('/:id/tasks', (req: Request, res: Response) => {
  const { id } = req.params;
  const { task_id, task_name } = req.body as { task_id?: number; task_name?: string };

  if (task_id == null || !task_name) {
    return res.status(400).json({ error: 'task_id and task_name are required' });
  }

  try {
    const db = getDb();
    const user = db.prepare('SELECT id FROM users WHERE id = ?').get(id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const result = db.prepare(
      'INSERT INTO task_logs (user_id, task_id, task_name) VALUES (?, ?, ?)'
    ).run(id, task_id, task_name);

    const log = db.prepare('SELECT * FROM task_logs WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json(log);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to log task';
    return res.status(500).json({ error: message });
  }
});

router.get('/:id/tasks', (req: Request, res: Response) => {
  const { id } = req.params;
  const today = new Date().toISOString().slice(0, 10);
  const date = (req.query.date as string | undefined) ?? today;

  try {
    const db = getDb();
    const logs = db.prepare(
      "SELECT * FROM task_logs WHERE user_id = ? AND date(logged_at) = ? ORDER BY logged_at ASC"
    ).all(id, date);
    return res.json(logs);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch task logs';
    return res.status(500).json({ error: message });
  }
});

export default router;
