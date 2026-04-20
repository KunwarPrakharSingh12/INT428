import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { toast } from "sonner";
import { format } from "date-fns";
import type { DateRange as RDPDateRange } from "react-day-picker";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { cn } from "@/lib/utils";
import {
  ArrowLeft, TrendingUp, TrendingDown, Minus, Award, Target,
  Zap, Activity, BarChart3, Sparkles, Download, Loader2,
  CalendarIcon, FileSpreadsheet,
} from "lucide-react";
import type { SpeechAnalysis } from "@/types/speech";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, AreaChart, Area, RadarChart, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, Radar, BarChart, Bar,
} from "recharts";

interface ReportRow {
  id: string;
  created_at: string;
  analysis: SpeechAnalysis;
  ielts_overall: number | null;
  detected_language: string;
  transcription: string;
}

const CHART_COLORS = {
  primary: "hsl(199, 89%, 55%)",
  accent: "hsl(160, 84%, 45%)",
  purple: "hsl(280, 70%, 60%)",
  amber: "hsl(38, 92%, 55%)",
  pink: "hsl(340, 82%, 60%)",
};

type DateRange = "7d" | "30d" | "90d" | "all" | "custom";

export default function ProgressPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>("all");
  const [customRange, setCustomRange] = useState<RDPDateRange | undefined>();
  const [exporting, setExporting] = useState(false);
  const [exportingCSV, setExportingCSV] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("ielts");
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("speech_reports")
      .select("*")
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (!error && data) setReports(data as unknown as ReportRow[]);
        setLoading(false);
      });
  }, [user]);

  const filteredReports = useMemo(() => {
    if (dateRange === "all") return reports;
    if (dateRange === "custom") {
      if (!customRange?.from) return reports;
      const from = customRange.from.getTime();
      const to = (customRange.to ?? customRange.from).getTime() + 24 * 60 * 60 * 1000 - 1;
      return reports.filter((r) => {
        const t = new Date(r.created_at).getTime();
        return t >= from && t <= to;
      });
    }
    const days = dateRange === "7d" ? 7 : dateRange === "30d" ? 30 : 90;
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return reports.filter((r) => new Date(r.created_at).getTime() >= cutoff);
  }, [reports, dateRange, customRange]);

  const chartData = useMemo(() => filteredReports.map((r, i) => ({
    name: new Date(r.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    fullDate: new Date(r.created_at).toLocaleString(),
    session: `#${i + 1}`,
    ielts: Number(r.analysis.ieltsScore?.overall ?? r.ielts_overall ?? 0),
    fluency: Number(r.analysis.ieltsScore?.fluencyCoherence ?? 0),
    lexical: Number(r.analysis.ieltsScore?.lexicalResource ?? 0),
    grammar: Number(r.analysis.ieltsScore?.grammarAccuracy ?? 0),
    pronunciation: Number(r.analysis.ieltsScore?.pronunciation ?? 0),
    grammarScore: Math.round((r.analysis.grammarAccuracy?.score ?? 0) * 100),
    fluencyScore: Math.round((r.analysis.fluencyClarity?.score ?? 0) * 100),
    confidence: Math.round((r.analysis.confidenceLevel?.score ?? 0) * 100),
  })), [filteredReports]);

  const stats = useMemo(() => {
    if (!chartData.length) return null;
    const last = chartData[chartData.length - 1];
    const first = chartData[0];
    const avgIelts = chartData.reduce((a, c) => a + c.ielts, 0) / chartData.length;
    const bestIelts = Math.max(...chartData.map((c) => c.ielts));
    const ieltsDelta = last.ielts - first.ielts;
    const confidenceDelta = last.confidence - first.confidence;
    const grammarDelta = last.grammarScore - first.grammarScore;
    return {
      avgIelts: avgIelts.toFixed(1),
      bestIelts: bestIelts.toFixed(1),
      latestIelts: last.ielts.toFixed(1),
      sessions: chartData.length,
      ieltsDelta,
      confidenceDelta,
      grammarDelta,
    };
  }, [chartData]);

  // Average across all sessions for radar
  const radarData = useMemo(() => {
    if (!chartData.length) return [];
    const avg = (k: keyof typeof chartData[0]) =>
      chartData.reduce((a, c) => a + (Number(c[k]) || 0), 0) / chartData.length;
    return [
      { metric: "Fluency", value: avg("fluency"), fullMark: 9 },
      { metric: "Lexical", value: avg("lexical"), fullMark: 9 },
      { metric: "Grammar", value: avg("grammar"), fullMark: 9 },
      { metric: "Pronunciation", value: avg("pronunciation"), fullMark: 9 },
    ];
  }, [chartData]);

  const TrendIcon = ({ delta }: { delta: number }) => {
    if (delta > 0.1) return <TrendingUp className="h-4 w-4 text-success" />;
    if (delta < -0.1) return <TrendingDown className="h-4 w-4 text-destructive" />;
    return <Minus className="h-4 w-4 text-muted-foreground" />;
  };

  const tooltipStyle = {
    background: "hsl(220 18% 10% / 0.95)",
    border: "1px solid hsl(220 14% 22%)",
    borderRadius: 12,
    boxShadow: "0 10px 40px hsl(0 0% 0% / 0.4)",
    backdropFilter: "blur(12px)",
  };

  const captureRef = async (el: HTMLElement) => {
    return html2canvas(el, {
      backgroundColor: "#0d1117",
      scale: 2,
      useCORS: true,
      logging: false,
    });
  };

  const addImageToPDF = (pdf: jsPDF, canvas: HTMLCanvasElement, isFirstPage: boolean) => {
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();
    const imgWidth = pdfWidth - 20;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    const imgData = canvas.toDataURL("image/png");

    if (!isFirstPage) pdf.addPage();
    pdf.setFillColor(13, 17, 23);
    pdf.rect(0, 0, pdfWidth, pdfHeight, "F");

    let position = 28;
    let heightLeft = imgHeight;
    pdf.addImage(imgData, "PNG", 10, position, imgWidth, imgHeight);
    heightLeft -= pdfHeight - position;

    while (heightLeft > 0) {
      pdf.addPage();
      pdf.setFillColor(13, 17, 23);
      pdf.rect(0, 0, pdfWidth, pdfHeight, "F");
      position = -(imgHeight - heightLeft);
      pdf.addImage(imgData, "PNG", 10, position + 5, imgWidth, imgHeight);
      heightLeft -= pdfHeight;
    }
  };

  const drawHeader = (pdf: jsPDF, subtitle: string) => {
    const pdfWidth = pdf.internal.pageSize.getWidth();
    pdf.setTextColor(255, 255, 255);
    pdf.setFontSize(18);
    pdf.text("Speech Progress Report", 10, 15);
    pdf.setFontSize(10);
    pdf.setTextColor(150, 150, 150);
    pdf.text(subtitle, 10, 22);
    pdf.setDrawColor(60, 60, 70);
    pdf.line(10, 24, pdfWidth - 10, 24);
  };

  const exportPDF = async () => {
    if (!chartData.length) {
      toast.error("Nothing to export yet");
      return;
    }
    setExporting(true);
    const originalTab = activeTab;
    try {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const subtitle = `Generated: ${new Date().toLocaleString()}  •  Sessions: ${chartData.length}  •  Range: ${dateRange === "custom" && customRange?.from
        ? `${format(customRange.from, "PP")} – ${format(customRange.to ?? customRange.from, "PP")}`
        : dateRange}`;

      const tabs = ["ielts", "metrics", "breakdown"];
      let isFirst = true;

      for (const tab of tabs) {
        setActiveTab(tab);
        // Allow Tabs + Recharts to render
        await new Promise((r) => setTimeout(r, 600));
        if (!exportRef.current) continue;
        const canvas = await captureRef(exportRef.current);
        addImageToPDF(pdf, canvas, isFirst);
        // Draw header on the first page of each tab section
        const totalPages = pdf.getNumberOfPages();
        // Find the page where this tab's first image was placed
        const tabStartPage = isFirst ? 1 : totalPages - Math.ceil(canvas.height * (pdf.internal.pageSize.getWidth() - 20) / canvas.width / pdf.internal.pageSize.getHeight());
        pdf.setPage(Math.max(1, tabStartPage));
        drawHeader(pdf, `${subtitle}  •  Section: ${tab.toUpperCase()}`);
        pdf.setPage(totalPages);
        isFirst = false;
      }

      pdf.save(`progress-report-${new Date().toISOString().split("T")[0]}.pdf`);
      toast.success("PDF exported with all sections");
    } catch (e) {
      console.error(e);
      toast.error("Failed to export PDF");
    } finally {
      setActiveTab(originalTab);
      setExporting(false);
    }
  };

  const exportCSV = () => {
    if (!filteredReports.length) {
      toast.error("No data to export");
      return;
    }
    setExportingCSV(true);
    try {
      const headers = [
        "Session", "Date", "Language", "IELTS Overall", "Fluency & Coherence",
        "Lexical Resource", "Grammar Accuracy", "Pronunciation",
        "Grammar Score (%)", "Fluency Score (%)", "Confidence Score (%)",
        "Sentiment", "Sentiment Confidence", "Top Emotion", "Key Topics",
        "Transcription Length",
      ];
      const escape = (v: unknown) => {
        const s = String(v ?? "");
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const rows = filteredReports.map((r, i) => {
        const a = r.analysis;
        const topEmotion = a.emotions?.length
          ? [...a.emotions].sort((x, y) => y.intensity - x.intensity)[0]
          : null;
        return [
          i + 1,
          new Date(r.created_at).toISOString(),
          r.detected_language,
          a.ieltsScore?.overall ?? r.ielts_overall ?? "",
          a.ieltsScore?.fluencyCoherence ?? "",
          a.ieltsScore?.lexicalResource ?? "",
          a.ieltsScore?.grammarAccuracy ?? "",
          a.ieltsScore?.pronunciation ?? "",
          Math.round((a.grammarAccuracy?.score ?? 0) * 100),
          Math.round((a.fluencyClarity?.score ?? 0) * 100),
          Math.round((a.confidenceLevel?.score ?? 0) * 100),
          a.sentiment?.label ?? "",
          a.sentiment?.confidence ?? "",
          topEmotion ? `${topEmotion.emotion} (${Math.round(topEmotion.intensity * 100)}%)` : "",
          (a.keyTopics ?? []).join("; "),
          (r.transcription ?? "").length,
        ].map(escape).join(",");
      });
      const csv = [headers.join(","), ...rows].join("\n");
      const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `progress-data-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success(`Exported ${rows.length} session${rows.length !== 1 ? "s" : ""} to CSV`);
    } catch (e) {
      console.error(e);
      toast.error("Failed to export CSV");
    } finally {
      setExportingCSV(false);
    }
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden">
      {/* Animated background gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,hsl(199_89%_48%/0.08),transparent_50%),radial-gradient(circle_at_80%_80%,hsl(280_70%_60%/0.08),transparent_50%)] pointer-events-none" />

      <header className="relative border-b border-border/50 bg-card/30 backdrop-blur-xl sticky top-0 z-10">
        <div className="container max-w-7xl mx-auto px-4 py-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary to-purple-500 flex items-center justify-center shadow-lg shadow-primary/30">
              <TrendingUp className="h-5 w-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">Progress Dashboard</h1>
              <p className="text-xs text-muted-foreground">Track your speaking improvement</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              onClick={exportCSV}
              disabled={exportingCSV || !filteredReports.length}
              className="gap-2"
            >
              {exportingCSV ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
              CSV
            </Button>
            <Button
              variant="default"
              onClick={exportPDF}
              disabled={exporting || !chartData.length}
              className="gap-2 bg-gradient-to-r from-primary to-purple-500 hover:opacity-90"
            >
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {exporting ? "Exporting..." : "PDF"}
            </Button>
            <Button variant="outline" onClick={() => navigate("/")} className="gap-2">
              <ArrowLeft className="h-4 w-4" /> Back
            </Button>
          </div>
        </div>
      </header>

      <main className="relative container max-w-7xl mx-auto px-4 py-6 space-y-6">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="flex flex-col items-center gap-3">
              <div className="h-12 w-12 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
              <p className="text-sm text-muted-foreground">Loading your progress...</p>
            </div>
          </div>
        ) : chartData.length === 0 ? (
          <div className="text-center py-24 space-y-4">
            <div className="h-20 w-20 mx-auto rounded-2xl bg-gradient-to-br from-primary/20 to-purple-500/20 flex items-center justify-center">
              <BarChart3 className="h-10 w-10 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">No data yet</h2>
              <p className="text-muted-foreground mt-1">Complete your first speech analysis to start tracking progress.</p>
            </div>
            <Button onClick={() => navigate("/")} className="gap-2">
              <Sparkles className="h-4 w-4" /> Analyze Speech
            </Button>
          </div>
        ) : chartData.length === 1 ? (
          <div className="text-center py-24 space-y-4">
            <div className="h-20 w-20 mx-auto rounded-2xl bg-gradient-to-br from-primary/20 to-purple-500/20 flex items-center justify-center">
              <Activity className="h-10 w-10 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-foreground">Just getting started!</h2>
              <p className="text-muted-foreground mt-1">Complete at least 2 sessions to unlock progress charts.</p>
              <p className="text-sm text-primary mt-2">Current IELTS: <span className="font-bold">{chartData[0].ielts.toFixed(1)}</span></p>
            </div>
            <Button onClick={() => navigate("/")} className="gap-2">
              <Sparkles className="h-4 w-4" /> Analyze Another
            </Button>
          </div>
        ) : (
          <>
            {/* Date Range Filter */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wide">Time range</p>
                <p className="text-sm font-medium text-foreground mt-0.5">
                  Showing {chartData.length} session{chartData.length !== 1 ? "s" : ""}
                  {dateRange === "custom" && customRange?.from && (
                    <> from {format(customRange.from, "PP")}{customRange.to ? ` to ${format(customRange.to, "PP")}` : ""}</>
                  )}
                  {dateRange !== "all" && dateRange !== "custom" && ` from the last ${dateRange === "7d" ? "7 days" : dateRange === "30d" ? "30 days" : "90 days"}`}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <ToggleGroup
                  type="single"
                  value={dateRange}
                  onValueChange={(v) => v && setDateRange(v as DateRange)}
                  className="bg-card/60 backdrop-blur-sm border border-border/50 rounded-lg p-1"
                >
                  <ToggleGroupItem value="7d" className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground text-xs h-8 px-3">7D</ToggleGroupItem>
                  <ToggleGroupItem value="30d" className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground text-xs h-8 px-3">30D</ToggleGroupItem>
                  <ToggleGroupItem value="90d" className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground text-xs h-8 px-3">90D</ToggleGroupItem>
                  <ToggleGroupItem value="all" className="data-[state=on]:bg-primary data-[state=on]:text-primary-foreground text-xs h-8 px-3">All</ToggleGroupItem>
                </ToggleGroup>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      variant={dateRange === "custom" ? "default" : "outline"}
                      size="sm"
                      className={cn(
                        "h-10 gap-2 text-xs",
                        dateRange === "custom" && "bg-primary text-primary-foreground"
                      )}
                    >
                      <CalendarIcon className="h-3.5 w-3.5" />
                      {dateRange === "custom" && customRange?.from
                        ? customRange.to
                          ? `${format(customRange.from, "MMM d")} – ${format(customRange.to, "MMM d")}`
                          : format(customRange.from, "MMM d")
                        : "Custom"}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                      mode="range"
                      selected={customRange}
                      onSelect={(range) => {
                        setCustomRange(range);
                        if (range?.from) setDateRange("custom");
                      }}
                      numberOfMonths={2}
                      disabled={(d) => d > new Date()}
                      initialFocus
                      className={cn("p-3 pointer-events-auto")}
                    />
                    <div className="p-2 border-t border-border flex justify-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => { setCustomRange(undefined); setDateRange("all"); }}
                      >
                        Clear
                      </Button>
                    </div>
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {chartData.length < 2 ? (
              <div className="text-center py-16 glass-card">
                <Activity className="h-12 w-12 text-primary mx-auto mb-3" />
                <p className="text-foreground font-medium">Not enough data in this range</p>
                <p className="text-sm text-muted-foreground mt-1">Try a wider date range or complete more sessions.</p>
              </div>
            ) : (
            <div ref={exportRef} className="space-y-6 bg-background p-2 rounded-xl">
            {/* Hero Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard
                icon={<Award className="h-5 w-5" />}
                label="Latest IELTS"
                value={stats!.latestIelts}
                gradient="from-primary to-cyan-400"
                trend={<><TrendIcon delta={stats!.ieltsDelta} /><span className="text-xs">{stats!.ieltsDelta > 0 ? "+" : ""}{stats!.ieltsDelta.toFixed(1)}</span></>}
              />
              <StatCard
                icon={<Target className="h-5 w-5" />}
                label="Best Score"
                value={stats!.bestIelts}
                gradient="from-emerald-500 to-green-400"
              />
              <StatCard
                icon={<Activity className="h-5 w-5" />}
                label="Average"
                value={stats!.avgIelts}
                gradient="from-purple-500 to-pink-500"
              />
              <StatCard
                icon={<Zap className="h-5 w-5" />}
                label="Sessions"
                value={String(stats!.sessions)}
                gradient="from-amber-500 to-orange-500"
              />
            </div>

            {/* Improvement Insights */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <InsightCard label="IELTS Growth" delta={stats!.ieltsDelta} suffix="" />
              <InsightCard label="Confidence Growth" delta={stats!.confidenceDelta} suffix="%" />
              <InsightCard label="Grammar Growth" delta={stats!.grammarDelta} suffix="%" />
            </div>

            {/* Tabbed Charts */}
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-3 max-w-md">
                <TabsTrigger value="ielts">IELTS Trend</TabsTrigger>
                <TabsTrigger value="metrics">Metrics</TabsTrigger>
                <TabsTrigger value="breakdown">Breakdown</TabsTrigger>
              </TabsList>

              <TabsContent value="ielts" className="space-y-4 mt-4">
                <ChartCard title="IELTS Score Evolution" subtitle="Your overall band score over time">
                  <ResponsiveContainer width="100%" height={340}>
                    <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="ieltsGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={CHART_COLORS.primary} stopOpacity={0.6} />
                          <stop offset="100%" stopColor={CHART_COLORS.primary} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                      <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                      <YAxis domain={[0, 9]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                      <Tooltip contentStyle={tooltipStyle} labelStyle={{ color: "hsl(var(--foreground))" }} />
                      <Area
                        type="monotone"
                        dataKey="ielts"
                        stroke={CHART_COLORS.primary}
                        strokeWidth={3}
                        fill="url(#ieltsGradient)"
                        name="Overall IELTS"
                        dot={{ r: 5, fill: CHART_COLORS.primary, strokeWidth: 2, stroke: "hsl(var(--background))" }}
                        activeDot={{ r: 7, fill: CHART_COLORS.primary }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard title="Sub-Skills Comparison" subtitle="All four IELTS criteria across sessions">
                  <ResponsiveContainer width="100%" height={340}>
                    <LineChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                      <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                      <YAxis domain={[0, 9]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                      <Line type="monotone" dataKey="fluency" stroke={CHART_COLORS.primary} strokeWidth={2.5} name="Fluency" dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="lexical" stroke={CHART_COLORS.accent} strokeWidth={2.5} name="Lexical" dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="grammar" stroke={CHART_COLORS.purple} strokeWidth={2.5} name="Grammar" dot={{ r: 4 }} />
                      <Line type="monotone" dataKey="pronunciation" stroke={CHART_COLORS.amber} strokeWidth={2.5} name="Pronunciation" dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>
              </TabsContent>

              <TabsContent value="metrics" className="space-y-4 mt-4">
                <ChartCard title="Performance Metrics Over Time" subtitle="Grammar, fluency & confidence percentages">
                  <ResponsiveContainer width="100%" height={340}>
                    <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={CHART_COLORS.primary} stopOpacity={0.5} />
                          <stop offset="100%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="g2" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={CHART_COLORS.accent} stopOpacity={0.5} />
                          <stop offset="100%" stopColor={CHART_COLORS.accent} stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="g3" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor={CHART_COLORS.purple} stopOpacity={0.5} />
                          <stop offset="100%" stopColor={CHART_COLORS.purple} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                      <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                      <YAxis domain={[0, 100]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                      <Tooltip contentStyle={tooltipStyle} />
                      <Legend wrapperStyle={{ fontSize: 12, paddingTop: 10 }} />
                      <Area type="monotone" dataKey="grammarScore" stroke={CHART_COLORS.primary} strokeWidth={2} fill="url(#g1)" name="Grammar %" />
                      <Area type="monotone" dataKey="fluencyScore" stroke={CHART_COLORS.accent} strokeWidth={2} fill="url(#g2)" name="Fluency %" />
                      <Area type="monotone" dataKey="confidence" stroke={CHART_COLORS.purple} strokeWidth={2} fill="url(#g3)" name="Confidence %" />
                    </AreaChart>
                  </ResponsiveContainer>
                </ChartCard>
              </TabsContent>

              <TabsContent value="breakdown" className="space-y-4 mt-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <ChartCard title="Skill Profile" subtitle="Average across all sessions">
                    <ResponsiveContainer width="100%" height={340}>
                      <RadarChart data={radarData}>
                        <PolarGrid stroke="hsl(var(--border))" />
                        <PolarAngleAxis dataKey="metric" tick={{ fill: "hsl(var(--foreground))", fontSize: 12 }} />
                        <PolarRadiusAxis angle={90} domain={[0, 9]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }} />
                        <Radar
                          name="Avg Score"
                          dataKey="value"
                          stroke={CHART_COLORS.primary}
                          fill={CHART_COLORS.primary}
                          fillOpacity={0.4}
                          strokeWidth={2}
                        />
                        <Tooltip contentStyle={tooltipStyle} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </ChartCard>

                  <ChartCard title="Latest Session" subtitle="Most recent breakdown">
                    <ResponsiveContainer width="100%" height={340}>
                      <BarChart
                        data={[
                          { name: "Fluency", value: chartData[chartData.length - 1].fluency, fill: CHART_COLORS.primary },
                          { name: "Lexical", value: chartData[chartData.length - 1].lexical, fill: CHART_COLORS.accent },
                          { name: "Grammar", value: chartData[chartData.length - 1].grammar, fill: CHART_COLORS.purple },
                          { name: "Pronun.", value: chartData[chartData.length - 1].pronunciation, fill: CHART_COLORS.amber },
                        ]}
                        margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.3} />
                        <XAxis dataKey="name" tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                        <YAxis domain={[0, 9]} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 12 }} />
                        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "hsl(var(--muted) / 0.3)" }} />
                        <Bar dataKey="value" radius={[8, 8, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartCard>
                </div>
              </TabsContent>
            </Tabs>
            </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function StatCard({
  icon, label, value, gradient, trend,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  gradient: string;
  trend?: React.ReactNode;
}) {
  return (
    <div className="relative group">
      <div className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-20 blur-xl rounded-2xl group-hover:opacity-30 transition-opacity`} />
      <div className="relative glass-card p-5 hover:border-primary/40 transition-all">
        <div className="flex items-center justify-between mb-3">
          <div className={`h-10 w-10 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center text-white shadow-lg`}>
            {icon}
          </div>
          {trend && <div className="flex items-center gap-1">{trend}</div>}
        </div>
        <p className="text-3xl font-bold text-foreground tracking-tight">{value}</p>
        <p className="text-xs text-muted-foreground mt-1">{label}</p>
      </div>
    </div>
  );
}

function InsightCard({ label, delta, suffix }: { label: string; delta: number; suffix: string }) {
  const positive = delta > 0;
  const neutral = Math.abs(delta) < 0.1;
  return (
    <div className="glass-card p-4 flex items-center justify-between">
      <div>
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-2xl font-bold mt-1 ${neutral ? "text-foreground" : positive ? "text-success" : "text-destructive"}`}>
          {positive && !neutral ? "+" : ""}{delta.toFixed(1)}{suffix}
        </p>
      </div>
      <div className={`h-12 w-12 rounded-full flex items-center justify-center ${neutral ? "bg-muted" : positive ? "bg-success/20" : "bg-destructive/20"}`}>
        {neutral ? <Minus className="h-5 w-5 text-muted-foreground" /> :
          positive ? <TrendingUp className="h-5 w-5 text-success" /> :
            <TrendingDown className="h-5 w-5 text-destructive" />}
      </div>
    </div>
  );
}

function ChartCard({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="glass-card p-5 hover:border-primary/30 transition-all">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
