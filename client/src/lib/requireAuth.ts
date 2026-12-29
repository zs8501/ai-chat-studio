import { useAuthStore } from '../store/auth';

/** 未登录时弹出登录框，返回是否已登录 */
export function requireAuth() {
  const auth = useAuthStore.getState();
  if (auth.user) return true;
  auth.openAuth('login', '登录后即可发送消息');
  return false;
}
