import { useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Loader2, Play, Square, Upload } from "lucide-react";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { fetchResultWithRetry } from "@/lib/api";
import { computeClassStats, exportResultsToExcel } from "@/lib/utils";
import { useStore } from "@/lib/store";
import type { FetchStatus, StudentResult } from "@/lib/types";

interface UploadRow {
  usn: string;
  name: string;
  section: string;
  status: FetchStatus;
  detail?: string;
  result?: StudentResult;
}

const HEADER_ALIASES = {
  usn: ["usn", "universityseatnumber", "universityseatno", "seatnumber", "regno", "register no", "registrationnumber"],
  name: ["name", "studentname", "student name", "candidate", "candidatename"],
  section: ["section", "sec", "class", "division"],
};

function normalizeHeader(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findHeader(headers: string[], aliases: string[]) {
  const normalizedAliases = aliases.map(normalizeHeader);
  return headers.find((header) => normalizedAliases.includes(normalizeHeader(header)));
}

function readCell(row: Record<string, unknown>, key?: string) {
  if (!key) return "";
  return String(row[key] ?? "").trim();
}

export default function UploadAnalysisPage() {
  const [rows, setRows] = useState<UploadRow[]>([]);
  const [fileName, setFileName] = useState("");
  const [parseError, setParseError] = useState("");
  const [running, setRunning] = useState(false);
  const [resultUrl, setResultUrl] = useState("");
  const [semester, setSemester] = useState("");
  const [defaultSection, setDefaultSection] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const addResult = useStore((s) => s.addResult);

  const completed = rows.filter((row) => row.status === "done" || row.status === "error").length;
  const fetchedResults = rows.map((row) => row.result).filter(Boolean) as StudentResult[];
  const progress = rows.length > 0 ? (completed / rows.length) * 100 : 0;
  const stats = useMemo(() => computeClassStats(fetchedResults), [fetchedResults]);

  const handleFileUpload = async (file?: File) => {
    if (!file) return;

    setParseError("");
    setFileName(file.name);

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: "array" });
      const worksheet = workbook.Sheets[workbook.SheetNames[0]];
      const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: "" });

      if (jsonRows.length === 0) {
        throw new Error("The uploaded file does not contain any student rows.");
      }

      const headers = Object.keys(jsonRows[0] || {});
      const usnHeader = findHeader(headers, HEADER_ALIASES.usn);
      const nameHeader = findHeader(headers, HEADER_ALIASES.name);
      const sectionHeader = findHeader(headers, HEADER_ALIASES.section);

      if (!usnHeader) {
        throw new Error("Could not find a USN column in the uploaded file.");
      }

      const parsedRows = jsonRows
        .map((row) => ({
          usn: readCell(row, usnHeader).toUpperCase(),
          name: readCell(row, nameHeader),
          section: readCell(row, sectionHeader),
          status: "idle" as FetchStatus,
        }))
        .filter((row) => row.usn);

      const uniqueRows = Array.from(new Map(parsedRows.map((row) => [row.usn, row])).values());
      if (uniqueRows.length === 0) {
        throw new Error("No valid USNs were found in the uploaded file.");
      }

      setRows(uniqueRows);
    } catch (error: any) {
      setRows([]);
      setParseError(error.message || "Failed to read the uploaded file.");
    }
  };

  const handleStart = async () => {
    if (running || rows.length === 0) return;

    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setRows((prev) => prev.map((row) => ({ ...row, status: "idle", detail: undefined, result: undefined })));

    const workingRows = rows.map((row) => ({ ...row, status: "idle" as FetchStatus, detail: undefined, result: undefined }));

    for (let i = 0; i < workingRows.length; i++) {
      if (controller.signal.aborted) break;

      const row = workingRows[i];
      const section = row.section || defaultSection.trim().toUpperCase();

      try {
        const result = await fetchResultWithRetry(
          row.usn,
          section,
          (status, detail) => {
            setRows((prev) => {
              const next = [...prev];
              next[i] = { ...next[i], status: status === "retrying" ? "retrying" : "fetching", detail };
              return next;
            });
          },
          controller.signal,
          {
            resultUrl,
            studentName: row.name,
            semester,
          }
        );

        const finalResult = {
          ...result,
          name: row.name || result.name,
          section: section || result.section,
          semester: result.semester || semester,
        };

        addResult(finalResult.usn, finalResult);

        setRows((prev) => {
          const next = [...prev];
          next[i] = { ...next[i], status: "done", detail: undefined, result: finalResult };
          return next;
        });
      } catch (error: any) {
        if (error.name === "AbortError") break;
        setRows((prev) => {
          const next = [...prev];
          next[i] = { ...next[i], status: "error", detail: error.message || "Fetch failed" };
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

  const handleExport = () => {
    const suffix = semester ? `Sem_${semester}` : "Uploaded";
    exportResultsToExcel(fetchedResults, `VTU_${suffix}_Student_Results.xlsx`);
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Uploaded Student Analysis</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload a CSV or Excel list and fetch analysis only for those USNs.
          </p>
        </div>
        <div className="flex gap-2">
          {running ? (
            <Button variant="destructive" onClick={handleStop} className="gap-2">
              <Square className="h-4 w-4" /> Stop
            </Button>
          ) : (
            <Button onClick={handleStart} disabled={rows.length === 0} className="gap-2">
              <Play className="h-4 w-4" /> Fetch Uploaded List
            </Button>
          )}
          <Button variant="outline" onClick={handleExport} disabled={fetchedResults.length === 0} className="gap-2">
            <Download className="h-4 w-4" /> Export Excel
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-6">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Upload Batch</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <label className="flex min-h-32 cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-border bg-muted/20 px-4 py-6 text-center hover:bg-muted/40">
                <Upload className="h-6 w-6 text-muted-foreground" />
                <span className="mt-3 text-sm font-medium">Choose Excel or CSV</span>
                <span className="mt-1 text-xs text-muted-foreground">USN is required, name and section are optional.</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  disabled={running}
                  onChange={(event) => handleFileUpload(event.target.files?.[0])}
                />
              </label>

              {fileName && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <FileSpreadsheet className="h-4 w-4" />
                  <span className="truncate">{fileName}</span>
                </div>
              )}

              {parseError && (
                <div className="flex gap-2 rounded-md border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-500">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{parseError}</span>
                </div>
              )}

              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Semester</label>
                  <Input
                    value={semester}
                    disabled={running}
                    onChange={(event) => setSemester(event.target.value)}
                    placeholder="e.g. 5"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Default Section</label>
                  <Input
                    value={defaultSection}
                    disabled={running}
                    onChange={(event) => setDefaultSection(event.target.value)}
                    placeholder="e.g. A"
                    className="uppercase"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">VTU Result URL</label>
                  <Input
                    value={resultUrl}
                    disabled={running}
                    onChange={(event) => setResultUrl(event.target.value)}
                    placeholder="Leave blank for the default portal"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-semibold">Batch Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={progress} />
              <div className="grid grid-cols-2 gap-3 text-sm">
                <Stat label="Uploaded" value={rows.length} />
                <Stat label="Fetched" value={fetchedResults.length} />
                <Stat label="Pass Rate" value={`${stats.passRate}%`} />
                <Stat label="Avg SGPA" value={stats.averageSgpa.toFixed(2)} />
              </div>
              {stats.topper && (
                <div className="rounded-md border border-border p-3">
                  <div className="text-xs text-muted-foreground">Topper</div>
                  <div className="mt-1 text-sm font-medium">{stats.topper.name}</div>
                  <div className="text-xs text-muted-foreground">{stats.topper.usn} - {stats.topper.sgpa.toFixed(2)}</div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base font-semibold">Uploaded Students</CardTitle>
            <span className="text-xs text-muted-foreground">{completed} / {rows.length} completed</span>
          </CardHeader>
          <CardContent className="p-0">
            <div className="max-h-[640px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 z-10 border-b border-border bg-background text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 text-center font-medium w-14">#</th>
                    <th className="px-4 py-3 text-left font-medium">USN</th>
                    <th className="px-4 py-3 text-left font-medium">Name</th>
                    <th className="px-4 py-3 text-center font-medium">Section</th>
                    <th className="px-4 py-3 text-center font-medium">Status</th>
                    <th className="px-4 py-3 text-right font-medium">SGPA</th>
                    <th className="px-4 py-3 text-left font-medium">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row, index) => (
                    <tr key={row.usn} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-center text-muted-foreground">{index + 1}</td>
                      <td className="px-4 py-3 font-medium">{row.usn}</td>
                      <td className="px-4 py-3">{row.name || row.result?.name || "Unknown Student"}</td>
                      <td className="px-4 py-3 text-center">{row.section || defaultSection || row.result?.section || "-"}</td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge status={row.status} result={row.result?.result} />
                      </td>
                      <td className="px-4 py-3 text-right font-semibold tabular-nums">
                        {row.result ? row.result.sgpa.toFixed(2) : "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground max-w-xs truncate" title={row.detail}>
                        {row.detail || (row.result ? `${row.result.subjects.length} subjects` : "-")}
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-16 text-center text-muted-foreground">
                        Upload a student list to begin.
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

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

function StatusBadge({ status, result }: { status: FetchStatus; result?: string }) {
  if (status === "done") {
    return (
      <Badge className={result === "PASS" ? "bg-emerald-500/10 text-emerald-600" : "bg-red-500/10 text-red-600"}>
        <CheckCircle2 className="h-3 w-3" /> {result || "Done"}
      </Badge>
    );
  }

  if (status === "fetching" || status === "retrying") {
    return (
      <Badge variant="outline" className="text-amber-600">
        <Loader2 className="h-3 w-3 animate-spin" /> {status === "retrying" ? "Retrying" : "Fetching"}
      </Badge>
    );
  }

  if (status === "error") {
    return (
      <Badge className="bg-red-500/10 text-red-600">
        <AlertCircle className="h-3 w-3" /> Error
      </Badge>
    );
  }

  return <Badge variant="outline">Pending</Badge>;
}
