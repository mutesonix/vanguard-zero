import { buildClearCookie, jsonResponse, logEvent, type Env } from '../../_lib/crypto';

export const onRequestPost: PagesFunction<Env> = async ({ request }) => {
  const clearCookie = buildClearCookie(request);
  logEvent('info', 'auth.logout.success');
  return jsonResponse({ ok: true }, 200, { 'Set-Cookie': clearCookie });
};
