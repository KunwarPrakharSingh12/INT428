export interface SpeechAnalysis {
  detectedLanguage: string;
  transcription: string;
  sentiment: {
    label: string;
    confidence: number;
    explanation: string;
  };
  emotions: Array<{ emotion: string; intensity: number }>;
  keyTopics: string[];
  keywords: string[];
  grammarAccuracy: {
    score: number;
    errors: string[];
    corrections: string[];
  };
  fluencyClarity: {
    score: number;
    feedback: string;
  };
  confidenceLevel: {
    score: number;
    indicators: string[];
  };
  ieltsScore: {
    overall: number;
    fluencyCoherence: number;
    lexicalResource: number;
    grammarAccuracy: number;
    pronunciation: number;
    explanation: string;
  };
  suggestions: {
    pronunciation: string[];
    grammar: string[];
    vocabulary: string[];
    confidence: string[];
    overall: string[];
  };
}

export interface AnalysisReport {
  id: string;
  created_at: string;
  transcription: string;
  detected_language: string;
  analysis: SpeechAnalysis;
}
