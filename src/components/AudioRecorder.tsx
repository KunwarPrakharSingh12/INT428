import { Mic, Square } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AudioRecorderProps {
  isRecording: boolean;
  onStart: () => void;
  onStop: () => void;
  transcript: string;
}

export function AudioRecorder({ isRecording, onStart, onStop, transcript }: AudioRecorderProps) {
  return (
    <div className="glass-card p-6 space-y-4">
      <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
        <Mic className="h-5 w-5 text-primary" />
        Live Recording
      </h3>

      <div className="flex items-center gap-4">
        {!isRecording ? (
          <Button onClick={onStart} className="gap-2">
            <Mic className="h-4 w-4" />
            Start Recording
          </Button>
        ) : (
          <Button onClick={onStop} variant="destructive" className="gap-2 pulse-recording">
            <Square className="h-4 w-4" />
            Stop Recording
          </Button>
        )}

        {isRecording && (
          <div className="flex items-center gap-1">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="w-1 bg-primary rounded-full waveform-bar"
                style={{ animationDelay: `${i * 0.15}s`, height: "16px" }}
              />
            ))}
            <span className="ml-2 text-sm text-destructive font-medium">Recording...</span>
          </div>
        )}
      </div>

      {transcript && (
        <div className="bg-muted/50 rounded-lg p-4 max-h-40 overflow-y-auto">
          <p className="text-xs text-muted-foreground mb-1 uppercase tracking-wider">Live Transcription</p>
          <p className="text-sm text-foreground leading-relaxed">{transcript}</p>
        </div>
      )}
    </div>
  );
}
