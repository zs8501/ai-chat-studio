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
}

const FALLBACK_INFO: ServerInfo = {
  mock: true,
  models: ['deepseek-chat', 'deepseek-reasoner'],
};

function shouldUseMock(res: Response) {
  if (!res.ok || !res.body) return true;
  const ct = res.headers.get('content-type') || '';
  // 静态站常把 /api/* 重写成 index.html
  if (ct.includes('text/html')) return true;
  return false;
}

export async function fetchServerInfo(): Promise<ServerInfo> {
  try {
    const res = await fetch('/api/health', { signal: AbortSignal.timeout(4000) });
    if (shouldUseMock(res)) return FALLBACK_INFO;
    return res.json();
  } catch {
    return FALLBACK_INFO;
  }
}

export async function streamChat(
  body: ChatRequest,
  { signal, onEvent }: { signal: AbortSignal; onEvent: (event: StreamEvent) => void },
) {
  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });

    if (shouldUseMock(res)) {
      await mockStreamChat(body, { signal, onEvent });
      return;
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
    const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.feed(value);
    }
  } catch (err) {
    if (signal.aborted) throw err;
    // 模型接口的业务错误（如余额不足）要原样展示。只有连不上 API 时才用前端 Mock。
    if (err instanceof Error && err.message !== 'INVALID_SSE') throw err;
    await mockStreamChat(body, { signal, onEvent });
  }
}
