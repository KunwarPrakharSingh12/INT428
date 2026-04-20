import type { SpeechAnalysis } from "@/types/speech";
import {
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";

interface AnalysisChartsProps {
  analysis: SpeechAnalysis;
}

const COLORS = [
  "hsl(199, 89%, 48%)", "hsl(160, 84%, 39%)", "hsl(38, 92%, 50%)",
  "hsl(0, 72%, 51%)", "hsl(217, 91%, 60%)", "hsl(48, 96%, 53%)"
];

export function AnalysisCharts({ analysis }: AnalysisChartsProps) {
  const ieltsData = [
    { subject: "Fluency", score: analysis.ieltsScore.fluencyCoherence, fullMark: 9 },
    { subject: "Lexical", score: analysis.ieltsScore.lexicalResource, fullMark: 9 },
    { subject: "Grammar", score: analysis.ieltsScore.grammarAccuracy, fullMark: 9 },
    { subject: "Pronunciation", score: analysis.ieltsScore.pronunciation, fullMark: 9 },
  ];

  const emotionData = analysis.emotions.map((e) => ({
    name: e.emotion,
    value: Math.round(e.intensity * 100),
  }));

  const metricsData = [
    { name: "Grammar", score: Math.round(analysis.grammarAccuracy.score * 100) },
    { name: "Fluency", score: Math.round(analysis.fluencyClarity.score * 100) },
    { name: "Confidence", score: Math.round(analysis.confidenceLevel.score * 100) },
    { name: "Sentiment", score: Math.round(analysis.sentiment.confidence * 100) },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Radar Chart - IELTS Scores */}
      <div className="glass-card p-5 space-y-2">
        <h4 className="text-sm font-semibold text-foreground">IELTS Score Breakdown</h4>
        <ResponsiveContainer width="100%" height={220}>
          <RadarChart data={ieltsData}>
            <PolarGrid stroke="hsl(220, 14%, 18%)" />
            <PolarAngleAxis dataKey="subject" tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 11 }} />
            <PolarRadiusAxis angle={30} domain={[0, 9]} tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 10 }} />
            <Radar name="Score" dataKey="score" stroke="hsl(199, 89%, 48%)" fill="hsl(199, 89%, 48%)" fillOpacity={0.3} />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      {/* Bar Chart - Performance Metrics */}
      <div className="glass-card p-5 space-y-2">
        <h4 className="text-sm font-semibold text-foreground">Performance Metrics</h4>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={metricsData}>
            <XAxis dataKey="name" tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 11 }} />
            <YAxis domain={[0, 100]} tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 10 }} />
            <Tooltip
              contentStyle={{ backgroundColor: "hsl(220, 18%, 10%)", border: "1px solid hsl(220, 14%, 18%)", borderRadius: 8 }}
              labelStyle={{ color: "hsl(210, 20%, 92%)" }}
            />
            <Bar dataKey="score" radius={[4, 4, 0, 0]}>
              {metricsData.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Pie Chart - Emotions */}
      <div className="glass-card p-5 space-y-2">
        <h4 className="text-sm font-semibold text-foreground">Emotion Distribution</h4>
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={emotionData}
              cx="50%" cy="50%"
              innerRadius={40} outerRadius={70}
              paddingAngle={4}
              dataKey="value"
            >
              {emotionData.map((_, i) => (
                <Cell key={i} fill={COLORS[i % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{ backgroundColor: "hsl(220, 18%, 10%)", border: "1px solid hsl(220, 14%, 18%)", borderRadius: 8 }}
            />
            <Legend wrapperStyle={{ fontSize: 11, color: "hsl(215, 15%, 55%)" }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
