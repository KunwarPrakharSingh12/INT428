import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAudioRecorder } from "@/hooks/useAudioRecorder";
import { analyzeSpeech, transcribeAudio, saveReport } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { AudioRecorder } from "@/components/AudioRecorder";
import { AudioUploader } from "@/components/AudioUploader";
import { AnalysisResults } from "@/components/AnalysisResults";
import { AnalysisCharts } from "@/components/AnalysisCharts";
import { IeltsScoreCard } from "@/components/IeltsScoreCard";
import { ReportDownload } from "@/components/ReportDownload";
import { LanguageSelector } from "@/components/LanguageSelector";
import { PlagiarismChecker } from "@/components/PlagiarismChecker";
import { SuggestionBox } from "@/components/SuggestionBox";
import { Button } from "@/components/ui/button";
import { Loader2, Sparkles, Activity, History, LogOut, Save, TrendingUp, GitCompareArrows, BookOpen } from "lucide-react";
import { toast } from "sonner";
import type { SpeechAnalysis } from "@/types/speech";

const Index = () => {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const { isRecording, startRecording, stopRecording, transcript } = useAudioRecorder();
  const [manualText, setManualText] = useState("");
  const [analysis, setAnalysis] = useState<SpeechAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [language, setLanguage] = useState("auto");
  const [saved, setSaved] = useState(false);

  const handleAnalyze = useCallback(async (text: string) => {
    if (!text.trim()) {
      toast.error("No text to analyze. Please record or type something first.");
      return;
    }
    setIsAnalyzing(true);
    setSaved(false);
    try {
      const result = await analyzeSpeech(text, language);
      setAnalysis(result);
      toast.success("Analysis complete!");
    } catch (err: any) {
      toast.error(err.message || "Analysis failed");
    } finally {
      setIsAnalyzing(false);
    }
  }, [language]);

  const handleSave = useCallback(async () => {
    if (!analysis || !user) return;
    try {
      await saveReport(user.id, analysis.transcription, analysis);
      setSaved(true);
      toast.success("Report saved to your history!");
    } catch (err: any) {
      toast.error(err.message || "Failed to save report");
    }
  }, [analysis, user]);

  const handleFileSelect = useCallback(async (file: File) => {
    setIsTranscribing(true);
    try {
      toast.info("Transcribing audio file...");
      const { transcription, language: detectedLang } = await transcribeAudio(file);
      if (transcription) {
        setManualText(transcription);
        if (detectedLang && detectedLang !== "unknown") {
          setLanguage(detectedLang.toLowerCase());
        }
        toast.success("Audio transcribed! Click 'Analyze Speech' to continue.");
      } else {
        toast.error("Could not transcribe audio. Try pasting text manually.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to transcribe audio");
    } finally {
      setIsTranscribing(false);
    }
  }, []);

  const activeText = transcript || manualText;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-xl sticky top-0 z-10">
        <div className="container max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-primary/20 flex items-center justify-center">
              <Activity className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground">SpeechAI Analyzer</h1>
              <p className="text-xs text-muted-foreground">AI-Powered Multilingual Speech Analysis</p>
            </div>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {analysis && <ReportDownload analysis={analysis} />}
            <Button variant="ghost" size="sm" onClick={() => navigate("/history")} className="gap-1">
              <History className="h-4 w-4" /> History
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/progress")} className="gap-1">
              <TrendingUp className="h-4 w-4" /> Progress
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/compare")} className="gap-1">
              <GitCompareArrows className="h-4 w-4" /> Compare
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate("/practice")} className="gap-1">
              <BookOpen className="h-4 w-4" /> Practice
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut} className="gap-1 text-muted-foreground">
              <LogOut className="h-4 w-4" /> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="container max-w-6xl mx-auto px-4 py-6 space-y-6">
        <div className="flex items-center justify-between">
          <LanguageSelector value={language} onChange={setLanguage} />
          <p className="text-xs text-muted-foreground">Signed in as {user?.email}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AudioRecorder
            isRecording={isRecording}
            onStart={startRecording}
            onStop={stopRecording}
            transcript={transcript}
          />
          <AudioUploader onFileSelect={handleFileSelect} isTranscribing={isTranscribing} />
        </div>

        <div className="glass-card p-5 space-y-3">
          <h3 className="text-sm font-medium text-foreground">Or paste/type text directly</h3>
          <textarea
            className="w-full bg-muted/30 border border-border/50 rounded-lg p-3 text-sm text-foreground placeholder:text-muted-foreground resize-none focus:outline-none focus:ring-1 focus:ring-primary"
            rows={4}
            placeholder="Type or paste speech text here..."
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
          />
        </div>

        <div className="flex justify-center gap-3">
          <Button
            size="lg"
            onClick={() => handleAnalyze(activeText)}
            disabled={isAnalyzing || isTranscribing || !activeText.trim()}
            className="gap-2 px-8"
          >
            {isAnalyzing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing with AI...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Analyze Speech
              </>
            )}
          </Button>
          {analysis && !saved && (
            <Button size="lg" variant="outline" onClick={handleSave} className="gap-2">
              <Save className="h-4 w-4" /> Save Report
            </Button>
          )}
        </div>

        {analysis && (
          <div className="space-y-6 animate-in fade-in-0 slide-in-from-bottom-4 duration-500">
            <IeltsScoreCard ielts={analysis.ieltsScore} />
            <AnalysisCharts analysis={analysis} />
            <SuggestionBox analysis={analysis} />
            <PlagiarismChecker text={analysis.transcription} />
            <AnalysisResults analysis={analysis} />
          </div>
        )}
      </main>
    </div>
  );
};

export default Index;
