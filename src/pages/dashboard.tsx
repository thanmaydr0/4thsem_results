import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useStore } from "@/lib/store";
import { computeClassStats, computeSgpaDistribution } from "@/lib/utils";
import { Histogram } from "@/components/charts/histogram";
import { BarChart } from "@/components/charts/bar-chart";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function DashboardPage() {
  const resultsMap = useStore((s) => s.results);
  const results = Array.from(resultsMap.values());

  const stats = useMemo(() => computeClassStats(results), [results]);
  const histogramData = useMemo(() => computeSgpaDistribution(results), [results]);

  const sectionData = useMemo(() => {
    const sections = ['A', 'B', 'C'];
    return sections.map(sec => {
      const secResults = results.filter(r => r.section === sec);
      const secStats = computeClassStats(secResults);
      return {
        section: `Sec ${sec}`,
        averageSgpa: secStats.averageSgpa || 0,
      };
    });
  }, [results]);

  const top10 = useMemo(() => {
    return [...results].sort((a, b) => b.sgpa - a.sgpa).slice(0, 10);
  }, [results]);

  const atRisk = useMemo(() => {
    return results.filter(r => r.sgpa < 5 || r.result === 'FAIL');
  }, [results]);

  if (results.length === 0) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[60vh] text-center">
        <h2 className="text-xl font-semibold mb-2">No Data Available</h2>
        <p className="text-muted-foreground mb-6">Fetch some results to populate the dashboard.</p>
        <Link to="/fetch" className="text-sm font-medium text-primary hover:underline">
          Go to Fetch Page &rarr;
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Students</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Average SGPA</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.averageSgpa.toFixed(2)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Pass Rate</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.passRate.toFixed(1)}%</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Top Performer</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.topper?.sgpa.toFixed(2) || '-'}</div>
            <p className="text-xs text-muted-foreground truncate">{stats.topper?.name || '-'}</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">SGPA Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <Histogram data={histogramData} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Section Comparison (Avg SGPA)</CardTitle>
          </CardHeader>
          <CardContent>
            <BarChart data={sectionData} xKey="section" yKeys={["averageSgpa"]} colors={["#6366f1"]} />
          </CardContent>
        </Card>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">Top 10 Performers</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-sm min-w-[400px]">
              <thead className="bg-muted/50 text-muted-foreground text-xs">
                <tr>
                  <th className="px-4 py-2 font-medium text-left w-12">#</th>
                  <th className="px-4 py-2 font-medium text-left">Student</th>
                  <th className="px-4 py-2 font-medium text-center">Sec</th>
                  <th className="px-4 py-2 font-medium text-right">SGPA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {top10.map((r, i) => (
                  <tr key={r.usn} className="hover:bg-muted/30">
                    <td className="px-4 py-2.5 text-muted-foreground">{i + 1}</td>
                    <td className="px-4 py-2.5 font-medium">
                      <Link to={`/results/${r.usn}`} className="hover:underline">{r.name}</Link>
                    </td>
                    <td className="px-4 py-2.5 text-center text-muted-foreground">{r.section}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{r.sgpa.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold text-red-500">At Risk Students</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[380px] overflow-y-auto overflow-x-auto">
              <table className="w-full text-sm min-w-[400px]">
                <thead className="bg-muted/50 text-muted-foreground text-xs sticky top-0">
                  <tr>
                    <th className="px-4 py-2 font-medium text-left">Student</th>
                    <th className="px-4 py-2 font-medium text-center">Status</th>
                    <th className="px-4 py-2 font-medium text-right">SGPA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {atRisk.map((r) => {
                    const failCount = r.subjects.filter(s => !s.passed).length;
                    return (
                      <tr key={r.usn} className="hover:bg-muted/30">
                        <td className="px-4 py-2.5 font-medium">
                          <Link to={`/results/${r.usn}`} className="hover:underline">{r.name}</Link>
                        </td>
                        <td className="px-4 py-2.5 text-center text-red-500 text-xs font-medium">
                          {failCount > 0 ? `${failCount} Backlog${failCount > 1 ? 's' : ''}` : 'Low SGPA'}
                        </td>
                        <td className="px-4 py-2.5 text-right font-semibold text-red-500">{r.sgpa.toFixed(2)}</td>
                      </tr>
                    );
                  })}
                  {atRisk.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">
                        No at-risk students found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
