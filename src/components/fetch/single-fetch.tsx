import { useState } from "react";
import { Search, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchResultWithRetry } from "@/lib/api";
import { saveResults } from "@/lib/supabase";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { StudentResult } from "@/lib/types";

export function SingleFetch() {
  const [usn, setUsn] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<StudentResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const addResult = useStore((s) => s.addResult);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usn.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setDbError(null);

    try {
      const studentResult = await fetchResultWithRetry(usn.trim().toUpperCase(), "");

      // Add to Zustand store immediately
      addResult(studentResult.usn, studentResult);
      setResult(studentResult);

      // Try to persist to Supabase — don't block the UI
      try {
        await saveResults([studentResult]);
      } catch (err: any) {
        console.error("Supabase save failed:", err);
        setDbError(err.message || "Failed to save to database");
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold tracking-tight">Single Lookup</h2>
        <p className="text-sm text-muted-foreground mt-1">Fetch a single student's result by USN.</p>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-3 max-w-lg">
        <Input
          type="text"
          placeholder="e.g. 1CR24AI001"
          value={usn}
          onChange={(e) => setUsn(e.target.value)}
          className="uppercase"
          required
        />
        <Button type="submit" disabled={loading || !usn.trim()} className="gap-2 shrink-0">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
          {loading ? "Fetching…" : "Fetch"}
        </Button>
      </form>

      {error && (
        <div className="flex items-start gap-3 p-3 rounded-md border border-red-500/20 bg-red-500/5 text-red-500 text-sm max-w-lg">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{error}</p>
        </div>
      )}

      {dbError && (
        <div className="flex items-start gap-3 p-3 rounded-md border border-yellow-500/20 bg-yellow-500/5 text-yellow-500 text-sm max-w-lg">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>Result fetched but not saved to database: {dbError}</p>
        </div>
      )}

      {result && (
        <div className="border border-border rounded-md overflow-hidden max-w-2xl">
          <div className="p-4 border-b border-border flex justify-between items-center">
            <div>
              <h3 className="font-semibold text-sm">{result.name}</h3>
              <p className="text-xs text-muted-foreground mt-0.5">{result.usn}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={cn(
                "inline-flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded",
                result.result === 'PASS'
                  ? "text-emerald-500 bg-emerald-500/10"
                  : "text-red-500 bg-red-500/10"
              )}>
                {result.result === 'PASS' ? <CheckCircle2 className="h-3 w-3" /> : <AlertCircle className="h-3 w-3" />}
                {result.result}
              </span>
              <span className="text-sm font-semibold tabular-nums">{result.sgpa.toFixed(2)}</span>
            </div>
          </div>

          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-4 py-2 text-left font-medium">Subject</th>
                <th className="px-4 py-2 text-center font-medium">Int</th>
                <th className="px-4 py-2 text-center font-medium">Ext</th>
                <th className="px-4 py-2 text-center font-medium">Total</th>
                <th className="px-4 py-2 text-center font-medium">Result</th>
              </tr>
            </thead>
            <tbody>
              {result.subjects.map((sub, idx) => (
                <tr key={idx} className="border-b border-border last:border-0">
                  <td className="px-4 py-2">
                    <div className="font-medium text-xs">{sub.code}</div>
                    <div className="text-xs text-muted-foreground">{sub.name}</div>
                  </td>
                  <td className="px-4 py-2 text-center tabular-nums text-xs">{sub.internal ?? '–'}</td>
                  <td className="px-4 py-2 text-center tabular-nums text-xs">{sub.external ?? '–'}</td>
                  <td className="px-4 py-2 text-center tabular-nums text-xs font-medium">{sub.total ?? '–'}</td>
                  <td className="px-4 py-2 text-center">
                    <span className={cn("text-xs font-medium", sub.passed ? "text-emerald-500" : "text-red-500")}>
                      {sub.result}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
