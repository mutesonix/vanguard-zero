import type { PlayerSaveData } from './game';

export interface AuthUser {
  id: string;
  username: string;
  createdAt?: string;
}

export interface AuthResponse {
  ok: boolean;
  user?: AuthUser;
  token?: string;
  save?: PlayerSaveData | null;
  highestWave?: number;
  error?: string;
}

export interface SaveResponse {
  ok: boolean;
  updatedAt?: string;
  highestWave?: number;
  error?: string;
}

export interface LoadResponse {
  ok: boolean;
  save: PlayerSaveData | null;
  highestWave: number;
  updatedAt?: string;
  error?: string;
}

export interface LeaderboardEntry {
  username: string;
  highestWave: number;
  updatedAt: string;
}

export interface LeaderboardResponse {
  ok: boolean;
  entries: LeaderboardEntry[];
  error?: string;
}
