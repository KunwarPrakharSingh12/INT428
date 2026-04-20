import { useState } from "react";
import type { SpeechAnalysis } from "@/types/speech";
import { Badge } from "@/components/ui/badge";
import { Lightbulb, ChevronDown, ChevronUp, Star, BookOpen, Mic, Brain, MessageSquare } from "lucide-react";

interface SuggestionBoxProps {
  analysis: SpeechAnalysis;
}

const categoryConfig: Record<string, { icon: React.ReactNode; label: string; color: string }> = {
  pronunciation: { icon: <Mic className="h-4 w-4" />, label: "Pronunciation", color: "bg-primary/10 text-primary border-primary/20" },
  grammar: { icon: <BookOpen className="h-4 w-4" />, label: "Grammar", color: "bg-success/10 text-success border-success/20" },
  vocabulary: { icon: <MessageSquare className="h-4 w-4" />, label: "Vocabulary", color: "bg-warning/10 text-warning border-warning/20" },
  confidence: { icon: <Brain className="h-4 w-4" />, label: "Confidence", color: "bg-[hsl(var(--emotion-confident))]/10 text-[hsl(var(--emotion-confident))] border-[hsl(var(--emotion-confident))]/20" },
  overall: { icon: <Star className="h-4 w-4" />, label: "Overall", color: "bg-secondary text-secondary-foreground border-border" },
};

export function SuggestionBox({ analysis }: SuggestionBoxProps) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const categories = Object.entries(analysis.suggestions).filter(([, items]) => items.length > 0);
  if (categories.length === 0) return null;

  // Priority score based on related metrics
  const getPriority = (category: string): "high" | "medium" | "low" => {
    const scores: Record<string, number> = {
      grammar: analysis.grammarAccuracy.score,
      pronunciation: analysis.ieltsScore?.pronunciation ? analysis.ieltsScore.pronunciation / 9 : 1,
      vocabulary: analysis.ieltsScore?.lexicalResource ? analysis.ieltsScore.lexicalResource / 9 : 1,
      confidence: analysis.confidenceLevel.score,
      overall: analysis.ieltsScore?.overall ? analysis.ieltsScore.overall / 9 : 1,
    };
    const s = scores[category] ?? 1;
    if (s < 0.5) return "high";
    if (s < 0.75) return "medium";
    return "low";
  };

  const priorityBadge: Record<string, string> = {
    high: "bg-destructive/20 text-destructive",
    medium: "bg-warning/20 text-warning",
    low: "bg-success/20 text-success",
  };

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex items-center gap-2">
        <Lightbulb className="h-5 w-5 text-warning" />
        <h4 className="font-semibold text-foreground">AI Improvement Suggestions</h4>
        <Badge variant="secondary" className="text-xs ml-auto">
          {categories.reduce((sum, [, items]) => sum + items.length, 0)} tips
        </Badge>
      </div>

      <div className="space-y-2">
        {categories.map(([category, items]) => {
          const config = categoryConfig[category] || categoryConfig.overall;
          const priority = getPriority(category);
          const isExpanded = expandedCategory === category;

          return (
            <div
              key={category}
              className={`rounded-xl border transition-all duration-200 ${config.color}`}
            >
              <button
                onClick={() => setExpandedCategory(isExpanded ? null : category)}
                className="w-full flex items-center gap-3 p-3 text-left"
              >
                {config.icon}
                <span className="text-sm font-medium flex-1">{config.label}</span>
                <Badge className={`text-[10px] ${priorityBadge[priority]}`}>
                  {priority} priority
                </Badge>
                <span className="text-xs text-muted-foreground">{items.length}</span>
                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {isExpanded && (
                <div className="px-3 pb-3 space-y-2 animate-in fade-in-0 slide-in-from-top-1 duration-200">
                  {items.map((item, i) => (
                    <div key={i} className="flex items-start gap-2 bg-background/50 rounded-lg p-2.5">
                      <span className="text-xs font-bold text-muted-foreground mt-0.5">{i + 1}</span>
                      <p className="text-xs text-foreground/80 leading-relaxed">{item}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
