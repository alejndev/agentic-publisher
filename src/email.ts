import { Env } from './types';

export async function sendTokenExpiryWarning(
  env: Env,
  remainingDays: number,
  expiresAt: string
): Promise<void> {
  const workerUrl = 'https://agentic-publisher.eanappi.workers.dev';

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Agentic Publisher <onboarding@resend.dev>',
      to: env.RESEND_TO_EMAIL,
      subject: `⚠️ LinkedIn token vence en ${remainingDays} días`,
      html: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto; padding: 24px;">
          <h2 style="color: #d97706;">⚠️ Token de LinkedIn por vencer</h2>
          <p>Tu access token de LinkedIn vence el <strong>${new Date(expiresAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}</strong> (en <strong>${remainingDays} días</strong>).</p>
          <p>Para renovarlo hacé click en el botón:</p>
          <a href="${workerUrl}/auth"
             style="display:inline-block; background:#0a66c2; color:white; padding:12px 24px; border-radius:6px; text-decoration:none; font-weight:bold;">
            Renovar autorización LinkedIn
          </a>
          <p style="margin-top:24px; color:#6b7280; font-size:13px;">
            Después de hacer click, LinkedIn te va a pedir que confirmes el acceso y listo.<br>
            Si no renovás, el publisher dejará de publicar hasta que lo hagas.
          </p>
        </div>
      `,
    }),
  });

  if (!res.ok) {
    throw new Error(`Resend error ${res.status}: ${await res.text()}`);
  }

  console.log(`[Email] Aviso enviado a ${env.RESEND_TO_EMAIL} — token vence en ${remainingDays} días`);
}
