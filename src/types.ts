export interface Article {
  title: string;
  content: string;
  image: string;
  link: string;
  source: string;
}

export interface Env {
  PUBLISHED_POSTS: KVNamespace;
  GEMINI_API_KEY: string;
  GEMINI_MODEL?: string;
  // LinkedIn OAuth2
  LINKEDIN_CLIENT_ID: string;
  LINKEDIN_CLIENT_SECRET: string;
  LINKEDIN_PERSON_URN: string;
  // Resend
  RESEND_API_KEY: string;
  RESEND_TO_EMAIL: string;
}
