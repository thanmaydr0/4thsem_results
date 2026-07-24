import { useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Download, CheckCircle2, AlertCircle } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { BarChart } from "@/components/charts/bar-chart";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export default function StudentPage() {
  const { usn } = useParams();
  const result = useStore((s) => usn ? s.results.get(usn.toUpperCase()) : undefined);

  const chartData = useMemo(() => {
    if (!result) return [];
    return result.subjects.map(s => ({
      subject: s.code,
      total: s.total ?? 0,
      internal: s.internal ?? 0,
      external: s.external ?? 0
    }));
  }, [result]);

  if (!result) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[60vh] text-center">
        <h2 className="text-xl font-semibold mb-2">Student Not Found</h2>
        <p className="text-muted-foreground mb-6">No result found for USN {usn?.toUpperCase()}</p>
        <Link to="/results">
          <Button variant="outline">Back to Results</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8">
      {/* Header Actions */}
      <div className="flex items-center justify-between">
        <Link to="/results" className="text-sm font-medium text-muted-foreground hover:text-foreground flex items-center gap-2 transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Results
        </Link>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => window.print()}>
            <Download className="h-4 w-4" /> Save PDF
          </Button>
        </div>
      </div>

      {/* Student Profile Banner */}
      <div className="bg-muted/30 border border-border rounded-xl p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">{result.name}</h1>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">{result.usn}</span>
            <span>•</span>
            <span>Section {result.section}</span>
            <span>•</span>
            <span>Fetched {new Date(result.fetchedAt).toLocaleDateString()}</span>
          </div>
        </div>
        
        <div className="flex items-center gap-6 shrink-0">
          <div className="text-center">
            <div className="text-sm font-medium text-muted-foreground mb-1">Overall Status</div>
            <span className={cn(
              "inline-flex items-center gap-2 font-bold px-4 py-1.5 rounded-full",
              result.result === 'PASS' ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500"
            )}>
              {result.result === 'PASS' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
              {result.result}
            </span>
          </div>
          <div className="w-px h-12 bg-border"></div>
          <div className="text-center">
            <div className="text-sm font-medium text-muted-foreground mb-1 uppercase tracking-widest">SGPA</div>
            <div className="text-4xl font-black text-primary tabular-nums">{result.sgpa.toFixed(2)}</div>
          </div>
        </div>
      </div>

      {/* Visuals & Data */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <h3 className="text-lg font-semibold tracking-tight border-b border-border pb-2">Subject Breakdown</h3>
          <div className="border border-border rounded-md overflow-hidden bg-background">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-muted-foreground text-xs">
                <tr>
                  <th className="px-4 py-3 font-medium text-left">Subject</th>
                  <th className="px-4 py-3 font-medium text-center w-20">Int</th>
                  <th className="px-4 py-3 font-medium text-center w-20">Ext</th>
                  <th className="px-4 py-3 font-medium text-center w-24">Total</th>
                  <th className="px-4 py-3 font-medium text-center w-24">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.subjects.map((sub, idx) => (
                  <tr key={idx} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">{sub.code}</div>
                      <div className="text-xs text-muted-foreground">{sub.name}</div>
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums text-muted-foreground">{sub.internal ?? '-'}</td>
                    <td className="px-4 py-3 text-center tabular-nums text-muted-foreground">{sub.external ?? '-'}</td>
                    <td className="px-4 py-3 text-center font-bold tabular-nums">{sub.total ?? '-'}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={cn(
                        "font-bold",
                        sub.passed ? "text-emerald-500" : "text-red-500"
                      )}>
                        {sub.result}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-6">
          <h3 className="text-lg font-semibold tracking-tight border-b border-border pb-2">Marks Chart</h3>
          <Card className="bg-muted/10 border-none shadow-none">
            <CardContent className="p-0 pt-4">
              <BarChart data={chartData} xKey="subject" yKeys={["total"]} colors={["#3b82f6"]} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
