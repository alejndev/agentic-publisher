# Agentic Publisher

Agente de publicación automática en LinkedIn. Monitorea 6 fuentes de noticias de tecnología e IA, genera posts persuasivos con Google Gemini y los publica automáticamente en LinkedIn — todo corriendo en **Cloudflare Workers**, sin servidor.

---

## ¿Cómo funciona?

```
[Cron Trigger] → [6 fuentes RSS/scraping] → [Deduplicación KV] → [Gemini AI] → [LinkedIn Post]
```

1. **Cron dispara** 4 veces por día en horario argentino
2. **Cada fuente** busca el artículo más reciente de su feed
3. **Deduplicación** — si el artículo ya fue publicado (guardado en Cloudflare KV), se omite
4. **Gemini** genera un post de LinkedIn en español: gancho, contexto, puente negocio, CTA
5. **LinkedIn API** sube la imagen del artículo y publica el post con texto + imagen + link a la fuente

---

## Horarios de publicación

| Hora Argentina (ART) | UTC |
|---|---|
| 09:00 | 12:00 |
| 12:00 | 15:00 |
| 15:00 | 18:00 |
| 18:00 | 21:00 |

Adicionalmente, un cron diario a las **08:00 UTC** chequea el estado del token de LinkedIn y envía un email de aviso a `alejndev@gmail.com` si queda menos de 7 días para que venza.

---

## Fuentes de contenido

| Fuente | Tipo | Tema |
|--------|------|------|
| [Wired AI](https://www.wired.com/feed/tag/ai/latest/rss) | RSS + scraping | IA general |
| [TechCrunch AI](https://techcrunch.com/category/artificial-intelligence/feed/) | RSS + scraping | Startups IA |
| [Anthropic News](https://www.anthropic.com/news) | Scraping | Claude / Anthropic |
| [n8n Blog](https://blog.n8n.io/rss/) | RSS | Automatización |
| [OpenAI News](https://openai.com/news/rss.xml) | RSS | OpenAI |
| [Peter Steinberger](https://steipete.me/rss.xml) | RSS + scraping | Desarrollo / IA |

---

## Stack

- **Runtime:** [Cloudflare Workers](https://workers.cloudflare.com/) (TypeScript)
- **Storage:** [Cloudflare KV](https://developers.cloudflare.com/kv/) — deduplicación de posts y tokens OAuth
- **AI:** [Google Gemini 2.0 Flash](https://ai.google.dev/)
- **Email:** [Resend](https://resend.com/) — avisos de expiración de token
- **Deploy:** [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/)

---

## Estructura del proyecto

```
src/
├── index.ts          # Worker principal — cron handlers + rutas HTTP
├── types.ts          # Interfaces: Article, Env
├── rss.ts            # Parser RSS/Atom sin dependencias externas
├── html.ts           # Extractor HTML con Cloudflare HTMLRewriter
├── dedup.ts          # Deduplicación de artículos vía KV
├── gemini.ts         # Generación de posts con Gemini API
├── linkedin.ts       # Upload de imagen + publicación UGC post
├── email.ts          # Envío de avisos vía Resend
├── auth.ts           # OAuth2 LinkedIn — autorización, token storage, notificaciones
└── sources/
    ├── index.ts
    ├── wired.ts
    ├── techcrunch.ts
    ├── anthropic.ts
    ├── n8n-blog.ts
    ├── openai-news.ts
    └── steinberger.ts
```

---

## Setup

### 1. Requisitos

- Cuenta en [Cloudflare](https://cloudflare.com) (plan gratuito alcanza)
- [Node.js](https://nodejs.org) + npm
- API Key de [Google AI Studio](https://aistudio.google.com)
- App en [LinkedIn Developers](https://www.linkedin.com/developers/apps) con productos **Share on LinkedIn** y **Sign In with LinkedIn using OpenID Connect**
- API Key de [Resend](https://resend.com)

### 2. Instalar dependencias

```bash
npm install
```

### 3. Crear KV namespace

```bash
npx wrangler kv namespace create PUBLISHED_POSTS
```

Copiar el ID generado y reemplazar en `wrangler.toml`:
```toml
[[kv_namespaces]]
binding = "PUBLISHED_POSTS"
id = "TU_ID_AQUI"
```

### 4. Configurar variables en `wrangler.toml`

```toml
[vars]
LINKEDIN_CLIENT_ID  = "tu_client_id"
LINKEDIN_PERSON_URN = "urn:li:person:TU_URN"
RESEND_TO_EMAIL     = "tu@email.com"
```

### 5. Cargar secrets

```bash
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put LINKEDIN_CLIENT_SECRET
npx wrangler secret put RESEND_API_KEY
```

### 6. Deploy

```bash
npm run deploy
```

### 7. Autorizar LinkedIn (una sola vez)

Abrir en el browser:
```
https://agentic-publisher.<subdominio>.workers.dev/auth
```

LinkedIn pedirá confirmación → al aceptar, los tokens se guardan automáticamente en KV.

---

## Endpoints disponibles

| Ruta | Descripción |
|------|-------------|
| `GET /auth` | Inicia el flujo OAuth2 con LinkedIn |
| `GET /callback` | Callback de LinkedIn — guarda tokens en KV |
| `GET /status` | Estado actual del token (días restantes, fecha de vencimiento) |
| `GET /run` | Dispara el publisher manualmente (útil para testing) |

---

## Gestión del token de LinkedIn

El access token de LinkedIn dura **60 días**. El sistema:

- Chequea diariamente si el token vence en ≤ 7 días
- Envía un email de aviso **una sola vez** con un link directo a `/auth`
- Al renovar vía `/auth`, el ciclo se reinicia automáticamente

---

## Desarrollo local

```bash
npm run dev
```

> Para testing local crear un archivo `.dev.vars` con los secrets (no commitear):
> ```
> GEMINI_API_KEY=...
> LINKEDIN_CLIENT_SECRET=...
> RESEND_API_KEY=...
> ```
