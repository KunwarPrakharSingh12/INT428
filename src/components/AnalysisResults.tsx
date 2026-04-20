import type { SpeechAnalysis } from "@/types/speech";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, Brain, MessageSquare, BookOpen, Lightbulb } from "lucide-react";

interface AnalysisResultsProps {
  analysis: SpeechAnalysis;
}

const sentimentIcon = (label: string) => {
  if (label === "positive") return <TrendingUp className="h-4 w-4" />;
  if (label === "negative") return <TrendingDown className="h-4 w-4" />;
  return <Minus className="h-4 w-4" />;
};

const sentimentColor = (label: string) => {
  if (label === "positive") return "bg-success/20 text-success";
  if (label === "negative") return "bg-destructive/20 text-destructive";
  return "bg-muted text-muted-foreground";
};

const emotionColor = (emotion: string) => {
  const map: Record<string, string> = {
    happy: "bg-[hsl(var(--emotion-happy))]/20 text-[hsl(var(--emotion-happy))]",
    sad: "bg-[hsl(var(--emotion-sad))]/20 text-[hsl(var(--emotion-sad))]",
    angry: "bg-[hsl(var(--emotion-angry))]/20 text-[hsl(var(--emotion-angry))]",
    confident: "bg-[hsl(var(--emotion-confident))]/20 text-[hsl(var(--emotion-confident))]",
    nervous: "bg-[hsl(var(--emotion-nervous))]/20 text-[hsl(var(--emotion-nervous))]",
  };
  return map[emotion.toLowerCase()] || "bg-secondary text-secondary-foreground";
};

export function AnalysisResults({ analysis }: AnalysisResultsProps) {
  return (
    <div className="space-y-4">
      {/* Transcription */}
      <div className="glass-card p-5 space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="font-semibold text-foreground flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-primary" />
            Transcription
          </h4>
          <Badge variant="outline" className="text-xs">{analysis.detectedLanguage}</Badge>
        </div>
        <p className="text-sm text-foreground/80 leading-relaxed bg-muted/30 rounded-lg p-3">
          {analysis.transcription}
        </p>
      </div>

      {/* Sentiment & Emotions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-card p-5 space-y-3">
          <h4 className="font-semibold text-foreground flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" />
            Sentiment
          </h4>
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-sm font-medium ${sentimentColor(analysis.sentiment.label)}`}>
              {sentimentIcon(analysis.sentiment.label)}
              {analysis.sentiment.label}
            </span>
            <span className="text-xs text-muted-foreground">
              {(analysis.sentiment.confidence * 100).toFixed(0)}% confidence
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{analysis.sentiment.explanation}</p>
        </div>

        <div className="glass-card p-5 space-y-3">
          <h4 className="font-semibold text-foreground">Emotions</h4>
          <div className="flex flex-wrap gap-2">
            {analysis.emotions.map((e) => (
              <span
                key={e.emotion}
                className={`px-3 py-1 rounded-full text-xs font-medium ${emotionColor(e.emotion)}`}
              >
                {e.emotion} ({(e.intensity * 100).toFixed(0)}%)
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Topics & Keywords */}
      <div className="glass-card p-5 space-y-3">
        <h4 className="font-semibold text-foreground flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" />
          Key Topics & Keywords
        </h4>
        <div className="flex flex-wrap gap-2">
          {analysis.keyTopics.map((t) => (
            <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
          ))}
          {analysis.keywords.map((k) => (
            <Badge key={k} variant="outline" className="text-xs">{k}</Badge>
          ))}
        </div>
      </div>

      {/* Grammar, Fluency, Confidence */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <ScoreCard title="Grammar" score={analysis.grammarAccuracy.score} items={analysis.grammarAccuracy.errors} />
        <ScoreCard title="Fluency & Clarity" score={analysis.fluencyClarity.score} items={[analysis.fluencyClarity.feedback]} />
        <ScoreCard title="Confidence" score={analysis.confidenceLevel.score} items={analysis.confidenceLevel.indicators} />
      </div>

      {/* Suggestions */}
      <div className="glass-card p-5 space-y-3">
        <h4 className="font-semibold text-foreground flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-warning" />
          AI Suggestions
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Object.entries(analysis.suggestions).map(([category, items]) => (
            items.length > 0 && (
              <div key={category} className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs font-medium text-primary uppercase tracking-wider mb-1">{category}</p>
                <ul className="space-y-1">
                  {items.map((item, i) => (
                    <li key={i} className="text-xs text-foreground/80">• {item}</li>
                  ))}
                </ul>
              </div>
            )
          ))}
        </div>
      </div>
    </div>
  );
}

function ScoreCard({ title, score, items }: { title: string; score: number; items: string[] }) {
  const pct = score * 100;
  const color = pct >= 80 ? "text-success" : pct >= 60 ? "text-primary" : pct >= 40 ? "text-warning" : "text-destructive";

  return (
    <div className="glass-card p-4 space-y-2">
      <div className="flex items-center justify-between">
        <h5 className="text-sm font-medium text-foreground">{title}</h5>
        <span className={`text-lg font-bold ${color}`}>{pct.toFixed(0)}%</span>
      </div>
      <div className="w-full bg-muted rounded-full h-2">
        <div className={`h-2 rounded-full transition-all duration-500`} style={{ width: `${pct}%`, backgroundColor: `hsl(var(--primary))` }} />
      </div>
      {items.slice(0, 2).map((item, i) => (
        <p key={i} className="text-xs text-muted-foreground">• {item}</p>
      ))}
    </div>
  );
}
