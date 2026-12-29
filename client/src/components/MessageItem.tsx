import { memo, useState } from 'react';
import { A2UIRenderer } from '../a2ui/A2UIRenderer';
import { requireAuth } from '../lib/requireAuth';
import { copyText } from '../lib/utils';
import { useChatStore } from '../store/chat';
import type { Message } from '../types';
import { Markdown } from './Markdown';

interface Props {
  message: Message;
  canRegenerate: boolean;
}

/** 展示用：去掉正文中的 a2ui 代码块，避免与下方动态界面重复 */
function stripA2UIFences(content: string) {
  return content.replace(/```a2ui[\s\S]*?```/gi, '').trim();
}

function textProp(payload: Record<string, unknown> | undefined, key: string) {
  const value = payload?.[key];
  return typeof value === 'string' ? value.trim() : '';
}

/** memo：流式输出时只有正在生成的那条消息会重新渲染 */
export const MessageItem = memo(function MessageItem({ message, canRegenerate }: Props) {
  const [copied, setCopied] = useState(false);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const isUser = message.role === 'user';
  const streaming = message.status === 'streaming';
  const thinking = streaming && !message.content;
  const visibleContent = isUser ? message.content : stripA2UIFences(message.content);

  const handleCopy = async () => {
    await copyText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleA2UIAction = (action: string, payload?: Record<string, unknown>) => {
    if (useChatStore.getState().isStreaming) return;

    if (action === 'open_a2ui_docs') {
      window.open(
        'https://developers.googleblog.com/introducing-a2ui-an-open-project-for-agent-driven-interfaces/',
        '_blank',
        'noopener,noreferrer',
      );
      return;
    }

    const url = textProp(payload, 'url');
    if (action === 'open_url' && url.startsWith('https://')) {
      window.open(url, '_blank', 'noopener,noreferrer');
      return;
    }

    const prompt =
      textProp(payload, 'prompt') ||
      textProp(payload, 'message') ||
      (action === 'suggest_prompt' ? '再用 GenUI 生成一个前端面试复习清单界面' : textProp(payload, 'label'));
    if (!prompt) return;

    if (!requireAuth()) return;
    void useChatStore.getState().send(prompt);
  };

  return (
    <div className={`message ${isUser ? 'message-user' : 'message-assistant'}`}>
      <div className="avatar">{isUser ? '我' : 'AI'}</div>
      <div className="message-body">
        {message.reasoning && (
          <details className="reasoning" open={thinking}>
            <summary>{thinking ? '思考中…' : '已深度思考'}</summary>
            <div className="reasoning-content">{message.reasoning}</div>
          </details>
        )}

        <div className="bubble">
          {isUser ? (
            <div className="plain-text">{message.content}</div>
          ) : visibleContent ? (
            <Markdown content={visibleContent} />
          ) : (
            thinking && !message.reasoning && <span className="typing"><i /><i /><i /></span>
          )}
          {streaming && message.content && <span className="cursor" />}
        </div>

        {!isUser && message.ui && (
          <A2UIRenderer surface={message.ui} disabled={isStreaming} onAction={handleA2UIAction} />
        )}

        {message.status === 'error' && <div className="message-error">⚠️ {message.error}</div>}
        {message.status === 'stopped' && <div className="message-hint">已停止生成</div>}

        {!isUser && !streaming && (
          <div className="message-actions">
            {message.content && (
              <button className="text-btn" onClick={handleCopy}>
                {copied ? '已复制' : '复制'}
              </button>
            )}
            {canRegenerate && (
              <button
                className="text-btn"
                onClick={() => {
                  if (!requireAuth()) return;
                  void useChatStore.getState().regenerate();
                }}
              >
                重新生成
              </button>
            )}
            {message.usage && (
              <span className="usage">
                tokens：{message.usage.prompt} + {message.usage.completion}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
});
