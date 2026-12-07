import {
  extractToken,
  getJwtSecret,
  jsonResponse,
  logEvent,
  parseSaveJson,
  sanitizeHighestWave,
  verifyJwt,
  type Env,
} from '../_lib/crypto';

interface SaveRow {
  save_json: string;
  highest_wave: number;
  updated_at: string;
}

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, save: null, highestWave: 0, error: 'Unauthorized' }, 401);
  }

  const claims = await verifyJwt(token, getJwtSecret(env));
  if (!claims) {
    return jsonResponse({ ok: false, save: null, highestWave: 0, error: 'Unauthorized' }, 401);
  }

  try {
    const userExists = await env.DB.prepare('SELECT id FROM users WHERE id = ? LIMIT 1')
      .bind(claims.sub)
      .first<{ id: string }>();

    if (!userExists) {
      return jsonResponse({ ok: false, save: null, highestWave: 0, error: 'Unauthorized' }, 401);
    }

    const row = await env.DB.prepare(
      'SELECT save_json, highest_wave, updated_at FROM saves WHERE user_id = ? LIMIT 1'
    )
      .bind(claims.sub)
      .first<SaveRow>();

    const save = parseSaveJson(row?.save_json);
    const highestWave = sanitizeHighestWave(row?.highest_wave ?? 0);

    return jsonResponse({
      ok: true,
      save,
      highestWave,
      updatedAt: row?.updated_at,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logEvent('error', 'save.load.error', { error: message, userId: claims.sub });
    return jsonResponse(
      { ok: false, save: null, highestWave: 0, error: 'Failed to load cloud save.' },
      500
    );
  }
};
