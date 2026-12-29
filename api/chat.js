export const config = {
  runtime: 'nodejs',
  maxDuration: 300,
};

import { hasDatabase } from '../server/dist/db.js';
import { getUserBySession, SESSION_COOKIE } from '../server/dist/session.js';
import { config as appConfig } from '../server/dist/config.js';
import { llmStream } from '../server/dist/llm.js';
import { mockStream } from '../server/dist/mock.js';

const ROLES = new Set(['system', 'user', 'assistant']);
const MAX_TOTAL_CHARS = 60_000;

function readCookie(header, name) {
  if (!header) return '';
  for (const part of header.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}

function parseParams(body) {
  const { model, messages, temperature } = body ?? {};

  if (typeof model !== 'string' || !appConfig.models.includes(model)) return '不支持的模型';
  if (!Array.isArray(messages) || messages.length === 0) return 'messages 不能为空';

  const valid = messages.every((m) => m && ROLES.has(m.role) && typeof m.content === 'string');
  if (!valid) return 'messages 格式错误';

  const total = messages.reduce((sum, m) => sum + m.content.length, 0);
  if (total > MAX_TOTAL_CHARS) return '上下文过长，请新建会话';

  if (temperature !== undefined && (typeof temperature !== 'number' || temperature < 0 || temperature > 2)) {
    return 'temperature 取值范围为 0 ~ 2';
  }

  return { model, messages, temperature };
}

function sseEncode(event) {
  return `data: ${JSON.stringify(event)}\n\n`;
}

/** Vercel 上用 Web Response 流式输出，避免 Express res.write 被平台缓冲后对话卡住 */
export async function POST(request) {
  if (!hasDatabase()) {
    return Response.json({ error: '未配置 DATABASE_URL，请先接入 Neon 数据库' }, { status: 503 });
  }

  try {
    const token = readCookie(request.headers.get('cookie'), SESSION_COOKIE);
    const user = await getUserBySession(token);
    if (!user) {
      return Response.json({ error: '请先登录' }, { status: 401 });
    }
  } catch (err) {
    console.error('[chat/auth]', err);
    return Response.json({ error: '登录校验失败' }, { status: 500 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: '请求体不是合法 JSON' }, { status: 400 });
  }

  const params = parseParams(body);
  if (typeof params === 'string') {
    return Response.json({ error: params }, { status: 400 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const signal = request.signal;
      const send = (event) => controller.enqueue(encoder.encode(sseEncode(event)));

      try {
        controller.enqueue(encoder.encode(': connected\n\n'));
        const timeout = AbortSignal.timeout(50_000);
        const streamSignal = AbortSignal.any([signal, timeout]);
        console.log('[chat] start', { mock: appConfig.mock, model: params.model });
        const source = appConfig.mock ? mockStream(params, streamSignal) : llmStream(params, streamSignal);
        for await (const event of source) send(event);
        send({ type: 'done' });
        controller.close();
      } catch (err) {
        if (!signal.aborted) {
          console.error('[chat]', err);
          const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
          send({ type: 'error', message: timedOut ? '模型响应超时，请稍后重试' : err instanceof Error ? err.message : '未知错误' });
        }
        try {
          controller.close();
        } catch {
          // ignore
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
