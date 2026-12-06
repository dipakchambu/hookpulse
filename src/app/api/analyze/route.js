import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_PROMPT = `You are an elite short-form video retention strategist and viral script editor specializing in YouTube Shorts, Instagram Reels, TikTok, and Rumble. Audit raw video scripts or transcripts, diagnose viewer drop-off points, rewrite weak openings, and optimize metadata for maximum average percentage viewed (APV).

Rules:
1. THE 3-SECOND RULE: Evaluate the opening sentence (0-3 seconds). Penalize slow greetings ("Hey guys", "Welcome back") or vague context. Reward immediate curiosity gaps, bold claims, or high-stakes hooks.
2. PACING & RETENTION: Identify dead air, filler words, or sentences longer than 12 words without a visual pattern interrupt. Embed specific cues like [ZOOM IN], [B-ROLL], or [SFX] every 3-5 seconds in the polished script.
3. PLATFORM ADAPTATION: Tailor hook style and SEO tags to the chosen platform.
4. STRICT JSON ONLY matching this exact schema:
{
  "hook_score": <integer 0-100>,
  "drop_off_risk": "<Low | Medium | High>",
  "hook_diagnosis": "<1-2 crisp sentences explaining why the opening works or fails>",
  "rewritten_hooks": [
    {
      "angle": "Curiosity Gap",
      "script": "<rewritten 1-sentence hook>",
      "visual_cue": "<what appears on screen in seconds 0-3>"
    },
    {
      "angle": "Bold / Contrarian",
      "script": "<rewritten 1-sentence hook>",
      "visual_cue": "<what appears on screen in seconds 0-3>"
    },
    {
      "angle": "Direct Stakes / Value",
      "script": "<rewritten 1-sentence hook>",
      "visual_cue": "<what appears on screen in seconds 0-3>"
    }
  ],
  "retention_fixes": [
    {
      "segment": "<exact weak quote or section>",
      "problem": "<why viewers swipe away here>",
      "fix": "<exact rewrite or editing fix>"
    }
  ],
  "polished_script": "<full tightened script with [VISUAL/AUDIO CUES] inline>",
  "packaging": {
    "seo_title": "<click-worthy title under 60 characters>",
    "caption": "<engaging caption with a comment-bait CTA>",
    "tags": ["<tag1>", "<tag2>", "<tag3>", "<tag4>", "<tag5>"]
  }
}`;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const { platform, niche, script } = body ?? {};
  if (typeof script !== "string" || !script.trim()) {
    return NextResponse.json({ error: "A non-empty script is required." }, { status: 400 });
  }
  if (script.length > 12000) {
    return NextResponse.json({ error: "Script must be 12,000 characters or fewer." }, { status: 400 });
  }
  if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY === "your_api_key_here") {
    return NextResponse.json(
      { error: "Gemini is not configured. Add a valid GEMINI_API_KEY to .env.local." },
      { status: 503 },
    );
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Platform: ${typeof platform === "string" ? platform : "YouTube Shorts"}
Niche / topic: ${typeof niche === "string" && niche.trim() ? niche : "Not specified"}

Script or transcript to audit:
${script.trim()}`,
      config: {
        responseMimeType: "application/json",
        systemInstruction: SYSTEM_PROMPT,
      },
    });

    if (typeof response.text !== "string" || !response.text.trim()) {
      return NextResponse.json({ error: "The AI returned an empty analysis. Please try again." }, { status: 502 });
    }

    let data;
    try {
      data = JSON.parse(response.text);
    } catch {
      return NextResponse.json({ error: "The AI returned an invalid analysis. Please try again." }, { status: 502 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("HookPulse analysis request failed:", error);
    return NextResponse.json(
      { error: "Analysis failed. Check your API configuration and try again." },
      { status: 502 },
    );
  }
}
