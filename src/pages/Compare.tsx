import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, GitCompareArrows } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { SpeechAnalysis } from "@/types/speech";
import { IeltsScoreCard } from "@/components/IeltsScoreCard";
import { AnalysisCharts } from "@/components/AnalysisCharts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ReportRow {
  id: string;
  created_at: string;
  transcription: string;
  detected_language: string;
  analysis: SpeechAnalysis;
  ielts_overall: number | null;
}

export default function ComparePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [leftId, setLeftId] = useState<string>("");
  const [rightId, setRightId] = useState<string>("");

  useEffect(() => {
    if (!user) return;
    supabase
      .from("speech_reports")
      .select("*")
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (!error && data) {
          const rows = data as unknown as ReportRow[];
          setReports(rows);
          if (rows.length >= 2) {
            setLeftId(rows[1].id);
            setRightId(rows[0].id);
          }
        }
        setLoading(false);
      });
  }, [user]);

  const left = reports.find((r) => r.id === leftId);
  const right = reports.find((r) => r.id === rightId);

  const label = (r: ReportRow) =>
    `${new Date(r.created_at).toLocaleDateString()} — ${r.transcription.slice(0, 40)}...`;

  const ScoreCompare = ({ labelText, leftVal, rightVal }: { labelText: string; leftVal: number; rightVal: number }) => {
    const diff = rightVal - leftVal;
    return (
      <div className="flex items-center justify-between py-2 border-b border-border/30">
        <span className="text-sm text-muted-foreground">{labelText}</span>
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium text-foreground">{leftVal.toFixed(1)}</span>
          <span className={`text-xs font-semibold ${diff > 0 ? "text-green-400" : diff < 0 ? "text-red-400" : "text-muted-foreground"}`}>
            {diff > 0 ? `+${diff.toFixed(1)}` : diff.toFixed(1)}
          </span>
          <span className="text-sm font-medium text-foreground">{rightVal.toFixed(1)}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-xl sticky top-0 z-10">
        <div className="container max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary/20 flex items-center justify-center">
              <GitCompareArrows className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-lg font-bold text-foreground">Compare Analyses</h1>
          </div>
          <Button variant="outline" onClick={() => navigate("/")} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Back
          </Button>
        </div>
      </header>

      <main className="container max-w-6xl mx-auto px-4 py-6 space-y-6">
        {loading ? (
          <p className="text-center text-muted-foreground py-12">Loading...</p>
        ) : reports.length < 2 ? (
          <div className="text-center py-12 space-y-2">
            <p className="text-muted-foreground">Need at least 2 saved analyses to compare.</p>
            <Button onClick={() => navigate("/")}>Analyze Speech</Button>
          </div>
        ) : (
          <>
            {/* Selectors */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Analysis A</label>
                <Select value={leftId} onValueChange={setLeftId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {reports.map((r) => (
                      <SelectItem key={r.id} value={r.id}>{label(r)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium text-foreground">Analysis B</label>
                <Select value={rightId} onValueChange={setRightId}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {reports.map((r) => (
                      <SelectItem key={r.id} value={r.id}>{label(r)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {left && right && (
              <>
                {/* Score Comparison */}
                <div className="glass-card p-5 space-y-1">
                  <h3 className="text-sm font-semibold text-foreground mb-3">IELTS Score Comparison</h3>
                  <div className="flex justify-between text-xs text-muted-foreground mb-2">
                    <span>Analysis A</span>
                    <span>Difference</span>
                    <span>Analysis B</span>
                  </div>
                  <ScoreCompare labelText="Overall" leftVal={left.analysis.ieltsScore?.overall ?? 0} rightVal={right.analysis.ieltsScore?.overall ?? 0} />
                  <ScoreCompare labelText="Fluency & Coherence" leftVal={left.analysis.ieltsScore?.fluencyCoherence ?? 0} rightVal={right.analysis.ieltsScore?.fluencyCoherence ?? 0} />
                  <ScoreCompare labelText="Lexical Resource" leftVal={left.analysis.ieltsScore?.lexicalResource ?? 0} rightVal={right.analysis.ieltsScore?.lexicalResource ?? 0} />
                  <ScoreCompare labelText="Grammar" leftVal={left.analysis.ieltsScore?.grammarAccuracy ?? 0} rightVal={right.analysis.ieltsScore?.grammarAccuracy ?? 0} />
                  <ScoreCompare labelText="Pronunciation" leftVal={left.analysis.ieltsScore?.pronunciation ?? 0} rightVal={right.analysis.ieltsScore?.pronunciation ?? 0} />
                </div>

                {/* Metrics Comparison */}
                <div className="glass-card p-5 space-y-1">
                  <h3 className="text-sm font-semibold text-foreground mb-3">Performance Metrics</h3>
                  <ScoreCompare labelText="Grammar Accuracy" leftVal={(left.analysis.grammarAccuracy?.score ?? 0) * 100} rightVal={(right.analysis.grammarAccuracy?.score ?? 0) * 100} />
                  <ScoreCompare labelText="Fluency & Clarity" leftVal={(left.analysis.fluencyClarity?.score ?? 0) * 100} rightVal={(right.analysis.fluencyClarity?.score ?? 0) * 100} />
                  <ScoreCompare labelText="Confidence" leftVal={(left.analysis.confidenceLevel?.score ?? 0) * 100} rightVal={(right.analysis.confidenceLevel?.score ?? 0) * 100} />
                  <ScoreCompare labelText="Sentiment Confidence" leftVal={(left.analysis.sentiment?.confidence ?? 0) * 100} rightVal={(right.analysis.sentiment?.confidence ?? 0) * 100} />
                </div>

                {/* Side by side details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-foreground">Analysis A Details</h3>
                    <div className="glass-card p-4 space-y-2">
                      <div className="flex gap-2">
                        <Badge variant="outline">{left.detected_language}</Badge>
                        <Badge variant="secondary">{left.analysis.sentiment?.label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-3">{left.transcription}</p>
                      <p className="text-xs text-muted-foreground">Emotions: {left.analysis.emotions?.map(e => e.emotion).join(", ")}</p>
                      <p className="text-xs text-muted-foreground">Topics: {left.analysis.keyTopics?.join(", ")}</p>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-foreground">Analysis B Details</h3>
                    <div className="glass-card p-4 space-y-2">
                      <div className="flex gap-2">
                        <Badge variant="outline">{right.detected_language}</Badge>
                        <Badge variant="secondary">{right.analysis.sentiment?.label}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-3">{right.transcription}</p>
                      <p className="text-xs text-muted-foreground">Emotions: {right.analysis.emotions?.map(e => e.emotion).join(", ")}</p>
                      <p className="text-xs text-muted-foreground">Topics: {right.analysis.keyTopics?.join(", ")}</p>
                    </div>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
