import { useState, type FormEvent } from 'react';
import { useAuthStore } from '../store/auth';

export function AuthScreen({ setupError }: { setupError?: string }) {
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const closeAuth = useAuthStore((s) => s.closeAuth);
  const authMode = useAuthStore((s) => s.authMode);
  const authHint = useAuthStore((s) => s.authHint);
  const [mode, setMode] = useState<'login' | 'register'>(authMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'register' && password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }
    setPending(true);
    try {
      if (mode === 'login') await login(email, password);
      else await register(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="dialog-mask" onClick={closeAuth}>
      <form className="auth-card dialog-card" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="auth-brand">✨ AI Chat Studio</div>
        <h1>{mode === 'login' ? '登录' : '注册'}</h1>
        <p className="auth-sub">{authHint || '登录后即可使用对话。账号保存在 Neon 数据库中。'}</p>

        {setupError && <div className="auth-banner">{setupError}</div>}

        <label className="auth-label">
          邮箱
          <input
            className="auth-input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="auth-label">
          密码
          <input
            className="auth-input"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            required
          />
        </label>
        {mode === 'register' && (
          <label className="auth-label">
            确认密码
            <input
              className="auth-input"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              minLength={8}
              required
            />
          </label>
        )}

        {error && <div className="auth-error">{error}</div>}

        <button className="btn btn-primary btn-block" disabled={pending} type="submit">
          {pending ? '请稍候…' : mode === 'login' ? '登录' : '注册并登录'}
        </button>

        <div className="dialog-actions auth-dialog-actions">
          <button className="text-btn" type="button" onClick={closeAuth}>
            稍后再说
          </button>
          <button
            className="text-btn auth-switch"
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'register' : 'login');
              setError('');
            }}
          >
            {mode === 'login' ? '没有账号？去注册' : '已有账号？去登录'}
          </button>
        </div>
      </form>
    </div>
  );
}
