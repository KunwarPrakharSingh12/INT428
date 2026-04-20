import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { transcribedText, language } = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const languageHint = language && language !== "auto"
      ? `The speech is expected to be in ${language}. Analyze accordingly.`
      : "Automatically detect the language of the speech.";

    const systemPrompt = `You are an expert speech and language analyst. ${languageHint}

Analyze the provided speech transcription comprehensively. You MUST return valid JSON with this exact structure:

{
  "detectedLanguage": "the language detected (full name, e.g. English, Hindi, Spanish)",
  "transcription": "the transcribed text (clean it up if needed)",
  "sentiment": {
    "label": "positive|negative|neutral|mixed",
    "confidence": 0.0-1.0,
    "explanation": "brief explanation"
  },
  "emotions": [
    {"emotion": "name", "intensity": 0.0-1.0}
  ],
  "keyTopics": ["topic1", "topic2"],
  "keywords": ["keyword1", "keyword2"],
  "grammarAccuracy": {
    "score": 0.0-1.0,
    "errors": ["error description"],
    "corrections": ["correction suggestion"]
  },
  "fluencyClarity": {
    "score": 0.0-1.0,
    "feedback": "explanation"
  },
  "confidenceLevel": {
    "score": 0.0-1.0,
    "indicators": ["indicator1"]
  },
  "ieltsScore": {
    "overall": 1.0-9.0,
    "fluencyCoherence": 1.0-9.0,
    "lexicalResource": 1.0-9.0,
    "grammarAccuracy": 1.0-9.0,
    "pronunciation": 1.0-9.0,
    "explanation": "brief band score justification"
  },
  "suggestions": {
    "pronunciation": ["suggestion"],
    "grammar": ["suggestion"],
    "vocabulary": ["suggestion"],
    "confidence": ["suggestion"],
    "overall": ["suggestion"]
  }
}

Analyze dynamically. Do NOT use hardcoded rules. Evaluate everything using your language understanding capabilities. Be thorough but concise.`;

    const userContent = transcribedText
      ? `Analyze this speech transcription:\n\n"${transcribedText}"`
      : "No transcription provided.";

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limited. Please try again shortly." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Credits exhausted. Please add funds." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    let analysis;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      analysis = jsonMatch ? JSON.parse(jsonMatch[0]) : JSON.parse(content);
    } catch {
      analysis = { error: "Failed to parse AI response", raw: content };
    }

    return new Response(JSON.stringify({ analysis }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("analyze-speech error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
