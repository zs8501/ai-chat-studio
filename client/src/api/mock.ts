import { buildDemoA2UIMessages } from '../a2ui/demo';
import type { StreamEvent } from '../types';
import type { ChatRequest } from './chat';

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new DOMException('Aborted', 'AbortError'));
      },
      { once: true },
    );
  });
}

function* chunkText(text: string, size: number) {
  const chars = [...text];
  for (let i = 0; i < chars.length; i += size) yield chars.slice(i, i + size).join('');
}

/** 纯前端 Mock：静态部署（如 Vercel 未挂 API）时也能完整演示 */
export async function mockStreamChat(
  body: ChatRequest,
  { signal, onEvent }: { signal: AbortSignal; onEvent: (event: StreamEvent) => void },
) {
  const question = [...body.messages].reverse().find((m) => m.role === 'user')?.content ?? '';

  if (body.model.includes('reasoner')) {
    const reasoning = '当前为前端 Mock 演示模式。先梳理问题要点，再给出结构化回答，并按需下发 A2UI 声明式界面。';
    for (const piece of chunkText(reasoning, 3)) {
      await sleep(12, signal);
      onEvent({ type: 'reasoning', content: piece });
    }
  }

  const answer = `> 当前为 **前端 Mock 演示模式**（静态部署，未连接后端 API）。

你的问题是：「${question.slice(0, 100)}」

### GenUI / A2UI

本项目实现了精简版 **A2UI** 协议：Agent 下发声明式 JSON 组件树，前端按**白名单**渲染（不执行模型生成的代码）。下方卡片即由 \`ui\` SSE 事件驱动。

也可在 Markdown 中嵌入：

\`\`\`a2ui
[
  { "type": "createSurface", "surfaceId": "inline", "root": "t1" },
  { "type": "updateComponents", "surfaceId": "inline", "components": [
    { "id": "t1", "type": "Text", "props": { "text": "来自 Markdown 代码块的 GenUI", "weight": "bold" } }
  ]}
]
\`\`\`

### 本项目技术亮点

| 能力 | 实现方式 |
| --- | --- |
| 流式输出 | SSE + ReadableStream |
| GenUI | A2UI 声明式组件 + 白名单渲染 |
| 中断生成 | AbortController |
| 状态管理 | Zustand + persist |

源码：https://github.com/zs8501/ai-chat-studio
`;

  for (const piece of chunkText(answer, 4)) {
    await sleep(10, signal);
    onEvent({ type: 'content', content: piece });
  }

  // Mock 默认附带 GenUI 面板，便于演示 A2UI 声明式渲染
  onEvent({ type: 'ui', messages: buildDemoA2UIMessages(question) });

  onEvent({ type: 'usage', usage: { prompt: question.length, completion: answer.length } });
  onEvent({ type: 'done' });
}
