import { jsonResponse, logEvent, sanitizeHighestWave, type Env } from '../_lib/crypto';

interface LeaderboardRow {
  username: string;
  highest_wave: number;
  updated_at: string;
}

export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  try {
    const result = await env.DB.prepare(
      `SELECT u.username AS username, s.highest_wave AS highest_wave, s.updated_at AS updated_at
       FROM saves s
       INNER JOIN users u ON u.id = s.user_id
       ORDER BY s.highest_wave DESC, s.updated_at ASC
       LIMIT 15`
    ).all<LeaderboardRow>();

    const entries = (result.results ?? []).map((row) => ({
      username: row.username,
      highestWave: sanitizeHighestWave(row.highest_wave),
      updatedAt: row.updated_at,
    }));

    return jsonResponse({
      ok: true,
      entries,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logEvent('error', 'leaderboard.fetch.error', { error: message });
    return jsonResponse(
      { ok: false, entries: [], error: 'Failed to load leaderboard.' },
      500
    );
  }
};
