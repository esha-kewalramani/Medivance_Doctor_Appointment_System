import { NextResponse } from "next/server";
import { auraReply, assistantReply, BotReply } from "@/lib/ai/simulated";
import { Doctor, Specialization } from "@/types";

export const runtime = "nodejs";

interface AiRequestBody {
  message?: string;
  tile?: string;
  mode?: "public" | "patient";
  lang?: "en" | "ur" | "sd";
  doctors?: Doctor[];
  specializations?: Specialization[];
}

function buildSystemPrompt(doctors: Doctor[], specs: Specialization[], lang: "en" | "ur" | "sd" = "en") {
  const specList = specs.map((s) => s.name).join(", ");
  const docList = doctors
    .slice(0, 20)
    .map((d) => `${d.id}: ${d.name} (${d.specialization}, ${d.experience}y, fee Rs ${d.fee}, rating ${d.rating})`)
    .join("; ");
  const langRule =
    lang === "ur"
      ? "Reply in very simple, warm Urdu (اردو script) that is easy to understand when read aloud."
      : lang === "sd"
        ? "Reply in very simple, warm Sindhi (سنڌي script) that is easy to understand when read aloud. If unsure of a medical term, keep it very plain."
        : "Reply in very simple, warm plain English that is easy to understand when read aloud.";
  return [
    "You are Aura, the MEDIVANCE Healthcare Voice & Care Assistant.",
    langRule,
    "Always keep replies warm, short, plain-language (easy to hear aloud for non-literate or elderly users), and strictly non-diagnostic.",
    "Never prescribe medicines or give a medical diagnosis. For severe chest pain, breathing trouble, fainting, or heavy bleeding, tell the user to call 115 or 1122 immediately.",
    `Available specializations: ${specList}.`,
    `Available doctors: ${docList}.`,
    'Respond ONLY with valid JSON: {"text":"...","intent":"find_doctor|book|register|records|appointments|emergency|general","specialty":"exact specialization or null","doctorId":"doctor id or null","links":[{"label":"...","href":"..."}]}',
  ].join("\n");
}

async function callGemini(apiKey: string, prompt: string, userMessage: string): Promise<BotReply | null> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: `${prompt}\n\nUser: ${userMessage}` }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.3, maxOutputTokens: 350 },
      }),
      signal: AbortSignal.timeout(8000),
    }
  );
  if (!res.ok) return null;
  const json = await res.json();
  const raw = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  if (!parsed?.text) return null;
  return {
    text: String(parsed.text),
    intent: parsed.intent || "general",
    specialty: parsed.specialty ?? null,
    doctorId: parsed.doctorId ?? undefined,
    links: Array.isArray(parsed.links) ? parsed.links.slice(0, 3) : undefined,
  };
}

async function callOpenAI(apiKey: string, prompt: string, userMessage: string): Promise<BotReply | null> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      temperature: 0.3,
      max_tokens: 350,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: userMessage },
      ],
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const json = await res.json();
  const raw = json?.choices?.[0]?.message?.content;
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  if (!parsed?.text) return null;
  return {
    text: String(parsed.text),
    intent: parsed.intent || "general",
    specialty: parsed.specialty ?? null,
    doctorId: parsed.doctorId ?? undefined,
    links: Array.isArray(parsed.links) ? parsed.links.slice(0, 3) : undefined,
  };
}

export async function POST(req: Request) {
  let body: AiRequestBody = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const message = String(body.message || "").trim().slice(0, 800);
  if (!message && !body.tile) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }

  const doctors = Array.isArray(body.doctors) ? body.doctors : [];
  const specs = Array.isArray(body.specializations) ? body.specializations : [];
  const mode = body.mode === "patient" ? "patient" : "public";

  const geminiKey = process.env.GEMINI_API_KEY;
  const openaiKey = process.env.OPENAI_API_KEY;

  if (!body.tile && (geminiKey || openaiKey)) {
    try {
      const prompt = buildSystemPrompt(doctors, specs, body.lang ?? "en");
      const llmReply = geminiKey
        ? await callGemini(geminiKey, prompt, message)
        : await callOpenAI(openaiKey as string, prompt, message);
      if (llmReply) {
        return NextResponse.json({ ...llmReply, provider: geminiKey ? "gemini" : "openai" });
      }
    } catch {
      // Fall through cleanly to built-in multilingual NLU
    }
  }

  const fallback =
    mode === "patient"
      ? assistantReply(message, doctors, specs)
      : auraReply(message, doctors, specs, body.tile);

  return NextResponse.json({ ...fallback, provider: "built-in" });
}
