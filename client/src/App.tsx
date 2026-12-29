import { useEffect, useState } from 'react';
import { fetchServerInfo, type ServerInfo } from './api/chat';
import { AuthScreen } from './components/AuthScreen';
import { ChatView } from './components/ChatView';
import { Sidebar } from './components/Sidebar';
import { useAuthStore } from './store/auth';
import { useChatStore } from './store/chat';

export default function App() {
  const theme = useChatStore((s) => s.theme);
  const ready = useAuthStore((s) => s.ready);
  const bootError = useAuthStore((s) => s.bootError);
  const authOpen = useAuthStore((s) => s.authOpen);
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    fetchServerInfo()
      .then(setServerInfo)
      .catch(() => setServerInfo(null));
    void bootstrap();
  }, [bootstrap]);

  if (!ready) {
    return <div className="auth-page">正在检查登录状态…</div>;
  }

  const setupError =
    bootError ||
    (serverInfo && serverInfo.db === false ? '服务端尚未配置 DATABASE_URL，请先接入 Neon 数据库。' : '');

  return (
    <>
      <div className="app">
        <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} serverInfo={serverInfo} />
        <ChatView models={serverInfo?.models ?? ['deepseek-chat', 'deepseek-reasoner']} onOpenSidebar={() => setSidebarOpen(true)} />
      </div>
      {authOpen && <AuthScreen setupError={setupError} />}
    </>
  );
}
