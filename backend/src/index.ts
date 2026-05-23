import * as dotenv from 'dotenv';
import * as path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import express from 'express';
import cors from 'cors';
import chatRouter from './routes/chat';
import usersRouter from './routes/users';
import recordsRouter from './routes/records';
import tasksRouter from './routes/tasks';
import exportRouter from './routes/export';
import { authMiddleware } from './middleware/authMiddleware';

const app = express();

app.use(cors({ origin: '*' }));
app.use(express.json());

// Serve frontend directly from Express (no separate static server needed)
app.use(express.static(path.resolve(__dirname, '../../frontend')));
app.get('/', (_req, res) => {
  res.sendFile(path.resolve(__dirname, '../../frontend/index.html'));
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// All /api routes require auth
app.use('/api', authMiddleware);

app.use('/api/chat', chatRouter);
app.use('/api/users', usersRouter);
app.use('/api/users', recordsRouter);
app.use('/api/users', tasksRouter);
app.use('/api/export', exportRouter);

const PORT = Number(process.env.PORT ?? 3000);
app.listen(PORT, () => {
  console.log(`AI Scheduler Demo server started on port ${PORT}`);
});
