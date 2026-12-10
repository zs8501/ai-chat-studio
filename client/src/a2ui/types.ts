/** A2UI（Agent-to-UI）精简协议：Agent 只下发声明式 JSON，前端白名单渲染 */

export const A2UI_COMPONENT_TYPES = [
  'Text',
  'Markdown',
  'Button',
  'Card',
  'List',
  'ListItem',
  'Field',
  'Metric',
  'Badge',
  'Row',
  'Column',
  'Divider',
] as const;

export type A2UIComponentType = (typeof A2UI_COMPONENT_TYPES)[number];

export interface A2UIComponent {
  id: string;
  type: A2UIComponentType;
  props?: Record<string, unknown>;
  /** 子组件 id 列表（扁平组件图，便于 LLM 增量生成） */
  children?: string[];
}

export type A2UIMessage =
  | { type: 'createSurface'; surfaceId: string; root: string }
  | { type: 'updateComponents'; surfaceId: string; components: A2UIComponent[] }
  | { type: 'updateDataModel'; surfaceId: string; data: Record<string, unknown> }
  | { type: 'deleteSurface'; surfaceId: string };

export interface A2UISurface {
  surfaceId: string;
  root: string;
  components: Record<string, A2UIComponent>;
  data: Record<string, unknown>;
}
