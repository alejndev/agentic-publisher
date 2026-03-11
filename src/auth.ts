import { Env } from './types';
import { sendTokenExpiryWarning } from './email';

// Claves en KV (prefijo oauth: para no colisionar con posts publicados)
const KV_ACCESS_TOKEN = 'oauth:access_token';
const KV_EXPIRES_AT = 'oauth:expires_at';
const KV_REMINDER_SENT = 'oauth:reminder_sent';

interface OAuthTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  refresh_token_expires_in?: number;
  error?: string;
  error_description?: string;
}

// ─── Token storage ───────────────────────────────────────────────────────────

async function saveTokens(env: Env, data: OAuthTokenResponse): Promise<void> {
  const expiresAt = Date.now() + data.expires_in * 1000;
  await Promise.all([
    env.PUBLISHED_POSTS.put(KV_ACCESS_TOKEN, data.access_token),
    env.PUBLISHED_POSTS.put(KV_EXPIRES_AT, expiresAt.toString()),
  ]);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Devuelve un access token válido.
 * Sin refresh token (no hay offline_access), lanza error si venció.
 */
export async function getValidAccessToken(env: Env): Promise<string> {
  const [token, expiresAt] = await Promise.all([
    env.PUBLISHED_POSTS.get(KV_ACCESS_TOKEN),
    env.PUBLISHED_POSTS.get(KV_EXPIRES_AT),
  ]);

  if (!token) {
    throw new Error('LinkedIn no autorizado. Visita /auth para iniciar la autorización.');
  }

  if (expiresAt && Date.now() > parseInt(expiresAt)) {
    throw new Error('LinkedIn token vencido. Visita /auth para renovar la autorización.');
  }

  // Warning si vence en menos de 7 días
  if (expiresAt && Date.now() > parseInt(expiresAt) - 7 * 24 * 60 * 60 * 1000) {
    console.warn('[Auth] ⚠️ LinkedIn access token vence en menos de 7 días. Visitá /auth para renovar.');
  }

  return token;
}

/**
 * Devuelve el estado del token actual (útil para monitoreo).
 */
export async function getTokenStatus(env: Env): Promise<Response> {
  const [token, expiresAt] = await Promise.all([
    env.PUBLISHED_POSTS.get(KV_ACCESS_TOKEN),
    env.PUBLISHED_POSTS.get(KV_EXPIRES_AT),
  ]);

  if (!token) {
    return new Response(JSON.stringify({ status: 'no_token', message: 'Visita /auth para autorizar' }), {
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const expiresMs = expiresAt ? parseInt(expiresAt) : 0;
  const remainingMs = expiresMs - Date.now();
  const remainingDays = Math.floor(remainingMs / (1000 * 60 * 60 * 24));

  return new Response(
    JSON.stringify({
      status: remainingMs > 0 ? 'valid' : 'expired',
      expires_at: expiresAt ? new Date(expiresMs).toISOString() : null,
      remaining_days: remainingDays,
      message: remainingMs > 0
        ? `Token válido por ${remainingDays} días más`
        : 'Token vencido — visitá /auth para renovar',
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
}

/**
 * Redirige al usuario a la página de autorización de LinkedIn.
 * Usar solo la primera vez (o si el refresh token expiró).
 */
export function buildAuthRedirect(request: Request, env: Env): Response {
  const origin = new URL(request.url).origin;

  const params = new URLSearchParams({
    response_type: 'code',
    client_id: env.LINKEDIN_CLIENT_ID,
    redirect_uri: `${origin}/callback`,
    scope: 'openid profile w_member_social email',
    state: crypto.randomUUID(),
  });

  return Response.redirect(
    `https://www.linkedin.com/oauth/v2/authorization?${params.toString()}`,
    302
  );
}

/**
 * Maneja el callback de LinkedIn después de la autorización del usuario.
 * Intercambia el `code` por access + refresh tokens y los guarda en KV.
 */
export async function handleCallback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const error = url.searchParams.get('error');

  if (error) {
    const desc = url.searchParams.get('error_description') ?? error;
    return new Response(`Error OAuth: ${desc}`, { status: 400 });
  }

  if (!code) {
    return new Response('Falta el código de autorización', { status: 400 });
  }

  const res = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: `${url.origin}/callback`,
      client_id: env.LINKEDIN_CLIENT_ID,
      client_secret: env.LINKEDIN_CLIENT_SECRET,
    }).toString(),
  });

  const data = (await res.json()) as OAuthTokenResponse;

  if (!res.ok || data.error) {
    return new Response(
      `Error al intercambiar el código: ${data.error_description ?? data.error}`,
      { status: 500 }
    );
  }

  await saveTokens(env, data);

  // Limpiar flag de reminder para que vuelva a avisar cuando corresponda
  await env.PUBLISHED_POSTS.delete(KV_REMINDER_SENT);

  return new Response(
    [
      '✅ LinkedIn autorizado correctamente.',
      '',
      'Recibirás un email 7 días antes de que venza el token.',
      'Ya podés cerrar esta ventana.',
    ].join('\n'),
    {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    }
  );
}

/**
 * Cron diario: chequea si el token vence en ≤ 7 días y manda email una sola vez.
 * Se llama desde el scheduled handler con cron "0 8 * * *".
 */
export async function checkTokenAndNotify(env: Env): Promise<void> {
  const expiresAt = await env.PUBLISHED_POSTS.get(KV_EXPIRES_AT);
  if (!expiresAt) {
    console.log('[Auth] No hay token guardado, nada que chequear');
    return;
  }

  const remainingMs = parseInt(expiresAt) - Date.now();
  const remainingDays = Math.floor(remainingMs / (1000 * 60 * 60 * 24));

  console.log(`[Auth] Token vence en ${remainingDays} días`);

  if (remainingDays > 7) return;

  // Verificar si ya se mandó el reminder para no spamear
  const alreadySent = await env.PUBLISHED_POSTS.get(KV_REMINDER_SENT);
  if (alreadySent) {
    console.log('[Auth] Reminder ya enviado, no se repite');
    return;
  }

  await sendTokenExpiryWarning(env, remainingDays, expiresAt);

  // Guardar flag para no volver a enviar (expira cuando expira el token)
  const ttl = Math.max(Math.floor(remainingMs / 1000), 1);
  await env.PUBLISHED_POSTS.put(KV_REMINDER_SENT, '1', { expirationTtl: ttl });
}
