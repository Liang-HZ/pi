export interface OpenAIEnv {
  apiKey: string;
  baseUrl: string;
  model: string;
}

export function loadEnv(): OpenAIEnv {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error("Missing OPENAI_API_KEY env var. See learn-site/.env.example.");
    process.exit(1);
  }
  return {
    apiKey,
    baseUrl: process.env.OPENAI_BASE_URL ?? "https://api.openai.com/v1",
    model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  };
}
