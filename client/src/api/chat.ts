import { createSSEParser } from '../lib/sse';
import type { Role, StreamEvent } from '../types';
import { mockStreamChat } from './mock';

export interface ChatRequest {
  model: string;
  messages: { role: Role; content: string }[];
  temperature?: number;
  /** 前端附加元数据（如 presetId），服务端可忽略 */
  meta?: { presetId?: string };
}

export interface ServerInfo {
  mock: boolean;
  models: string[];
  db?: boolean;
  auth?: boolean;
}

const FALLBACK_INFO: ServerInfo = {
  mock: true,
  models: ['deepseek-chat', 'deepseek-reasoner'],
  db: false,
  auth: true,
};

function shouldUseMock(res: Response) {
  if (!res.ok || !res.body) return false;
  const ct = res.headers.get('content-type') || '';
  // 静态站常把 /api/* 重写成 index.html
  if (ct.includes('text/html')) return true;
  return false;
}

export async function fetchServerInfo(): Promise<ServerInfo> {
  try {
    const res = await fetch('/api/health', { credentials: 'include', signal: AbortSignal.timeout(4000) });
    if (!res.ok) return FALLBACK_INFO;
    const ct = res.headers.get('content-type') || '';
    if (ct.includes('text/html')) return FALLBACK_INFO;
    return res.json();
  } catch {
    return FALLBACK_INFO;
  }
}

async function readError(res: Response) {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error || `请求失败（${res.status}）`;
  } catch {
    return `请求失败（${res.status}）`;
  }
}

export async function streamChat(
  body: ChatRequest,
  { signal, onEvent }: { signal: AbortSignal; onEvent: (event: StreamEvent) => void },
) {
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });

    if (shouldUseMock(res)) {
      await mockStreamChat(body, { signal, onEvent });
      return;
    }

    if (!res.ok || !res.body) {
      throw new Error(await readError(res));
    }

    const parser = createSSEParser((data) => {
      let event: StreamEvent;
      try {
        event = JSON.parse(data) as StreamEvent;
      } catch {
        throw new Error('INVALID_SSE');
      }
      onEvent(event);
    });
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.feed(value);
    }
  } catch (err) {
    if (signal.aborted) throw err;
    // 业务错误原样抛出；只有连不上 API 时才走前端 Mock
    if (err instanceof Error && err.message !== 'INVALID_SSE' && err.name !== 'TypeError') throw err;
    await mockStreamChat(body, { signal, onEvent });
  }
}
