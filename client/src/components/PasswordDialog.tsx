import { useState, type FormEvent } from 'react';
import { useAuthStore } from '../store/auth';

export function PasswordDialog({ onClose }: { onClose: () => void }) {
  const changePassword = useAuthStore((s) => s.changePassword);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setOk('');
    if (newPassword !== confirm) {
      setError('两次输入的新密码不一致');
      return;
    }
    setPending(true);
    try {
      await changePassword(currentPassword, newPassword);
      setOk('密码已更新');
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '修改失败');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="dialog-mask" onClick={onClose}>
      <form className="dialog-card" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <h2>修改密码</h2>
        <label className="auth-label">
          当前密码
          <input
            className="auth-input"
            type="password"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
        </label>
        <label className="auth-label">
          新密码
          <input
            className="auth-input"
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={8}
            required
          />
        </label>
        <label className="auth-label">
          确认新密码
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
        {error && <div className="auth-error">{error}</div>}
        {ok && <div className="auth-ok">{ok}</div>}
        <div className="dialog-actions">
          <button className="btn" type="button" onClick={onClose}>
            关闭
          </button>
          <button className="btn btn-primary" disabled={pending} type="submit">
            {pending ? '保存中…' : '保存'}
          </button>
        </div>
      </form>
    </div>
  );
}
