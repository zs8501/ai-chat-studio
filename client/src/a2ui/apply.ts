import type { A2UIMessage, A2UISurface } from './types';
import { sanitizeA2UIMessages } from './validate';

export function applyA2UIMessages(surface: A2UISurface | undefined, raw: unknown): A2UISurface | undefined {
  const messages = sanitizeA2UIMessages(raw);
  let current = surface;

  for (const msg of messages) {
    switch (msg.type) {
      case 'createSurface':
        current = {
          surfaceId: msg.surfaceId,
          root: msg.root,
          components: current?.surfaceId === msg.surfaceId ? current.components : {},
          data: current?.surfaceId === msg.surfaceId ? current.data : {},
        };
        break;
      case 'updateComponents': {
        if (!current || current.surfaceId !== msg.surfaceId) {
          current = { surfaceId: msg.surfaceId, root: msg.components[0]?.id ?? 'root', components: {}, data: {} };
        }
        const components = { ...current.components };
        for (const c of msg.components) components[c.id] = c;
        current = { ...current, components };
        break;
      }
      case 'updateDataModel':
        if (!current || current.surfaceId !== msg.surfaceId) break;
        current = { ...current, data: { ...current.data, ...msg.data } };
        break;
      case 'deleteSurface':
        if (current?.surfaceId === msg.surfaceId) current = undefined;
        break;
    }
  }

  return current;
}
