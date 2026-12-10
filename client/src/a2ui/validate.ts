import { A2UI_COMPONENT_TYPES, type A2UIComponent, type A2UIMessage } from './types';

const ALLOWED = new Set<string>(A2UI_COMPONENT_TYPES);

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function sanitizeComponent(raw: unknown): A2UIComponent | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === 'string' ? raw.id : '';
  const type = typeof raw.type === 'string' ? raw.type : '';
  if (!id || !ALLOWED.has(type)) return null;

  const children = Array.isArray(raw.children)
    ? raw.children.filter((c): c is string => typeof c === 'string')
    : undefined;

  return {
    id,
    type: type as A2UIComponent['type'],
    props: isRecord(raw.props) ? raw.props : undefined,
    children,
  };
}

/** 过滤未知组件类型，拒绝可执行字段，保证只渲染白名单组件 */
export function sanitizeA2UIMessages(input: unknown): A2UIMessage[] {
  if (!Array.isArray(input)) return [];

  const out: A2UIMessage[] = [];
  for (const item of input) {
    if (!isRecord(item) || typeof item.type !== 'string') continue;

    switch (item.type) {
      case 'createSurface': {
        if (typeof item.surfaceId === 'string' && typeof item.root === 'string') {
          out.push({ type: 'createSurface', surfaceId: item.surfaceId, root: item.root });
        }
        break;
      }
      case 'updateComponents': {
        if (typeof item.surfaceId !== 'string' || !Array.isArray(item.components)) break;
        const components = item.components.map(sanitizeComponent).filter(Boolean) as A2UIComponent[];
        if (components.length) out.push({ type: 'updateComponents', surfaceId: item.surfaceId, components });
        break;
      }
      case 'updateDataModel': {
        if (typeof item.surfaceId === 'string' && isRecord(item.data)) {
          out.push({ type: 'updateDataModel', surfaceId: item.surfaceId, data: item.data });
        }
        break;
      }
      case 'deleteSurface': {
        if (typeof item.surfaceId === 'string') out.push({ type: 'deleteSurface', surfaceId: item.surfaceId });
        break;
      }
      default:
        break;
    }
  }
  return out;
}
