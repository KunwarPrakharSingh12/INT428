import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Activity, ArrowLeft, Trash2, Eye } from "lucide-react";
import { toast } from "sonner";
import type { SpeechAnalysis } from "@/types/speech";
import { AnalysisResults } from "@/components/AnalysisResults";
import { AnalysisCharts } from "@/components/AnalysisCharts";
import { IeltsScoreCard } from "@/components/IeltsScoreCard";
import { ReportDownload } from "@/components/ReportDownload";

interface ReportRow {
  id: string;
  created_at: string;
  transcription: string;
  detected_language: string;
  analysis: SpeechAnalysis;
  ielts_overall: number | null;
}

export default function HistoryPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<ReportRow | null>(null);

  useEffect(() => {
    if (!user) return;
    const fetchReports = async () => {
      const { data, error } = await supabase
        .from("speech_reports")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) {
        toast.error("Failed to load reports");
      } else {
        setReports((data as unknown as ReportRow[]) || []);
      }
      setLoading(false);
    };
    fetchReports();
  }, [user]);

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("speech_reports").delete().eq("id", id);
    if (error) {
      toast.error("Failed to delete report");
    } else {
      setReports((prev) => prev.filter((r) => r.id !== id));
      if (selectedReport?.id === id) setSelectedReport(null);
      toast.success("Report deleted");
    }
  };

  if (selectedReport) {
    return (
      <div className="min-h-screen bg-background">
        <header className="border-b border-border/50 bg-card/50 backdrop-blur-xl sticky top-0 z-10">
          <div className="container max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
            <Button variant="ghost" onClick={() => setSelectedReport(null)} className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Back to History
            </Button>
            <ReportDownload analysis={selectedReport.analysis} />
          </div>
        </header>
        <main className="container max-w-6xl mx-auto px-4 py-6 space-y-6">
          <div className="flex items-center gap-3">
            <Badge variant="outline">{selectedReport.detected_language}</Badge>
            <span className="text-sm text-muted-foreground">
              {new Date(selectedReport.created_at).toLocaleString()}
            </span>
          </div>
          <IeltsScoreCard ielts={selectedReport.analysis.ieltsScore} />
          <AnalysisCharts analysis={selectedReport.analysis} />
          <AnalysisResults analysis={selectedReport.analysis} />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-xl sticky top-0 z-10">
        <div className="container max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary/20 flex items-center justify-center">
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <h1 className="text-lg font-bold text-foreground">Analysis History</h1>
          </div>
          <Button variant="outline" onClick={() => navigate("/")} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Back to Analyzer
          </Button>
        </div>
      </header>

      <main className="container max-w-6xl mx-auto px-4 py-6">
        {loading ? (
          <p className="text-center text-muted-foreground py-12">Loading reports...</p>
        ) : reports.length === 0 ? (
          <div className="text-center py-12 space-y-2">
            <p className="text-muted-foreground">No analysis reports yet.</p>
            <Button onClick={() => navigate("/")}>Start Analyzing</Button>
          </div>
        ) : (
          <div className="space-y-3">
            {reports.map((report) => (
              <div
                key={report.id}
                className="glass-card p-4 flex items-center justify-between gap-4 hover:border-primary/30 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground truncate">{report.transcription}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge variant="outline" className="text-xs">{report.detected_language}</Badge>
                    {report.ielts_overall && (
                      <span className="text-xs text-primary font-semibold">IELTS: {report.ielts_overall}</span>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {new Date(report.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setSelectedReport(report)}>
                    <Eye className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(report.id)} className="text-destructive">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
