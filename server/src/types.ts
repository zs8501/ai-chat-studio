export type Role = 'system' | 'user' | 'assistant';

export interface ChatMessage {
  role: Role;
  content: string;
}

export interface ChatParams {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
}

export type A2UIComponentType =
  | 'Text'
  | 'Markdown'
  | 'Button'
  | 'Card'
  | 'List'
  | 'ListItem'
  | 'Field'
  | 'Metric'
  | 'Badge'
  | 'Row'
  | 'Column'
  | 'Divider';

export interface A2UIComponent {
  id: string;
  type: A2UIComponentType;
  props?: Record<string, unknown>;
  children?: string[];
}

export type A2UIMessage =
  | { type: 'createSurface'; surfaceId: string; root: string }
  | { type: 'updateComponents'; surfaceId: string; components: A2UIComponent[] }
  | { type: 'updateDataModel'; surfaceId: string; data: Record<string, unknown> }
  | { type: 'deleteSurface'; surfaceId: string };

/** 服务端推给前端的统一事件格式，屏蔽不同模型厂商的差异 */
export type StreamEvent =
  | { type: 'reasoning'; content: string }
  | { type: 'content'; content: string }
  | { type: 'ui'; messages: A2UIMessage[] }
  | { type: 'usage'; usage: { prompt: number; completion: number } }
  | { type: 'done' }
  | { type: 'error'; message: string };
