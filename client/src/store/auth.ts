import { create } from 'zustand';
import {
  changePassword,
  fetchMe,
  login,
  logout,
  register,
  type AuthUser,
} from '../api/auth';
import { useChatStore } from './chat';

interface AuthState {
  user: AuthUser | null;
  ready: boolean;
  bootError: string;
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const UID_KEY = 'ai-chat-studio:uid';

export function rememberUserId(userId: string | null) {
  if (userId) localStorage.setItem(UID_KEY, userId);
  else localStorage.removeItem(UID_KEY);
}

async function syncChatStorage() {
  useChatStore.setState({ conversations: [], activeId: null, isStreaming: false });
  await useChatStore.persist.rehydrate();
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  ready: false,
  bootError: '',

  bootstrap: async () => {
    try {
      const user = await fetchMe();
      rememberUserId(user?.id ?? null);
      await syncChatStorage();
      set({ user, ready: true, bootError: '' });
    } catch (err) {
      rememberUserId(null);
      await syncChatStorage();
      set({
        user: null,
        ready: true,
        bootError: err instanceof Error ? err.message : '无法获取登录状态',
      });
    }
  },

  login: async (email, password) => {
    const user = await login(email, password);
    rememberUserId(user.id);
    await syncChatStorage();
    set({ user, bootError: '' });
  },

  register: async (email, password) => {
    const user = await register(email, password);
    rememberUserId(user.id);
    await syncChatStorage();
    set({ user, bootError: '' });
  },

  logout: async () => {
    try {
      await logout();
    } finally {
      rememberUserId(null);
      await syncChatStorage();
      set({ user: null });
    }
  },

  changePassword: async (currentPassword, newPassword) => {
    await changePassword(currentPassword, newPassword);
  },
}));
