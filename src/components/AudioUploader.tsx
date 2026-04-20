import { Upload, FileAudio, Loader2 } from "lucide-react";
import { useRef, useState } from "react";

interface AudioUploaderProps {
  onFileSelect: (file: File) => void;
  isTranscribing?: boolean;
}

export function AudioUploader({ onFileSelect, isTranscribing }: AudioUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFileName(file.name);
      onFileSelect(file);
    }
  };

  return (
    <div className="glass-card p-6 space-y-4">
      <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
        <FileAudio className="h-5 w-5 text-accent" />
        Upload Audio
      </h3>

      <div
        className="border-2 border-dashed border-border/70 rounded-lg p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
        onClick={() => !isTranscribing && inputRef.current?.click()}
      >
        {isTranscribing ? (
          <>
            <Loader2 className="h-8 w-8 mx-auto text-primary mb-2 animate-spin" />
            <p className="text-sm text-primary font-medium">Transcribing audio...</p>
            <p className="text-xs text-muted-foreground mt-1">This may take a moment</p>
          </>
        ) : (
          <>
            <Upload className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
            <p className="text-sm text-muted-foreground">Click to upload audio file</p>
            <p className="text-xs text-muted-foreground mt-1">MP3, WAV, WebM, OGG supported</p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={handleChange}
        />
      </div>

      {fileName && (
        <div className="flex items-center gap-2 bg-muted/50 rounded-lg px-4 py-2">
          <FileAudio className="h-4 w-4 text-primary" />
          <span className="text-sm text-foreground truncate">{fileName}</span>
        </div>
      )}
    </div>
  );
}
