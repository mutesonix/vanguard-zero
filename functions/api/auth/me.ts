import {
  extractToken,
  getJwtSecret,
  jsonResponse,
  logEvent,
  parseSaveJson,
  sanitizeHighestWave,
  verifyJwt,
  type Env,
} from '../../_lib/crypto';

interface UserRow {
  id: string;
  username: string;
  created_at: string;
}

interface SaveRow {
  save_json: string;
  highest_wave: number;
  updated_at: string;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  const claims = await verifyJwt(token, getJwtSecret(env));
  if (!claims) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  try {
    const user = await env.DB.prepare(
      'SELECT id, username, created_at FROM users WHERE id = ? LIMIT 1'
    )
      .bind(claims.sub)
      .first<UserRow>();

    if (!user) {
      return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
    }

    const saveRow = await env.DB.prepare(
      'SELECT save_json, highest_wave, updated_at FROM saves WHERE user_id = ? LIMIT 1'
    )
      .bind(user.id)
      .first<SaveRow>();

    const save = parseSaveJson(saveRow?.save_json);
    const highestWave = sanitizeHighestWave(saveRow?.highest_wave ?? 0);

    return jsonResponse({
      ok: true,
      user: {
        id: user.id,
        username: user.username,
        createdAt: user.created_at,
      },
      save,
      highestWave,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logEvent('error', 'auth.me.error', { error: message, userId: claims.sub });
    return jsonResponse({ ok: false, error: 'Failed to load operator session.' }, 500);
  }
};
