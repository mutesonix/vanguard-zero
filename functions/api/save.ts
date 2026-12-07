import {
  extractToken,
  getJwtSecret,
  jsonResponse,
  logEvent,
  sanitizeHighestWave,
  verifyJwt,
  type Env,
} from '../_lib/crypto';

const MAX_SAVE_BYTES = 64 * 1024;
const textEncoder = new TextEncoder();

interface SaveRequestBody {
  saveData?: unknown;
  highestWave?: unknown;
}

interface ExistingSaveRow {
  highest_wave: number;
}

interface UpdatedSaveRow {
  updated_at: string;
  highest_wave: number;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const token = extractToken(request);
  if (!token) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  const claims = await verifyJwt(token, getJwtSecret(env));
  if (!claims) {
    return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: SaveRequestBody;
  try {
    body = (await request.json()) as SaveRequestBody;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
  }

  if (
    typeof body.saveData !== 'object' ||
    body.saveData === null ||
    Array.isArray(body.saveData)
  ) {
    return jsonResponse({ ok: false, error: 'Missing or invalid saveData object.' }, 400);
  }

  const saveData = body.saveData as Record<string, unknown>;
  const saveJson = JSON.stringify(saveData);
  if (textEncoder.encode(saveJson).byteLength >= MAX_SAVE_BYTES) {
    return jsonResponse({ ok: false, error: 'Save payload exceeds 64KB limit.' }, 413);
  }

  try {
    const userExists = await env.DB.prepare('SELECT id FROM users WHERE id = ? LIMIT 1')
      .bind(claims.sub)
      .first<{ id: string }>();

    if (!userExists) {
      return jsonResponse({ ok: false, error: 'Unauthorized' }, 401);
    }

    const existing = await env.DB.prepare(
      'SELECT highest_wave FROM saves WHERE user_id = ? LIMIT 1'
    )
      .bind(claims.sub)
      .first<ExistingSaveRow>();

    const existingHighestWave = sanitizeHighestWave(existing?.highest_wave ?? 0);
    const payloadHighestWave = Math.max(
      sanitizeHighestWave(saveData.highestWave),
      sanitizeHighestWave(body.highestWave)
    );
    const computedHighestWave = Math.max(payloadHighestWave, existingHighestWave);

    await env.DB.prepare(
      `INSERT INTO saves (user_id, save_json, highest_wave, updated_at)
       VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(user_id) DO UPDATE SET
         save_json = excluded.save_json,
         highest_wave = MAX(saves.highest_wave, excluded.highest_wave),
         updated_at = datetime('now')`
    )
      .bind(claims.sub, saveJson, computedHighestWave)
      .run();

    const persisted = await env.DB.prepare(
      'SELECT updated_at, highest_wave FROM saves WHERE user_id = ? LIMIT 1'
    )
      .bind(claims.sub)
      .first<UpdatedSaveRow>();

    const updatedAt = persisted?.updated_at ?? new Date().toISOString();
    const highestWave = sanitizeHighestWave(persisted?.highest_wave ?? computedHighestWave);

    logEvent('info', 'save.upsert.success', {
      userId: claims.sub,
      highestWave,
    });

    return jsonResponse({
      ok: true,
      updatedAt,
      highestWave,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logEvent('error', 'save.upsert.error', { error: message, userId: claims.sub });
    return jsonResponse({ ok: false, error: 'Failed to save progress.' }, 500);
  }
};
