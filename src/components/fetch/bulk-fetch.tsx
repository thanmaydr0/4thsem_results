import { useState, useRef, useCallback } from "react";
import { Play, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProgressRow } from "./progress-row";
import { fetchResultWithRetry } from "@/lib/api";
import { saveResults } from "@/lib/supabase";
import { useStore } from "@/lib/store";
import { SECTION_DATA } from "@/lib/usn_data";
import type { FetchStatus } from "@/lib/types";

type SectionKey = keyof typeof SECTION_DATA;

interface BulkRow {
  usn: string;
  name: string;
  status: FetchStatus;
  sgpa?: number;
  overallResult?: string;
  detail?: string;
  dbError?: boolean;
}

export function BulkFetch() {
  const [section, setSection] = useState<SectionKey>("A");
  const [rows, setRows] = useState<BulkRow[]>([]);
  const [running, setRunning] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const addResult = useStore((s) => s.addResult);

  const initRows = useCallback((sec: SectionKey) => {
    setRows(SECTION_DATA[sec].map((s) => ({
      usn: s.usn,
      name: s.name,
      status: 'idle' as FetchStatus,
    })));
  }, []);

  const handleSectionChange = (sec: SectionKey) => {
    if (running) return;
    setSection(sec);
    initRows(sec);
  };

  // Initialize rows on first render
  if (rows.length === 0) {
    initRows(section);
  }

  const handleStart = async () => {
    if (running) return;
    setRunning(true);
    const controller = new AbortController();
    abortRef.current = controller;

    // Build fresh row list, explicitly marking already-fetched USNs as done
    const currentResults = useStore.getState().results;
    const freshRows: BulkRow[] = SECTION_DATA[section].map((s) => {
      const existing = currentResults.get(s.usn);
      if (existing) {
        return {
          usn: s.usn,
          name: s.name,
          status: 'done' as FetchStatus,
          sgpa: existing.sgpa,
          overallResult: existing.result,
        };
      }
      return { usn: s.usn, name: s.name, status: 'idle' as FetchStatus };
    });
    setRows(freshRows);

    // Process sequentially, skipping already-done
    for (let i = 0; i < freshRows.length; i++) {
      if (controller.signal.aborted) break;
      if (freshRows[i].status === 'done') continue; // Resume: skip already fetched

      const usn = freshRows[i].usn;

      try {
        const studentResult = await fetchResultWithRetry(
          usn,
          section,
          (status, detail) => {
            setRows((prev) => {
              const next = [...prev];
              next[i] = {
                ...next[i],
                status: status === 'retrying' ? 'retrying' : 'fetching',
                detail,
              };
              return next;
            });
          },
          controller.signal
        );

        // Add to store
        addResult(studentResult.usn, studentResult);

        // Try Supabase save
        let dbFailed = false;
        try {
          await saveResults([studentResult]);
        } catch {
          dbFailed = true;
        }

        setRows((prev) => {
          const next = [...prev];
          next[i] = {
            ...next[i],
            status: 'done',
            sgpa: studentResult.sgpa,
            overallResult: studentResult.result,
            detail: undefined,
            dbError: dbFailed,
          };
          return next;
        });
      } catch (err: any) {
        if (err.name === 'AbortError') break;
        setRows((prev) => {
          const next = [...prev];
          next[i] = {
            ...next[i],
            status: 'error',
            detail: err.message,
          };
          return next;
        });
      }
    }

    setRunning(false);
    abortRef.current = null;
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  // Progress calculation
  const total = rows.length;
  const completed = rows.filter((r) => r.status === 'done' || r.status === 'error').length;
  const progressPct = total > 0 ? (completed / total) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Bulk Fetch</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Fetch all students in a section. Already-fetched USNs are skipped.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex border border-border rounded-md overflow-hidden text-sm">
            {(["A", "B", "C"] as SectionKey[]).map((sec) => (
              <button
                key={sec}
                disabled={running}
                onClick={() => handleSectionChange(sec)}
                className={`px-4 py-1.5 font-medium transition-colors ${
                  section === sec
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50 disabled:opacity-50"
                }`}
              >
                Sec {sec}
              </button>
            ))}
          </div>
          {running ? (
            <Button variant="destructive" size="sm" onClick={handleStop} className="gap-2">
              <Square className="h-4 w-4" /> Stop
            </Button>
          ) : (
            <Button size="sm" onClick={handleStart} className="gap-2">
              <Play className="h-4 w-4" /> Start
            </Button>
          )}
        </div>
      </div>

      {/* 2px progress bar */}
      <div className="w-full h-0.5 bg-border rounded-full overflow-hidden">
        <div
          className="h-full bg-foreground transition-all duration-300 ease-out"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="text-xs text-muted-foreground">
        {completed} / {total} completed
      </div>

      {/* Table */}
      <div className="border border-border rounded-md overflow-hidden">
        <div className="max-h-[500px] overflow-y-auto">
          <table className="w-full">
            <thead className="sticky top-0 bg-background border-b border-border z-10">
              <tr className="text-xs text-muted-foreground">
                <th className="px-4 py-2 text-center font-medium w-12">#</th>
                <th className="px-4 py-2 text-left font-medium w-32">USN</th>
                <th className="px-4 py-2 text-left font-medium">Name</th>
                <th className="px-4 py-2 text-center font-medium w-24">Status</th>
                <th className="px-4 py-2 text-left font-medium w-48">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <ProgressRow
                  key={row.usn}
                  index={idx}
                  usn={row.usn}
                  name={row.name}
                  status={row.status}
                  sgpa={row.sgpa}
                  overallResult={row.overallResult}
                  detail={row.detail}
                  dbError={row.dbError}
                />
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground text-sm">
                    No students in this section.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
