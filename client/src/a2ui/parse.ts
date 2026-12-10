import { applyA2UIMessages } from './apply';
import type { A2UISurface } from './types';

const FENCE = /```a2ui\s*([\s\S]*?)```/gi;

/** 从 Markdown 中提取 ```a2ui 代码块（兼容模型在正文里输出声明式 UI） */
export function extractA2UIFromMarkdown(markdown: string, previous?: A2UISurface): A2UISurface | undefined {
  let surface = previous;
  for (const match of markdown.matchAll(FENCE)) {
    try {
      const parsed = JSON.parse(match[1].trim()) as unknown;
      surface = applyA2UIMessages(surface, parsed);
    } catch {
      // 流式过程中代码块可能尚未闭合/JSON 不完整，忽略即可
    }
  }
  return surface;
}
