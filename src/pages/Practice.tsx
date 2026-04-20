import { useState, useCallback, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useAuth } from "@/contexts/AuthContext";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { analyzeSpeech, saveReport } from "@/lib/api";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  ArrowLeft, Mic, Square, Play, RotateCcw, Timer, Sparkles, Loader2, Save,
  BookOpen, MessageSquare, Lightbulb, Globe
} from "lucide-react";
import type { SpeechAnalysis } from "@/types/speech";
import { AnalysisResults } from "@/components/AnalysisResults";
import { IeltsScoreCard } from "@/components/IeltsScoreCard";
import { AnalysisCharts } from "@/components/AnalysisCharts";
import { SuggestionBox } from "@/components/SuggestionBox";

type Difficulty = "beginner" | "intermediate" | "advanced";
type Category = "general" | "academic" | "professional" | "creative";

const TIMER_OPTIONS = [60, 120, 180, 300];

export default function PracticePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isRecording, startRecording, stopRecording, transcript } = useAudioRecorder();

  const [prompt, setPrompt] = useState<string | null>(null);
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [difficulty, setDifficulty] = useState<Difficulty>("intermediate");
  const [category, setCategory] = useState<Category>("general");
  const [timerDuration, setTimerDuration] = useState(120);
  const [timeLeft, setTimeLeft] = useState(0);
  const [timerActive, setTimerActive] = useState(false);
  const [sessionDone, setSessionDone] = useState(false);
  const [analysis, setAnalysis] = useState<SpeechAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [saved, setSaved] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Timer logic
  useEffect(() => {
    if (timerActive && timeLeft > 0) {
      intervalRef.current = setInterval(() => {
        setTimeLeft((t) => {
          if (t <= 1) {
            setTimerActive(false);
            setSessionDone(true);
            if (isRecording) stopRecording();
            toast.info("Time's up! Your session has ended.");
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [timerActive, timeLeft, isRecording, stopRecording]);

  const generatePrompt = useCallback(async () => {
    setLoadingPrompt(true);
    setPrompt(null);
    setAnalysis(null);
    setSessionDone(false);
    setSaved(false);
    try {
      const { data, error } = await supabase.functions.invoke("generate-practice-prompt", {
        body: { difficulty, category },
      });
      if (error) throw error;
      setPrompt(data.prompt);
    } catch (err: any) {
      toast.error(err.message || "Failed to generate prompt");
    } finally {
      setLoadingPrompt(false);
    }
  }, [difficulty, category]);

  const startSession = useCallback(async () => {
    setTimeLeft(timerDuration);
    setTimerActive(true);
    setSessionDone(false);
    setAnalysis(null);
    setSaved(false);
    await startRecording();
  }, [timerDuration, startRecording]);

  const endSession = useCallback(() => {
    setTimerActive(false);
    setSessionDone(true);
    if (isRecording) stopRecording();
  }, [isRecording, stopRecording]);

  const handleAnalyze = useCallback(async () => {
    if (!transcript.trim()) {
      toast.error("No speech detected. Try again.");
      return;
    }
    setIsAnalyzing(true);
    try {
      const result = await analyzeSpeech(transcript);
      setAnalysis(result);
      toast.success("Analysis complete!");
    } catch (err: any) {
      toast.error(err.message || "Analysis failed");
    } finally {
      setIsAnalyzing(false);
    }
  }, [transcript]);

  const handleSave = useCallback(async () => {
    if (!analysis || !user) return;
    try {
      await saveReport(user.id, analysis.transcription, analysis);
      setSaved(true);
      toast.success("Practice session saved!");
    } catch (err: any) {
      toast.error(err.message || "Failed to save");
    }
  }, [analysis, user]);

  const resetSession = () => {
    setPrompt(null);
    setAnalysis(null);
    setSessionDone(false);
    setTimerActive(false);
    setTimeLeft(0);
    setSaved(false);
  };

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, "0")}`;
  const progress = timerDuration > 0 ? ((timerDuration - timeLeft) / timerDuration) * 100 : 0;

  const categoryIcons: Record<Category, React.ReactNode> = {
    general: <MessageSquare className="h-4 w-4" />,
    academic: <BookOpen className="h-4 w-4" />,
    professional: <Globe className="h-4 w-4" />,
    creative: <Lightbulb className="h-4 w-4" />,
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-xl sticky top-0 z-10">
        <div className="container max-w-4xl mx-auto px-4 py-4 flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-lg font-bold text-foreground">Practice Mode</h1>
            <p className="text-xs text-muted-foreground">AI-generated prompts with timed sessions</p>
          </div>
        </div>
      </header>

      <main className="container max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Settings */}
        {!prompt && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-primary" /> Configure Your Practice
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              {/* Difficulty */}
              <div>
                <label className="text-sm font-medium text-foreground mb-2 block">Difficulty</label>
                <div className="flex gap-2">
                  {(["beginner", "intermediate", "advanced"] as Difficulty[]).map((d) => (
                    <Button
                      key={d}
                      variant={difficulty === d ? "default" : "outline"}
                      size="sm"
                      onClick={() => setDifficulty(d)}
                      className="capitalize"
                    >
                      {d}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="text-sm font-medium text-foreground mb-2 block">Topic Category</label>
                <div className="flex gap-2 flex-wrap">
                  {(["general", "academic", "professional", "creative"] as Category[]).map((c) => (
                    <Button
                      key={c}
                      variant={category === c ? "default" : "outline"}
                      size="sm"
                      onClick={() => setCategory(c)}
                      className="capitalize gap-1"
                    >
                      {categoryIcons[c]} {c}
                    </Button>
                  ))}
                </div>
              </div>

              {/* Timer */}
              <div>
                <label className="text-sm font-medium text-foreground mb-2 block">
                  <Timer className="h-4 w-4 inline mr-1" /> Timer Duration
                </label>
                <div className="flex gap-2">
                  {TIMER_OPTIONS.map((t) => (
                    <Button
                      key={t}
                      variant={timerDuration === t ? "default" : "outline"}
                      size="sm"
                      onClick={() => setTimerDuration(t)}
                    >
                      {t >= 60 ? `${t / 60} min` : `${t}s`}
                    </Button>
                  ))}
                </div>
              </div>

              <Button onClick={generatePrompt} disabled={loadingPrompt} className="w-full gap-2">
                {loadingPrompt ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {loadingPrompt ? "Generating Prompt..." : "Generate Speaking Prompt"}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Prompt & Recording */}
        {prompt && (
          <>
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="pt-6">
                <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">Your Speaking Prompt</p>
                <p className="text-foreground text-lg leading-relaxed font-medium">{prompt}</p>
                <div className="flex gap-2 mt-4 flex-wrap">
                  <span className="text-xs bg-muted px-2 py-1 rounded capitalize">{difficulty}</span>
                  <span className="text-xs bg-muted px-2 py-1 rounded capitalize">{category}</span>
                  <span className="text-xs bg-muted px-2 py-1 rounded">{formatTime(timerDuration)}</span>
                </div>
              </CardContent>
            </Card>

            {/* Timer bar */}
            {(timerActive || sessionDone) && (
              <Card>
                <CardContent className="pt-6 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-medium text-foreground flex items-center gap-2">
                      <Timer className="h-4 w-4 text-primary" />
                      {sessionDone ? "Session Complete" : "Time Remaining"}
                    </span>
                    <span className="text-2xl font-mono font-bold text-primary">{formatTime(timeLeft)}</span>
                  </div>
                  <Progress value={progress} className="h-2" />
                </CardContent>
              </Card>
            )}

            {/* Controls */}
            <div className="flex justify-center gap-3 flex-wrap">
              {!timerActive && !sessionDone && (
                <Button size="lg" onClick={startSession} className="gap-2">
                  <Play className="h-4 w-4" /> Start Session
                </Button>
              )}
              {timerActive && (
                <Button size="lg" variant="destructive" onClick={endSession} className="gap-2">
                  <Square className="h-4 w-4" /> End Session
                </Button>
              )}
              {sessionDone && (
                <>
                  <Button
                    size="lg"
                    onClick={handleAnalyze}
                    disabled={isAnalyzing || !transcript.trim()}
                    className="gap-2"
                  >
                    {isAnalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {isAnalyzing ? "Analyzing..." : "Analyze My Speech"}
                  </Button>
                  {analysis && !saved && (
                    <Button size="lg" variant="outline" onClick={handleSave} className="gap-2">
                      <Save className="h-4 w-4" /> Save
                    </Button>
                  )}
                  <Button size="lg" variant="ghost" onClick={resetSession} className="gap-2">
                    <RotateCcw className="h-4 w-4" /> New Session
                  </Button>
                </>
              )}
            </div>

            {/* Live transcript */}
            {(isRecording || transcript) && (
              <Card>
                <CardContent className="pt-6">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                    {isRecording ? "🔴 Live Transcription" : "Your Speech"}
                  </p>
                  <p className="text-sm text-foreground leading-relaxed bg-muted/30 p-4 rounded-lg min-h-[60px]">
                    {transcript || "Listening..."}
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Analysis results */}
            {analysis && (
              <div className="space-y-6 animate-in fade-in-0 slide-in-from-bottom-4 duration-500">
                <IeltsScoreCard ielts={analysis.ieltsScore} />
                <AnalysisCharts analysis={analysis} />
                <SuggestionBox analysis={analysis} />
                <AnalysisResults analysis={analysis} />
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
