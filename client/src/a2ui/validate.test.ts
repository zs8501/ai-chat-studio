import { describe, expect, it } from 'vitest';
import { applyA2UIMessages } from './apply';
import { extractA2UIFromMarkdown } from './parse';
import { sanitizeA2UIMessages } from './validate';

describe('A2UI sanitize / apply', () => {
  it('丢弃不在白名单的组件类型（安全边界）', () => {
    const messages = sanitizeA2UIMessages([
      { type: 'createSurface', surfaceId: 's1', root: 'root' },
      {
        type: 'updateComponents',
        surfaceId: 's1',
        components: [
          { id: 'root', type: 'Text', props: { text: 'ok' } },
          { id: 'evil', type: 'Script', props: { code: 'alert(1)' } },
          { id: 'html', type: 'RawHTML', props: { html: '<img onerror=alert(1)>' } },
        ],
      },
    ]);

    const surface = applyA2UIMessages(undefined, messages);
    expect(surface?.components.root?.type).toBe('Text');
    expect(surface?.components.evil).toBeUndefined();
    expect(surface?.components.html).toBeUndefined();
  });

  it('支持增量 updateComponents', () => {
    let surface = applyA2UIMessages(undefined, [
      { type: 'createSurface', surfaceId: 's1', root: 'a' },
      { type: 'updateComponents', surfaceId: 's1', components: [{ id: 'a', type: 'Text', props: { text: '1' } }] },
    ]);
    surface = applyA2UIMessages(surface, [
      { type: 'updateComponents', surfaceId: 's1', components: [{ id: 'a', type: 'Text', props: { text: '2' } }] },
    ]);
    expect(surface?.components.a?.props?.text).toBe('2');
  });

  it('从 Markdown ```a2ui 代码块提取界面', () => {
    const md = `说明文字

\`\`\`a2ui
[
  { "type": "createSurface", "surfaceId": "inline", "root": "t1" },
  { "type": "updateComponents", "surfaceId": "inline", "components": [
    { "id": "t1", "type": "Text", "props": { "text": "hello", "weight": "bold" } }
  ]}
]
\`\`\`
`;
    const surface = extractA2UIFromMarkdown(md);
    expect(surface?.surfaceId).toBe('inline');
    expect(surface?.components.t1?.props?.text).toBe('hello');
  });
});
