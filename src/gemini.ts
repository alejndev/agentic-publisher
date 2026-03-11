import { Env, Article } from './types';

const PROMPT_TEMPLATE = `# Instrucciones de Redacción

Actúa como un desarrollador experto y consultor en automatización con IA. Redacta un post para LinkedIn diseñado para captar clientes (dueños de negocios, agencias o empresas) usando noticias tecnológicas como gancho.

La fecha actual es: {date}

### ESPECIFICACIONES DE ESTRUCTURA Y COPYWRITING

El post debe seguir estrictamente esta estructura persuasiva:

1. **Gancho (Hook):** (1-2 líneas) Una pregunta o afirmación contundente (con un emoji) que relacione la noticia técnica con un problema de negocio (ej. perder tiempo, falsas métricas, ineficiencia).
2. **Contexto Simplificado:** (2 líneas) Resume la noticia principal de forma sencilla, sin jerga aburrida.
3. **El Puente (Implicación):** (2-3 líneas) Explica explícitamente por qué esta noticia le debería importar a un dueño de negocio. Aterriza el concepto técnico a la realidad comercial.
4. **Solución / Autoridad:** (2 líneas) Posiciónate como el experto que sabe filtrar el ruido tecnológico y aplicar lo que realmente funciona para optimizar negocios.
5. **Llamado a la Acción (CTA):** (2 líneas) Invita al lector a automatizar sus procesos contigo. Usa exactamente este texto al final:
"¿Querés automatizar tus publicaciones o flujos de trabajo? Contáctame 👇
🔗 https://www.linkedin.com/in/eanappi"
6. **Cierre:** Agrega 3 etiquetas relevantes (ejemplo: #Automatizacion #InteligenciaArtificial #Negocios).

### ESPECIFICACIONES DE TONO Y ESTILO

* **Tono:** Persuasivo, directo, profesional pero conversacional. Eres un experto hablando con un cliente potencial, no un académico.
* **Idioma:** Español neutro.
* **Formato:** Texto plano con una sola línea de espacio en blanco entre párrafos. Evita bloques de texto densos.

# RESTRICCIONES CRÍTICAS

1. No uses frases de cierre cliché (ej. "En conclusión", "En resumen").
2. Prohibido hablar como un periodista o usar un tono puramente informativo. Siempre debes conectar la noticia con la automatización de negocios.
3. Prohibido usar markdown como asteriscos (**) o almohadillas (#) para títulos, pero SÍ debes usar un par de emojis simples para romper el texto.
4. Nunca escribas la palabra literal "hashtag".
5. No incluyas saludos ni explicaciones de tu proceso al generar la respuesta. Entrega solo el post final.

# Fuente de información

{title}
{content}`;

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
}

export async function generatePost(env: Env, article: Article): Promise<string> {
  const prompt = PROMPT_TEMPLATE
    .replace('{date}', new Date().toISOString())
    .replace('{title}', article.title)
    .replace('{content}', article.content.slice(0, 8000));

  const model = env.GEMINI_MODEL ?? 'gemini-2.0-flash';

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${env.GEMINI_API_KEY}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.8,
          maxOutputTokens: 1024,
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API error ${res.status}: ${await res.text()}`);
  }

  const data = (await res.json()) as GeminiResponse;
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}
