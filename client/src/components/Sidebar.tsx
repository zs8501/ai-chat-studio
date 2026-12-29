import { useEffect, useMemo, useRef, useState } from 'react';
import type { ServerInfo } from '../api/chat';
import { formatTime } from '../lib/utils';
import { getPreset } from '../presets';
import { useAuthStore } from '../store/auth';
import { useChatStore } from '../store/chat';
import { PasswordDialog } from './PasswordDialog';

interface Props {
  open: boolean;
  onClose: () => void;
  serverInfo: ServerInfo | null;
}

export function Sidebar({ open, onClose, serverInfo }: Props) {
  const conversations = useChatStore((s) => s.conversations);
  const activeId = useChatStore((s) => s.activeId);
  const theme = useChatStore((s) => s.theme);
  const isStreaming = useChatStore((s) => s.isStreaming);
  const { newConversation, selectConversation, deleteConversation, toggleTheme } = useChatStore.getState();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const openAuth = useAuthStore((s) => s.openAuth);
  const [keyword, setKeyword] = useState('');
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => {
    const k = keyword.trim().toLowerCase();
    return k ? conversations.filter((c) => c.title.toLowerCase().includes(k)) : conversations;
  }, [conversations, keyword]);

  useEffect(() => {
    if (!accountOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!accountRef.current?.contains(event.target as Node)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [accountOpen]);

  return (
    <>
      <div className={`sidebar-mask ${open ? 'show' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="logo">✨ AI Chat Studio</div>
          <button
            className="btn btn-primary btn-block"
            disabled={isStreaming}
            onClick={() => {
              newConversation();
              onClose();
            }}
          >
            ＋ 新建对话
          </button>
          <input
            className="search"
            placeholder="搜索会话"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
        </div>

        <ul className="conversation-list">
          {filtered.map((c) => (
            <li
              key={c.id}
              className={`conversation-item ${c.id === activeId ? 'active' : ''}`}
              onClick={() => {
                selectConversation(c.id);
                onClose();
              }}
            >
              <span className="conversation-icon">{getPreset(c.presetId).icon}</span>
              <div className="conversation-meta">
                <div className="conversation-title">{c.title}</div>
                <div className="conversation-time">{formatTime(c.updatedAt)}</div>
              </div>
              <button
                className="icon-btn conversation-delete"
                title="删除"
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`确定删除「${c.title}」吗？`)) deleteConversation(c.id);
                }}
              >
                ✕
              </button>
            </li>
          ))}
          {filtered.length === 0 && <li className="conversation-empty">{keyword ? '没有匹配的会话' : '暂无会话'}</li>}
        </ul>

        <div className="sidebar-footer" ref={accountRef}>
          <button className="account-trigger" type="button" onClick={() => setAccountOpen((v) => !v)}>
            <span className={`status-dot ${serverInfo ? (serverInfo.mock ? 'mock' : 'online') : 'offline'}`} />
            <span className="status-text ellipsis">{user?.email ?? '未登录'}</span>
          </button>
          <button className="icon-btn" title="切换主题" onClick={toggleTheme}>
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          {accountOpen && (
            <div className="account-menu">
              <div className="account-menu-title">{user ? user.email : '账号'}</div>
              {user ? (
                <>
                  <button
                    className="account-menu-item"
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      setPasswordOpen(true);
                    }}
                  >
                    修改密码
                  </button>
                  <button
                    className="account-menu-item"
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      void logout();
                    }}
                  >
                    退出登录
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="account-menu-item"
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      openAuth('login');
                    }}
                  >
                    登录
                  </button>
                  <button
                    className="account-menu-item"
                    type="button"
                    onClick={() => {
                      setAccountOpen(false);
                      openAuth('register');
                    }}
                  >
                    注册
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </aside>
      {passwordOpen && <PasswordDialog onClose={() => setPasswordOpen(false)} />}
    </>
  );
}
