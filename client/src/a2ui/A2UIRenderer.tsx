import { Markdown } from '../components/Markdown';
import type { A2UIComponent, A2UISurface } from './types';

interface Props {
  surface: A2UISurface;
  disabled?: boolean;
  onAction?: (action: string, payload?: Record<string, unknown>) => void;
}

function str(props: Record<string, unknown> | undefined, key: string, fallback = '') {
  const v = props?.[key];
  return typeof v === 'string' ? v : fallback;
}

function Node({
  id,
  surface,
  disabled,
  onAction,
}: {
  id: string;
  surface: A2UISurface;
  disabled?: boolean;
  onAction?: Props['onAction'];
}) {
  const node = surface.components[id];
  if (!node) return null;

  const kids = (node.children ?? []).map((cid) => (
    <Node key={cid} id={cid} surface={surface} disabled={disabled} onAction={onAction} />
  ));

  switch (node.type) {
    case 'Text': {
      const size = str(node.props, 'size', 'md');
      const weight = str(node.props, 'weight', 'normal');
      return (
        <div className={`a2ui-text a2ui-text-${size} ${weight === 'bold' ? 'a2ui-text-bold' : ''}`}>
          {str(node.props, 'text')}
        </div>
      );
    }
    case 'Markdown':
      return (
        <div className="a2ui-markdown">
          <Markdown content={str(node.props, 'text')} />
        </div>
      );
    case 'Badge':
      return <span className={`a2ui-badge a2ui-badge-${str(node.props, 'tone', 'default')}`}>{str(node.props, 'text')}</span>;
    case 'Metric':
      return (
        <div className="a2ui-metric">
          <div className="a2ui-metric-value">{str(node.props, 'value')}</div>
          <div className="a2ui-metric-label">{str(node.props, 'label')}</div>
        </div>
      );
    case 'Divider':
      return <hr className="a2ui-divider" />;
    case 'Button': {
      const action = str(node.props, 'action');
      const variant = str(node.props, 'variant', 'primary');
      return (
        <button
          type="button"
          className={`a2ui-btn a2ui-btn-${variant}`}
          disabled={disabled}
          onClick={() => onAction?.(action, { componentId: node.id, ...(node.props ?? {}) })}
        >
          {str(node.props, 'label', '按钮')}
        </button>
      );
    }
    case 'Field':
      return (
        <label className="a2ui-field">
          <span>{str(node.props, 'label')}</span>
          <input
            className="a2ui-input"
            defaultValue={str(node.props, 'value')}
            placeholder={str(node.props, 'placeholder')}
            readOnly
          />
        </label>
      );
    case 'List':
      return <ul className="a2ui-list">{kids}</ul>;
    case 'ListItem':
      return <li className="a2ui-list-item">{str(node.props, 'text') || kids}</li>;
    case 'Card':
      return (
        <section className="a2ui-card">
          {str(node.props, 'title') && <header className="a2ui-card-title">{str(node.props, 'title')}</header>}
          <div className="a2ui-card-body">{kids}</div>
        </section>
      );
    case 'Row':
      return <div className="a2ui-row">{kids}</div>;
    case 'Column':
      return <div className="a2ui-column">{kids}</div>;
    default:
      return null;
  }
}

export function A2UIRenderer({ surface, disabled, onAction }: Props) {
  return (
    <div className="a2ui-surface" data-surface={surface.surfaceId}>
      <div className="a2ui-surface-tag">GenUI · A2UI</div>
      <Node id={surface.root} surface={surface} disabled={disabled} onAction={onAction} />
    </div>
  );
}

export type { A2UIComponent };
