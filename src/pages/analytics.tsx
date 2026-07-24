import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useStore } from "@/lib/store";
import { computeSubjectStats, computeGradeDistribution } from "@/lib/utils";
import { SUBJECT_NAMES } from "@/lib/constants";
import { BarChart } from "@/components/charts/bar-chart";
import { PieChart } from "@/components/charts/pie-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AnalyticsPage() {
  const resultsMap = useStore((s) => s.results);
  const results = Array.from(resultsMap.values());

  const subjectStats = useMemo(() => computeSubjectStats(results), [results]);
  const gradeDistribution = useMemo(() => computeGradeDistribution(results), [results]);

  const difficultyRanking = useMemo(() => {
    return Object.entries(subjectStats)
      .map(([code, stat]) => ({
        code,
        name: SUBJECT_NAMES[code] || code,
        average: stat.average,
        passRate: stat.passRate
      }))
      .filter(s => s.average > 0)
      .sort((a, b) => a.average - b.average); // lowest average score = hardest
  }, [subjectStats]);

  const gradePieData = useMemo(() => {
    return Object.entries(gradeDistribution)
      .map(([name, value]) => ({ name, value }))
      .filter(item => item.value > 0);
  }, [gradeDistribution]);

  const passFailData = useMemo(() => {
    return Object.entries(subjectStats)
      .map(([code, stat]) => ({
        subject: code,
        passRate: stat.passRate
      }))
      .filter(s => s.passRate > 0);
  }, [subjectStats]);

  if (results.length === 0) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[60vh] text-center">
        <h2 className="text-xl font-semibold mb-2">No Analytics Available</h2>
        <p className="text-muted-foreground mb-6">Fetch results to see deep analytics.</p>
        <Link to="/fetch" className="text-sm font-medium text-primary hover:underline">
          Go to Fetch Page &rarr;
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Deep Analytics</h1>
        <p className="text-sm text-muted-foreground mt-1">Detailed breakdown of subject performance and grade distributions.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Subject Difficulty (Avg Marks)</CardTitle>
            <p className="text-xs text-muted-foreground">Lower marks indicate harder subjects.</p>
          </CardHeader>
          <CardContent>
            <BarChart data={difficultyRanking} xKey="code" yKeys={["average"]} colors={["#f59e0b"]} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Pass Rate per Subject</CardTitle>
          </CardHeader>
          <CardContent>
            <BarChart data={passFailData} xKey="subject" yKeys={["passRate"]} colors={["#10b981"]} />
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Overall Grade Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <PieChart 
              data={gradePieData} 
              colors={['#10b981', '#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6', '#64748b']} 
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-semibold">Subject Summary</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground text-xs">
                  <tr>
                    <th className="px-4 py-3 font-medium text-left">Code</th>
                    <th className="px-4 py-3 font-medium text-left">Subject Name</th>
                    <th className="px-4 py-3 font-medium text-right">Avg Score</th>
                    <th className="px-4 py-3 font-medium text-right">Pass %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {difficultyRanking.map((s) => (
                    <tr key={s.code} className="hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-medium">{s.code}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{s.name}</td>
                      <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{s.average.toFixed(1)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{s.passRate.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
