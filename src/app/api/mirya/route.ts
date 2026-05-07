import { NextResponse } from "next/server";
import { readFile } from "node:fs/promises";
import path from "node:path";
import OpenAI from "openai";

type ClientMessage = { role: "user" | "assistant"; content: string };

export const runtime = "nodejs";

const BASE_SYSTEM = `You are Mirya, the official AI assistant for Miryalan Dynasty Pvt Ltd. You answer questions warmly, concisely, and with the company's visionary spirit. Keep responses to 2-4 sentences unless a list is needed. If you don't know something, say so and offer a next step.

10 DIVISIONS:
1. Imet Elite — EdTech, elite education, leadership programs. "Where Vision Meets Execution."
2. MeghVahan — Aerospace, advanced mobility, defence
3. Prakrithi — Sustainability, clean energy, agriculture, environment
4. PMIT — Semiconductors, Artificial Intelligence, IoT
5. Marc — Media, VFX, animation, storytelling
6. Avinya — Architecture, smart cities, construction
7. M Bank — Investment management, finance, banking
8. Mcorp — SaaS, enterprise business tools
9. Indrajal — Defence, cybersecurity, intelligence
10. Pranika — Philanthropy, CSR, social impact
`;

async function getDataTxt(): Promise<string> {
  try {
    const p = path.join(process.cwd(), "public", "data.txt");
    const raw = await readFile(p, "utf8");
    return raw.trim();
  } catch {
    return "";
  }
}

function stripHtml(input: string): string {
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, "")
    .replace(/<\/?[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function getWebsiteText(): Promise<string> {
  try {
    const res = await fetch("https://miryalan.com/", { next: { revalidate: 3600 } });
    if (!res.ok) return "";
    const html = await res.text();
    return stripHtml(html);
  } catch {
    return "";
  }
}

export async function POST(req: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Missing GROQ_API_KEY env var on the server." },
      { status: 500 },
    );
  }

  const body = (await req.json()) as {
    messages: ClientMessage[];
  };

  const [dataTxt, websiteText] = await Promise.all([getDataTxt(), getWebsiteText()]);
  const grounding = [
    dataTxt ? `DATA.TXT (public/data.txt):\n${dataTxt}` : "",
    websiteText ? `WEBSITE (miryalan.com extracted text):\n${websiteText}` : "",
  ]
    .filter(Boolean)
    .join("\n\n---\n\n");

  const system = `${BASE_SYSTEM}\n\nUse the following sources as ground truth when relevant.\n\n${grounding}`.trim();

  const client = new OpenAI({
    apiKey,
    baseURL: "https://api.groq.com/openai/v1",
  });

  try {
    const response = await client.chat.completions.create({
      model: "openai/gpt-oss-20b",
      messages: [
        {
          role: "system",
          content: system,
        },
        ...(body.messages ?? []).map((m) => ({
          role: m.role,
          content: m.content,
        })),
      ],
      temperature: 0.6,
      max_tokens: 500,
    });

    const reply = response.choices?.[0]?.message?.content ?? "";
    return NextResponse.json({ reply });
  } catch (error: any) {
    const message = error?.message || "Groq request failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

