import type { A2UIMessage } from './types';

/** Mock / 演示用的 GenUI 面板：Agent 下发声明式组件树 */
export function buildDemoA2UIMessages(question: string): A2UIMessage[] {
  const q = question.trim() || '未命名问题';
  const short = q.length > 36 ? `${q.slice(0, 36)}…` : q;

  return [
    { type: 'createSurface', surfaceId: 'demo', root: 'root' },
    {
      type: 'updateComponents',
      surfaceId: 'demo',
      components: [
        { id: 'root', type: 'Column', children: ['header', 'metrics', 'divider', 'card', 'actions'] },
        {
          id: 'header',
          type: 'Row',
          children: ['title', 'badge'],
          props: { gap: 8, align: 'center' },
        },
        { id: 'title', type: 'Text', props: { text: 'GenUI · A2UI 动态界面', weight: 'bold', size: 'lg' } },
        { id: 'badge', type: 'Badge', props: { text: '声明式', tone: 'primary' } },
        {
          id: 'metrics',
          type: 'Row',
          children: ['m1', 'm2', 'm3'],
          props: { gap: 8 },
        },
        { id: 'm1', type: 'Metric', props: { label: '协议', value: 'A2UI' } },
        { id: 'm2', type: 'Metric', props: { label: '渲染', value: '白名单' } },
        { id: 'm3', type: 'Metric', props: { label: '安全', value: '无执行码' } },
        { id: 'divider', type: 'Divider' },
        {
          id: 'card',
          type: 'Card',
          children: ['cardTitle', 'cardBody', 'list'],
          props: { title: '针对你的问题生成的界面' },
        },
        { id: 'cardTitle', type: 'Text', props: { text: short, weight: 'bold' } },
        {
          id: 'cardBody',
          type: 'Markdown',
          props: {
            text: 'Agent 只下发 **JSON 组件描述**，前端用本地 React 组件渲染（GenUI）。未知组件会被校验层丢弃。',
          },
        },
        {
          id: 'list',
          type: 'List',
          children: ['li1', 'li2', 'li3'],
        },
        { id: 'li1', type: 'ListItem', props: { text: 'createSurface / updateComponents 增量更新' } },
        { id: 'li2', type: 'ListItem', props: { text: '组件白名单：Text / Card / Metric / Button…' } },
        { id: 'li3', type: 'ListItem', props: { text: '不执行模型生成的任意 JS/HTML' } },
        {
          id: 'actions',
          type: 'Row',
          children: ['btnPrimary', 'btnGhost'],
          props: { gap: 8 },
        },
        {
          id: 'btnPrimary',
          type: 'Button',
          props: { label: '了解 A2UI', action: 'open_a2ui_docs', variant: 'primary' },
        },
        {
          id: 'btnGhost',
          type: 'Button',
          props: { label: '换个问题试试', action: 'suggest_prompt', variant: 'ghost' },
        },
      ],
    },
    {
      type: 'updateDataModel',
      surfaceId: 'demo',
      data: { question: q, protocol: 'a2ui-lite', mode: 'genui' },
    },
  ];
}

export function shouldAttachDemoUI(question: string, presetId?: string) {
  if (presetId === 'genui') return true;
  return /genui|a2ui|动态界面|声明式|组件树|生成.?界面/i.test(question);
}
