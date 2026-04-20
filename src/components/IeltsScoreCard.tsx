import type { SpeechAnalysis } from "@/types/speech";
import { Award } from "lucide-react";

interface ScoreCardProps {
  ielts: SpeechAnalysis["ieltsScore"];
}

export function IeltsScoreCard({ ielts }: ScoreCardProps) {
  const scoreColor = (s: number) => {
    if (s >= 7) return "text-success";
    if (s >= 5.5) return "text-primary";
    if (s >= 4) return "text-warning";
    return "text-destructive";
  };

  const categories = [
    { label: "Fluency & Coherence", score: ielts.fluencyCoherence },
    { label: "Lexical Resource", score: ielts.lexicalResource },
    { label: "Grammar Accuracy", score: ielts.grammarAccuracy },
    { label: "Pronunciation", score: ielts.pronunciation },
  ];

  return (
    <div className="glass-card p-6 glow-primary space-y-4">
      <h4 className="font-semibold text-foreground flex items-center gap-2">
        <Award className="h-5 w-5 text-primary" />
        IELTS-Style Speaking Score
      </h4>

      <div className="flex items-center gap-6">
        <div className="relative w-28 h-28 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
            <circle
              cx="50" cy="50" r="42" fill="none"
              stroke="hsl(var(--primary))" strokeWidth="8"
              strokeDasharray={`${(ielts.overall / 9) * 264} 264`}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className={`text-3xl font-bold ${scoreColor(ielts.overall)}`}>{ielts.overall}</span>
            <span className="text-xs text-muted-foreground">/ 9.0</span>
          </div>
        </div>

        <div className="flex-1 space-y-2">
          {categories.map((c) => (
            <div key={c.label} className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground">{c.label}</span>
              <span className={`text-sm font-semibold ${scoreColor(c.score)}`}>{c.score}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-muted-foreground bg-muted/30 rounded-lg p-3">{ielts.explanation}</p>
    </div>
  );
}
