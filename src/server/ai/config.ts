import { GoogleGenAI } from "@google/genai";

export interface AiRuntimeStatus {
  configured: boolean;
  provider: "gemini" | "unconfigured";
  fastModel: string;
  reasoningModel: string;
  embeddingModel: string;
}

export function getAiRuntimeStatus(): AiRuntimeStatus {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return {
    configured: Boolean(apiKey),
    provider: apiKey ? "gemini" : "unconfigured",
    fastModel: process.env.GEMINI_MODEL_FAST || "gemini-2.5-flash",
    reasoningModel: process.env.GEMINI_MODEL_REASONING || "gemini-2.5-pro",
    embeddingModel: process.env.GEMINI_EMBEDDING_MODEL || "text-embedding-004",
  };
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export async function embedText(text: string): Promise<number[] | undefined> {
  const client = getGeminiClient();
  if (!client || !text.trim()) return undefined;
  try {
    const status = getAiRuntimeStatus();
    const res = await client.models.embedContent({
      model: status.embeddingModel,
      contents: text.slice(0, 2000),
    });
    const values = res.embeddings?.[0]?.values;
    return Array.isArray(values) ? values : undefined;
  } catch {
    return undefined;
  }
}
