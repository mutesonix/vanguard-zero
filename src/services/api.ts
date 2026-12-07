import type {
  AuthResponse,
  LeaderboardResponse,
  LoadResponse,
  SaveResponse,
} from '../types/api';
import type { PlayerSaveData } from '../types/game';

const AUTH_TOKEN_KEY = 'vz_auth_token';

export function getStoredToken(): string | null {
  try {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
    return token && token.trim().length > 0 ? token.trim() : null;
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token && token.trim().length > 0) {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token.trim());
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage failures (private browsing / restricted storage)
  }
}

function buildHeaders(hasJsonBody: boolean): Headers {
  const headers = new Headers();
  if (hasJsonBody) {
    headers.set('Content-Type', 'application/json');
  }
  const token = getStoredToken();
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return headers;
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  try {
    const text = await response.text();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export async function apiRegister(
  username: string,
  password: string,
  saveData?: PlayerSaveData
): Promise<AuthResponse> {
  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({
        username,
        password,
        ...(saveData !== undefined ? { saveData } : {}),
      }),
    });

    const data = await parseJsonSafe<AuthResponse>(response);
    if (!data) {
      return {
        ok: false,
        error: response.ok
          ? 'Unexpected response from server.'
          : `Registration unavailable (${response.status}).`,
      };
    }

    if (data.ok && data.token) {
      setStoredToken(data.token);
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Unable to reach cloud relay. Continue in offline guest mode.',
    };
  }
}

export async function apiLogin(username: string, password: string): Promise<AuthResponse> {
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ username, password }),
    });

    const data = await parseJsonSafe<AuthResponse>(response);
    if (!data) {
      return {
        ok: false,
        error: response.ok
          ? 'Unexpected response from server.'
          : `Sign-in unavailable (${response.status}).`,
      };
    }

    if (data.ok && data.token) {
      setStoredToken(data.token);
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Unable to reach cloud relay. Continue in offline guest mode.',
    };
  }
}

export async function apiLogout(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(false),
    });
  } catch {
    // Offline/network errors should still clear local auth state cleanly
  } finally {
    setStoredToken(null);
  }
}

export async function apiGetMe(): Promise<AuthResponse> {
  try {
    const response = await fetch('/api/auth/me', {
      method: 'GET',
      credentials: 'include',
      headers: buildHeaders(false),
    });

    if (response.status === 401) {
      setStoredToken(null);
    }

    const data = await parseJsonSafe<AuthResponse>(response);
    if (!data) {
      return {
        ok: false,
        error: response.status === 401 ? 'Unauthorized' : 'Session check unavailable.',
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Offline mode active.',
    };
  }
}

export async function apiSaveCloud(saveData: PlayerSaveData): Promise<SaveResponse> {
  try {
    const response = await fetch('/api/save', {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({
        saveData,
        highestWave: saveData.highestWave,
      }),
    });

    if (response.status === 401) {
      setStoredToken(null);
    }

    const data = await parseJsonSafe<SaveResponse>(response);
    if (!data) {
      return {
        ok: false,
        error: response.ok
          ? 'Unexpected response from server.'
          : `Cloud sync failed (${response.status}).`,
      };
    }
    return data;
  } catch {
    return {
      ok: false,
      error: 'Cloud relay unreachable. Local save preserved.',
    };
  }
}

export async function apiLoadCloud(): Promise<LoadResponse> {
  try {
    const response = await fetch('/api/load', {
      method: 'GET',
      credentials: 'include',
      headers: buildHeaders(false),
    });

    if (response.status === 401) {
      setStoredToken(null);
    }

    const data = await parseJsonSafe<LoadResponse>(response);
    if (!data) {
      return {
        ok: false,
        save: null,
        highestWave: 0,
        error: response.ok
          ? 'Unexpected response from server.'
          : `Cloud load failed (${response.status}).`,
      };
    }

    return {
      ok: Boolean(data.ok),
      save: data.save ?? null,
      highestWave: typeof data.highestWave === 'number' ? data.highestWave : 0,
      updatedAt: data.updatedAt,
      error: data.error,
    };
  } catch {
    return {
      ok: false,
      save: null,
      highestWave: 0,
      error: 'Cloud relay unreachable.',
    };
  }
}

export async function apiGetLeaderboard(): Promise<LeaderboardResponse> {
  try {
    const response = await fetch('/api/leaderboard', {
      method: 'GET',
      credentials: 'include',
      headers: buildHeaders(false),
    });

    const data = await parseJsonSafe<LeaderboardResponse>(response);
    if (!data) {
      return {
        ok: false,
        entries: [],
        error: response.ok
          ? 'Unexpected response from server.'
          : `Leaderboard unavailable (${response.status}).`,
      };
    }

    return {
      ok: Boolean(data.ok),
      entries: Array.isArray(data.entries) ? data.entries : [],
      error: data.error,
    };
  } catch {
    return {
      ok: false,
      entries: [],
      error: 'Leaderboard unreachable in offline mode.',
    };
  }
}
