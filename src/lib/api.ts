import { supabase } from "@/integrations/supabase/client";
import type { SpeechAnalysis } from "@/types/speech";

export async function analyzeSpeech(transcribedText: string, language?: string): Promise<SpeechAnalysis> {
  const { data, error } = await supabase.functions.invoke("analyze-speech", {
    body: { transcribedText, language },
  });

  if (error) throw new Error(error.message || "Failed to analyze speech");
  if (data?.error) throw new Error(data.error);
  return data.analysis;
}

export async function transcribeAudio(file: File): Promise<{ transcription: string; language: string }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const audioBase64 = btoa(binary);

  const { data, error } = await supabase.functions.invoke("transcribe-audio", {
    body: { audioBase64, mimeType: file.type },
  });

  if (error) throw new Error(error.message || "Failed to transcribe audio");
  if (data?.error) throw new Error(data.error);
  return { transcription: data.transcription || "", language: data.language || "unknown" };
}

export async function saveReport(
  userId: string,
  transcription: string,
  analysis: SpeechAnalysis
) {
  const { error } = await supabase.from("speech_reports").insert({
    user_id: userId,
    transcription,
    detected_language: analysis.detectedLanguage || "unknown",
    analysis: analysis as any,
    ielts_overall: analysis.ieltsScore?.overall ?? null,
  });
  if (error) throw error;
}
