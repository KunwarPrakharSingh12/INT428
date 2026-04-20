import type { SpeechAnalysis } from "@/types/speech";
import { Download, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { toast } from "sonner";

interface ReportDownloadProps {
  analysis: SpeechAnalysis;
}

export function ReportDownload({ analysis }: ReportDownloadProps) {
  const [generatingPdf, setGeneratingPdf] = useState(false);

  const downloadJSON = () => {
    const blob = new Blob([JSON.stringify(analysis, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `speech-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadHTML = async () => {
    setGeneratingPdf(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-report", {
        body: { analysis },
      });
      if (error) throw error;

      // Download as self-contained HTML file
      const blob = new Blob([data.html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `speech-report-${Date.now()}.html`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Report downloaded! Open in any browser, then use Print → Save as PDF if needed.");
    } catch (err: any) {
      toast.error(err.message || "Failed to generate report");
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={downloadHTML} disabled={generatingPdf} className="gap-2">
        <FileText className="h-3 w-3" /> {generatingPdf ? "Generating..." : "Report"}
      </Button>
      <Button variant="outline" size="sm" onClick={downloadJSON} className="gap-2">
        <Download className="h-3 w-3" /> JSON
      </Button>
    </div>
  );
}
