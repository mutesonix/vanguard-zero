import {
  buildSessionCookie,
  generateSaltHex,
  getJwtSecret,
  hashPasswordPBKDF2,
  jsonResponse,
  logEvent,
  normalizeUsername,
  sanitizeHighestWave,
  type Env,
  signJwt,
} from '../../_lib/crypto';

const MAX_SAVE_BYTES = 64 * 1024;
const textEncoder = new TextEncoder();

interface RegisterRequestBody {
  username?: unknown;
  password?: unknown;
  saveData?: unknown;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: RegisterRequestBody;
  try {
    body = (await request.json()) as RegisterRequestBody;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
  }

  let username: string;
  try {
    username = normalizeUsername(typeof body.username === 'string' ? body.username : '');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid username.';
    return jsonResponse({ ok: false, error: message }, 400);
  }

  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 6) {
    return jsonResponse({ ok: false, error: 'Password must be at least 6 characters.' }, 400);
  }
  if (password.length > 128) {
    return jsonResponse({ ok: false, error: 'Password must be 128 characters or fewer.' }, 400);
  }

  let initialSave: Record<string, unknown> | null = null;
  let initialSaveJson: string | null = null;
  let highestWave = 0;

  if (body.saveData !== undefined && body.saveData !== null) {
    if (typeof body.saveData !== 'object' || Array.isArray(body.saveData)) {
      return jsonResponse({ ok: false, error: 'Invalid saveData payload.' }, 400);
    }
    initialSave = body.saveData as Record<string, unknown>;
    initialSaveJson = JSON.stringify(initialSave);
    if (textEncoder.encode(initialSaveJson).byteLength >= MAX_SAVE_BYTES) {
      return jsonResponse({ ok: false, error: 'Save payload exceeds 64KB limit.' }, 413);
    }
    highestWave = sanitizeHighestWave(initialSave.highestWave);
  }

  try {
    const existing = await env.DB.prepare(
      'SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1'
    )
      .bind(username)
      .first<{ id: string }>();

    if (existing) {
      return jsonResponse({ ok: false, error: 'Username is already taken.' }, 409);
    }

    const userId = crypto.randomUUID();
    const salt = generateSaltHex();
    const passwordHash = await hashPasswordPBKDF2(password, salt);

    await env.DB.prepare(
      'INSERT INTO users (id, username, password_hash, salt) VALUES (?, ?, ?, ?)'
    )
      .bind(userId, username, passwordHash, salt)
      .run();

    if (initialSaveJson !== null) {
      await env.DB.prepare(
        `INSERT INTO saves (user_id, save_json, highest_wave, updated_at)
         VALUES (?, ?, ?, datetime('now'))`
      )
        .bind(userId, initialSaveJson, highestWave)
        .run();
    }

    const token = await signJwt({ sub: userId, username }, getJwtSecret(env));
    const cookie = buildSessionCookie(token, request);

    logEvent('info', 'auth.register.success', {
      userId,
      username,
      boundGuestSave: initialSave !== null,
      highestWave,
    });

    return jsonResponse(
      {
        ok: true,
        user: { id: userId, username },
        token,
        save: initialSave,
        highestWave,
      },
      201,
      { 'Set-Cookie': cookie }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('UNIQUE constraint failed')) {
      return jsonResponse({ ok: false, error: 'Username is already taken.' }, 409);
    }
    logEvent('error', 'auth.register.error', { error: message });
    return jsonResponse({ ok: false, error: 'Failed to register operator.' }, 500);
  }
};
