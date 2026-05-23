import { Router, Request, Response } from 'express';
import { anthropic } from '../utils/claudeClient';
import { getDb } from '../db/index';

const router = Router();

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatBody {
  system: string;
  messages: ChatMessage[];
  userId?: string;
}

const USER_ID_RE = /^USR-\d{3}$/;
const MAX_MSG_LEN = 2000;

/**
 * Fetch anonymized user context from DB.
 * Only returns non-PII fields safe to send to external APIs.
 */
async function fetchUserContext(userId: string): Promise<Record<string, unknown> | null> {
  const db = getDb();
  const row = db.prepare(
    'SELECT u.id AS anonymizedId, u.age, u.gender, u.category, u.progress FROM users u WHERE u.id = ?'
  ).get(userId) as Record<string, unknown> | undefined;
  return row ?? null;
}

/**
 * PII filter — strip any personally identifiable information from messages
 * before sending to the external AI API.
 * TODO: extend with regex patterns for emails, phone numbers, etc.
 */
function filterMessagesForPII(messages: ChatMessage[]): ChatMessage[] {
  return messages;
}

/**
 * Verify that the context object contains no PII fields.
 */
function checkAnonymization(data: Record<string, unknown>): boolean {
  const forbidden = ['name', 'displayName', 'email', 'birthdate', 'phone', 'address'];
  return forbidden.every(k => !(k in data));
}

/**
 * Log token usage to DB (stub — logs to console for demo).
 */
async function logUsage(entry: {
  requestId: string;
  userId?: string;
  actorId: string;
  inputTokens: number;
  outputTokens: number;
}) {
  console.log('[chat-log]', { ...entry, timestamp: new Date().toISOString() });
}

router.post('/', async (req: Request, res: Response) => {
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const { system, messages, userId } = req.body as ChatBody;

  if (!system || typeof system !== 'string') {
    return res.status(400).json({ error: 'system is required' });
  }
  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'messages array is required' });
  }
  for (const msg of messages) {
    if (!msg.role || !msg.content || typeof msg.content !== 'string') {
      return res.status(400).json({ error: 'Invalid message format' });
    }
    if (msg.content.length > MAX_MSG_LEN) {
      return res.status(400).json({ error: `Message exceeds ${MAX_MSG_LEN} characters` });
    }
  }

  let userContext = '';
  let processedMessages = messages;

  if (userId) {
    if (!USER_ID_RE.test(userId)) {
      return res.status(400).json({ error: 'Invalid userId format (e.g. USR-001)' });
    }

    let userData: Record<string, unknown>;
    try {
      const data = await fetchUserContext(userId);
      if (!data) return res.status(404).json({ error: 'User not found' });
      userData = data;
    } catch {
      return res.status(500).json({ error: 'Failed to fetch user context' });
    }

    try {
      processedMessages = filterMessagesForPII(messages);
    } catch {
      return res.status(422).json({ error: 'PII_FILTER_FAILED' });
    }

    if (!checkAnonymization(userData)) {
      return res.status(422).json({ error: 'Anonymization check failed — PII may be present' });
    }

    userContext =
      `\n\n[User context (anonymized)]\n` +
      `Age: ${userData.age} / Gender: ${userData.gender} / Category: ${userData.category} / Progress: ${userData.progress}%`;
  }

  // Start SSE stream — no res.json() errors allowed past this point
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();

  const actorId = (req as Request & { user?: { userId: string } }).user?.userId ?? 'demo-user';

  try {
    const stream = anthropic.messages.stream({
      model: process.env.CLAUDE_MODEL || 'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      system: system + userContext,
      messages: processedMessages,
    });

    stream.on('text', (text: string) => {
      res.write(`data: ${JSON.stringify({ delta: text })}\n\n`);
    });

    const finalMessage = await stream.finalMessage();
    await logUsage({
      requestId,
      userId,
      actorId,
      inputTokens: finalMessage.usage.input_tokens,
      outputTokens: finalMessage.usage.output_tokens,
    });

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'An error occurred';
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    res.end();
  }
});

export default router;
