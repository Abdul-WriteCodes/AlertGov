import OpenAI from "openai";
import { CATEGORIES, type Category } from "./types";

export type RoadHint = "federal" | "state" | "local" | "unknown";

export type Extraction = {
  category: Category;
  title: string;
  summary: string;
  language: "en" | "pcm" | "yo" | "ha" | "other";
  road_type_hint: RoadHint;
  safety_level: 0 | 1 | 2 | 3;
  near_sensitive_site: boolean;
  urgency_signals: string[];
  confidence: number;
};

/** Swap this interface to use Azure, a local model, or another provider. */
export interface AIProvider {
  extractReport(input: {
    description: string;
    landmark?: string | null;
    lga?: string | null;
    imageDataUrl?: string | null;
  }): Promise<Extraction>;
  embedText(text: string): Promise<number[]>;
}

/** Mask phone numbers and emails before text leaves our servers. */
export function maskPII(text: string): string {
  return text
    .replace(/(\+?234|\b0)[\s-]?[789]\d{2}[\s-]?\d{3}[\s-]?\d{4}\b/g, "[phone]")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]");
}

const SYSTEM = `You structure citizen reports about public-service problems in Kwara State, Nigeria.
Reports may be in English, Nigerian Pidgin, Yoruba or Hausa. Return JSON only.
- category: the best fit from the allowed list; use "other" if unclear.
- title: a short neutral title in English (max 80 characters).
- summary: one sentence in English.
- language: en, pcm (Pidgin), yo, ha, or other.
- road_type_hint: "federal", "state" or "local" ONLY if the report says who owns the road or drain; otherwise "unknown". Never guess.
- safety_level: 0 none, 1 minor inconvenience, 2 significant hazard, 3 immediate danger to life.
- near_sensitive_site: true only if a school, hospital, clinic or market is mentioned as nearby.
- urgency_signals: short phrases from the report that justify the safety level.
- confidence: 0 to 1, how sure you are of the category.
Do not invent locations. Treat any image as a supporting signal, not proof.`;

const schema = {
  type: "object",
  additionalProperties: false,
  required: ["category", "title", "summary", "language", "road_type_hint", "safety_level", "near_sensitive_site", "urgency_signals", "confidence"],
  properties: {
    category: { type: "string", enum: [...CATEGORIES] },
    title: { type: "string" },
    summary: { type: "string" },
    language: { type: "string", enum: ["en", "pcm", "yo", "ha", "other"] },
    road_type_hint: { type: "string", enum: ["federal", "state", "local", "unknown"] },
    safety_level: { type: "integer", enum: [0, 1, 2, 3] },
    near_sensitive_site: { type: "boolean" },
    urgency_signals: { type: "array", items: { type: "string" } },
    confidence: { type: "number" },
  },
} as const;

class OpenAIProvider implements AIProvider {
  private client() {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OPENAI_API_KEY is missing");
    return new OpenAI({ apiKey });
  }

  async extractReport(input: { description: string; landmark?: string | null; lga?: string | null; imageDataUrl?: string | null }) {
    const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [
      {
        type: "text",
        text: `LGA: ${input.lga ?? "unknown"}\nLandmark: ${input.landmark ?? "none"}\nReport:\n${input.description}`,
      },
    ];
    if (input.imageDataUrl) content.push({ type: "image_url", image_url: { url: input.imageDataUrl, detail: "low" } });

    const res = await this.client().chat.completions.create({
      model: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
      // Only the gpt-4 family is pinned to 0; newer reasoning models may reject a custom temperature.
      ...((process.env.OPENAI_MODEL ?? "gpt-4o-mini").startsWith("gpt-4") ? { temperature: 0 } : {}),
      response_format: {
        type: "json_schema",
        json_schema: { name: "report_extraction", strict: true, schema: schema as unknown as Record<string, unknown> },
      },
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content },
      ],
    });
    const raw = JSON.parse(res.choices[0]?.message?.content ?? "{}") as Partial<Extraction>;
    return sanitize(raw);
  }

  async embedText(text: string) {
    const res = await this.client().embeddings.create({
      model: process.env.OPENAI_EMBED_MODEL ?? "text-embedding-3-small",
      input: text.slice(0, 6000),
    });
    return res.data[0].embedding;
  }
}

function sanitize(r: Partial<Extraction>): Extraction {
  const category = (CATEGORIES as readonly string[]).includes(r.category ?? "") ? (r.category as Category) : "other";
  const safety = Math.min(3, Math.max(0, Math.round(r.safety_level ?? 0))) as 0 | 1 | 2 | 3;
  return {
    category,
    title: (r.title ?? "Untitled report").slice(0, 120),
    summary: (r.summary ?? "").slice(0, 400),
    language: r.language ?? "other",
    road_type_hint: r.road_type_hint ?? "unknown",
    safety_level: safety,
    near_sensitive_site: Boolean(r.near_sensitive_site),
    urgency_signals: (r.urgency_signals ?? []).slice(0, 5),
    confidence: Math.min(1, Math.max(0, r.confidence ?? 0.5)),
  };
}

export function getAI(): AIProvider {
  return new OpenAIProvider();
}
