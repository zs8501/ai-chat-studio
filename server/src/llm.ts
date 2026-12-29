import { config } from './config.js';
import { readSSE } from './sse.js';
import type { ChatParams, StreamEvent } from './types.js';

interface ChatCompletionChunk {
  choices?: { delta?: { content?: string | null; reasoning_content?: string | null } }[];
  usage?: { prompt_tokens: number; completion_tokens: number } | null;
}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string | null; reasoning_content?: string | null } }[];
  usage?: { prompt_tokens: number; completion_tokens: number } | null;
}

function cleanModelText(text: string | null | undefined): string {
  if (!text) return '';
  return text.replace(/<ds_safety>[\s\S]*?<\/ds_safety>/gi, '');
}

async function* streamCompletion(params: ChatParams, signal: AbortSignal): AsyncGenerator<StreamEvent> {
  const response = await fetch(`${config.baseURL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: params.temperature,
      stream: true,
      stream_options: { include_usage: true },
    }),
    signal,
  });

  console.log('[llm] stream status', response.status);
  if (!response.ok || !response.body) {
    const text = await response.text().catch(() => '');
    throw new Error(`模型接口返回错误 ${response.status}：${text.slice(0, 300)}`);
  }

  for await (const data of readSSE(response.body)) {
    if (data === '[DONE]') return;

    const chunk = JSON.parse(data) as ChatCompletionChunk;
    const delta = chunk.choices?.[0]?.delta;
    const reasoning = cleanModelText(delta?.reasoning_content);
    const content = cleanModelText(delta?.content);
    if (reasoning) yield { type: 'reasoning', content: reasoning };
    if (content) yield { type: 'content', content };
    if (chunk.usage) {
      yield {
        type: 'usage',
        usage: { prompt: chunk.usage.prompt_tokens, completion: chunk.usage.completion_tokens },
      };
    }
  }
}

async function* completeOnce(params: ChatParams, signal: AbortSignal): AsyncGenerator<StreamEvent> {
  const response = await fetch(`${config.baseURL}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: params.temperature,
      stream: false,
    }),
    signal,
  });

  console.log('[llm] complete status', response.status);
  const text = await response.text();
  if (!response.ok) {
    throw new Error(`模型接口返回错误 ${response.status}：${text.slice(0, 300)}`);
  }

  const data = JSON.parse(text) as ChatCompletionResponse;
  const message = data.choices?.[0]?.message;
  const reasoning = cleanModelText(message?.reasoning_content).trim();
  const content = cleanModelText(message?.content).trim();
  if (reasoning) yield { type: 'reasoning', content: reasoning };
  if (content) yield { type: 'content', content };
  if (data.usage) {
    yield {
      type: 'usage',
      usage: { prompt: data.usage.prompt_tokens, completion: data.usage.completion_tokens },
    };
  }
}

/** 调用 OpenAI 兼容接口（DeepSeek / 通义千问 / OpenAI 等），并转换为统一事件流 */
export async function* llmStream(params: ChatParams, signal: AbortSignal): AsyncGenerator<StreamEvent> {
  console.log('[llm] request', { baseURL: config.baseURL, model: params.model, hasKey: Boolean(config.apiKey) });

  // Vercel 访问部分模型的 SSE 可能一直无响应，超时后改走非流式再转成事件
  if (process.env.VERCEL) {
    yield* completeOnce(params, signal);
    return;
  }

  yield* streamCompletion(params, signal);
}
