export interface AuthUser {
  id: string;
  email: string;
}

async function parseError(res: Response) {
  try {
    const data = (await res.json()) as { error?: string };
    return data.error || `请求失败（${res.status}）`;
  } catch {
    return `请求失败（${res.status}）`;
  }
}

async function authFetch(path: string, init?: RequestInit) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    ...init,
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}

export async function fetchMe(): Promise<AuthUser | null> {
  const res = await fetch('/api/auth/me', { credentials: 'include', signal: AbortSignal.timeout(6000) });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(await parseError(res));
  const data = (await res.json()) as { user: AuthUser };
  return data.user;
}

export async function register(email: string, password: string): Promise<AuthUser> {
  const data = (await authFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })) as { user: AuthUser };
  return data.user;
}

export async function login(email: string, password: string): Promise<AuthUser> {
  const data = (await authFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })) as { user: AuthUser };
  return data.user;
}

export async function logout() {
  await authFetch('/api/auth/logout', { method: 'POST', body: '{}' });
}

export async function changePassword(currentPassword: string, newPassword: string) {
  await authFetch('/api/auth/password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
