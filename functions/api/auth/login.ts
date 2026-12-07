import {
  buildSessionCookie,
  getJwtSecret,
  hashPasswordPBKDF2,
  jsonResponse,
  logEvent,
  parseSaveJson,
  sanitizeHighestWave,
  signJwt,
  timingSafeEqualHex,
  type Env,
} from '../../_lib/crypto';

interface LoginRequestBody {
  username?: unknown;
  password?: unknown;
}

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  salt: string;
  created_at: string;
}

interface SaveRow {
  save_json: string;
  highest_wave: number;
  updated_at: string;
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let body: LoginRequestBody;
  try {
    body = (await request.json()) as LoginRequestBody;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
  }

  const username = typeof body.username === 'string' ? body.username.trim() : '';
  const password = typeof body.password === 'string' ? body.password : '';

  if (!username || !password) {
    return jsonResponse({ ok: false, error: 'Username and password are required.' }, 400);
  }

  try {
    const user = await env.DB.prepare(
      'SELECT id, username, password_hash, salt, created_at FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1'
    )
      .bind(username)
      .first<UserRow>();

    if (!user) {
      return jsonResponse({ ok: false, error: 'Invalid username or password.' }, 401);
    }

    const candidateHash = await hashPasswordPBKDF2(password, user.salt);
    if (!timingSafeEqualHex(candidateHash, user.password_hash)) {
      logEvent('warn', 'auth.login.invalid_password', { userId: user.id });
      return jsonResponse({ ok: false, error: 'Invalid username or password.' }, 401);
    }

    const saveRow = await env.DB.prepare(
      'SELECT save_json, highest_wave, updated_at FROM saves WHERE user_id = ? LIMIT 1'
    )
      .bind(user.id)
      .first<SaveRow>();

    const save = parseSaveJson(saveRow?.save_json);
    const highestWave = sanitizeHighestWave(saveRow?.highest_wave ?? 0);

    const token = await signJwt({ sub: user.id, username: user.username }, getJwtSecret(env));
    const cookie = buildSessionCookie(token, request);

    logEvent('info', 'auth.login.success', { userId: user.id, username: user.username });

    return jsonResponse(
      {
        ok: true,
        user: {
          id: user.id,
          username: user.username,
          createdAt: user.created_at,
        },
        token,
        save,
        highestWave,
      },
      200,
      { 'Set-Cookie': cookie }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logEvent('error', 'auth.login.error', { error: message });
    return jsonResponse({ ok: false, error: 'Failed to sign in.' }, 500);
  }
};
