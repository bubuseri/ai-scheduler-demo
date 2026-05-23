import { Router, Request, Response } from 'express';
import { getDb, getNextUserId } from '../db/index';

const router = Router();

const USER_QUERY = `
  SELECT
    u.id,
    u.age,
    u.gender,
    u.category,
    u.status,
    u.progress,
    u.notes,
    u.created_at,
    m.display_name,
    m.workspace_id,
    m.joined_date
  FROM users u
  LEFT JOIN user_id_map m ON m.pseudo_id = u.id
`;

router.get('/', (_req: Request, res: Response) => {
  try {
    const db = getDb();
    const rows = db.prepare(USER_QUERY + 'ORDER BY u.created_at DESC').all();
    res.json(rows);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch users';
    res.status(500).json({ error: message });
  }
});

router.post('/', (req: Request, res: Response) => {
  const { display_name, date_of_birth, workspace_id, joined_date, category, gender, age, notes } = req.body as {
    display_name?: string;
    date_of_birth?: string;
    workspace_id?: string;
    joined_date?: string;
    category?: string;
    gender?: string;
    age?: number;
    notes?: string;
  };

  if (!display_name || !date_of_birth || !workspace_id || !joined_date || !category) {
    return res.status(400).json({ error: 'display_name, date_of_birth, workspace_id, joined_date, and category are required' });
  }

  try {
    const db = getDb();
    const userId = getNextUserId();

    db.prepare(
      'INSERT INTO users (id, age, gender, category, status, progress, notes) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(userId, age ?? 0, gender ?? 'unspecified', category, 'active', '0', notes ?? null);

    db.prepare(
      'INSERT INTO user_id_map (pseudo_id, display_name, date_of_birth, workspace_id, joined_date) VALUES (?, ?, ?, ?, ?)'
    ).run(userId, display_name, date_of_birth, workspace_id, joined_date);

    const newUser = db.prepare(USER_QUERY + 'WHERE u.id = ?').get(userId);
    return res.status(201).json(newUser);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create user';
    return res.status(500).json({ error: message });
  }
});

router.get('/:id', (req: Request, res: Response) => {
  try {
    const db = getDb();
    const user = db.prepare(USER_QUERY + 'WHERE u.id = ?').get(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    return res.json(user);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to fetch user';
    return res.status(500).json({ error: message });
  }
});

export default router;
