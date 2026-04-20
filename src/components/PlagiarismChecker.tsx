import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, ShieldCheck, ShieldAlert, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

interface PlagiarismResult {
  originalityScore: number;
  overallVerdict: string;
  confidence: number;
  analysis: string;
  flaggedSections: Array<{ text: string; reason: string; severity: string }>;
  commonPhrases: string[];
  suggestions: string[];
}

interface PlagiarismCheckerProps {
  text: string;
}

const verdictConfig: Record<string, { icon: React.ReactNode; color: string; label: string }> = {
  original: { icon: <CheckCircle2 className="h-5 w-5" />, color: "text-success", label: "Original" },
  likely_original: { icon: <ShieldCheck className="h-5 w-5" />, color: "text-primary", label: "Likely Original" },
  potentially_plagiarized: { icon: <AlertTriangle className="h-5 w-5" />, color: "text-warning", label: "Potentially Plagiarized" },
  highly_suspicious: { icon: <ShieldAlert className="h-5 w-5" />, color: "text-destructive", label: "Highly Suspicious" },
};

const severityColor: Record<string, string> = {
  low: "bg-warning/20 text-warning",
  medium: "bg-[hsl(var(--emotion-nervous))]/20 text-[hsl(var(--emotion-nervous))]",
  high: "bg-destructive/20 text-destructive",
};

export function PlagiarismChecker({ text }: PlagiarismCheckerProps) {
  const [result, setResult] = useState<PlagiarismResult | null>(null);
  const [isChecking, setIsChecking] = useState(false);

  const handleCheck = async () => {
    if (!text.trim() || text.trim().length < 10) {
      toast.error("Text must be at least 10 characters to check.");
      return;
    }
    setIsChecking(true);
    try {
      const { data, error } = await supabase.functions.invoke("check-plagiarism", {
        body: { text },
      });
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);
      setResult(data.result);
      toast.success("Plagiarism check complete!");
    } catch (err: any) {
      toast.error(err.message || "Plagiarism check failed");
    } finally {
      setIsChecking(false);
    }
  };

  const verdict = result ? verdictConfig[result.overallVerdict] || verdictConfig.original : null;
  const pct = result ? (result.originalityScore * 100).toFixed(0) : 0;

  return (
    <div className="glass-card p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-foreground flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-primary" />
          Plagiarism Checker
        </h4>
        <Button size="sm" onClick={handleCheck} disabled={isChecking || !text.trim()} className="gap-2">
          {isChecking ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          {isChecking ? "Checking..." : "Check Plagiarism"}
        </Button>
      </div>

      {result && verdict && (
        <div className="space-y-4 animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
          {/* Score & Verdict */}
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20">
              <svg className="h-20 w-20 -rotate-90" viewBox="0 0 36 36">
                <path
                  className="text-muted"
                  d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <path
                  className={verdict.color}
                  d="M18 2.0845a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeDasharray={`${pct}, 100`}
                />
              </svg>
              <span className={`absolute inset-0 flex items-center justify-center text-sm font-bold ${verdict.color}`}>
                {pct}%
              </span>
            </div>
            <div>
              <div className={`flex items-center gap-2 text-lg font-semibold ${verdict.color}`}>
                {verdict.icon}
                {verdict.label}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Confidence: {(result.confidence * 100).toFixed(0)}%
              </p>
              <p className="text-sm text-foreground/80 mt-1">{result.analysis}</p>
            </div>
          </div>

          {/* Flagged sections */}
          {result.flaggedSections?.length > 0 && (
            <div className="space-y-2">
              <h5 className="text-sm font-medium text-foreground">Flagged Sections</h5>
              {result.flaggedSections.map((s, i) => (
                <div key={i} className="bg-muted/30 rounded-lg p-3 space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge className={`text-xs ${severityColor[s.severity] || ""}`}>{s.severity}</Badge>
                  </div>
                  <p className="text-xs text-foreground/80 italic">"{s.text}"</p>
                  <p className="text-xs text-muted-foreground">{s.reason}</p>
                </div>
              ))}
            </div>
          )}

          {/* Common phrases */}
          {result.commonPhrases?.length > 0 && (
            <div>
              <h5 className="text-sm font-medium text-foreground mb-2">Common Phrases Detected</h5>
              <div className="flex flex-wrap gap-2">
                {result.commonPhrases.map((p, i) => (
                  <Badge key={i} variant="outline" className="text-xs">{p}</Badge>
                ))}
              </div>
            </div>
          )}

          {/* Suggestions */}
          {result.suggestions?.length > 0 && (
            <div>
              <h5 className="text-sm font-medium text-foreground mb-2">How to Improve Originality</h5>
              <ul className="space-y-1">
                {result.suggestions.map((s, i) => (
                  <li key={i} className="text-xs text-foreground/80">• {s}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
