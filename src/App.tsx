import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import { Shell } from "./components/layout/shell";
import DashboardPage from "./pages/dashboard";
import FetchPage from "./pages/fetch";
import ResultsPage from "./pages/results";
import StudentPage from "./pages/student";
import AnalyticsPage from "./pages/analytics";
import UploadAnalysisPage from "./pages/upload-analysis";

import { useState, useEffect } from "react";
import { Search, Loader2, AlertCircle, CheckCircle2, Play, Download } from "lucide-react";
import { cn, runWithConcurrency, calculate4thSemSgpa } from "./lib/utils";
import { fetchResult } from "./lib/api";
import { SECTION_DATA } from "./lib/usn_data";
import { useStore } from "./lib/store";
import { SUBJECT_CODES } from "./lib/constants";

type SectionKey = keyof typeof SECTION_DATA;
type FetchStatus = "PENDING" | "FETCHING" | "DONE" | "ERROR";

interface BulkStudent {
  usn: string;
  name: string;
  status: FetchStatus;
  result?: any;
  error?: string;
}

export function OldApp() {
  const [activeTab, setActiveTab] = useState<"SINGLE" | "BULK">("BULK");

  // Single Fetch State
  const [usn, setUsn] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  // Bulk Fetch State
  const [selectedSection, setSelectedSection] = useState<SectionKey>("A");
  const [bulkList, setBulkList] = useState<BulkStudent[]>([]);
  const [bulkRunning, setBulkRunning] = useState(false);

  // Initialize bulk list when section changes (only if not running)
  useEffect(() => {
    if (!bulkRunning) {
      setBulkList(
        SECTION_DATA[selectedSection].map(s => ({
          usn: s.usn,
          name: s.name,
          status: "PENDING"
        }))
      );
    }
  }, [selectedSection, bulkRunning]);

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usn) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await fetchResult(usn);
      if (data.ok) {
        if (data.summary && data.summary.subjects) {
          data.summary.calculatedSgpa = calculate4thSemSgpa(data.summary.subjects);
        }
        setResult(data);
      } else {
        setError(data.message || "Failed to fetch result");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  const handleStartBulk = async () => {
    if (bulkRunning) return;
    
    // Reset statuses before starting
    setBulkList(prev => prev.map(s => ({ ...s, status: "PENDING", result: undefined, error: undefined })));
    setBulkRunning(true);

    const tasks = bulkList.map((student, index) => async () => {
      let success = false;

      while (!success) {
        // Update status to FETCHING
        setBulkList(prev => {
          const next = [...prev];
          next[index] = { ...next[index], status: "FETCHING", error: undefined };
          return next;
        });

        try {
          const data = await fetchResult(student.usn);

          if (data.ok) {
            if (data.summary && data.summary.subjects) {
              data.summary.calculatedSgpa = calculate4thSemSgpa(data.summary.subjects);
            }
            setBulkList(prev => {
              const next = [...prev];
              next[index] = { ...next[index], status: "DONE", result: data };
              return next;
            });
            success = true;
          } else {
            const msg = (data.message || "").toLowerCase();
            const isCaptchaFail = msg.includes("captcha");
            const isRateLimit = msg.includes("rate") || msg.includes("limit") || msg.includes("too many") || msg.includes("429") || msg.includes("blocked");

            if (isCaptchaFail) {
              // Captcha failed — retry immediately
              setBulkList(prev => {
                const next = [...prev];
                next[index] = { ...next[index], status: "FETCHING", error: "Captcha failed, retrying..." };
                return next;
              });
              // small delay before retry to avoid hammering
              await new Promise(r => setTimeout(r, 2000));
            } else if (isRateLimit) {
              // Rate limited — wait 60s
              setBulkList(prev => {
                const next = [...prev];
                next[index] = { ...next[index], status: "FETCHING", error: "Rate limited, waiting 60s..." };
                return next;
              });
              await new Promise(r => setTimeout(r, 60000));
            } else {
              // Unknown error — wait 60s and retry
              setBulkList(prev => {
                const next = [...prev];
                next[index] = { ...next[index], status: "FETCHING", error: `Error: ${data.message}. Retrying in 60s...` };
                return next;
              });
              await new Promise(r => setTimeout(r, 60000));
            }
          }
        } catch (err: any) {
          const msg = (err.message || "").toLowerCase();
          const isNetwork = msg.includes("fetch") || msg.includes("network") || msg.includes("timeout");

          setBulkList(prev => {
            const next = [...prev];
            next[index] = { ...next[index], status: "FETCHING", error: `${isNetwork ? "Network error" : err.message}. Retrying in 60s...` };
            return next;
          });
          await new Promise(r => setTimeout(r, 60000));
        }
      }
    });

    // Run sequentially to avoid rate limiting
    await runWithConcurrency(tasks, 1);
    setBulkRunning(false);
  };

  // Progress calculations
  const totalStudents = bulkList.length;
  const fetchedStudents = bulkList.filter(s => s.status === "DONE" || s.status === "ERROR").length;
  const progressPercent = totalStudents > 0 ? (fetchedStudents / totalStudents) * 100 : 0;
  const bulkComplete = !bulkRunning && fetchedStudents > 0 && fetchedStudents === totalStudents;

  // CSV Export
  const handleExportCsv = () => {
    const subjectHeaders = SUBJECT_CODES.flatMap(code => [
      `${code}_Int`, `${code}_Ext`, `${code}_Total`, `${code}_Result`
    ]);
    const headers = ['USN', 'Name', 'SGPA', 'Status', ...subjectHeaders];

    const rows = bulkList
      .filter(s => s.status === 'DONE' && s.result?.summary)
      .map(s => {
        const summary = s.result.summary;
        const subjects: any[] = summary.subjects || [];

        const subjectCells = SUBJECT_CODES.flatMap(code => {
          const sub = subjects.find((x: any) => x.code?.toUpperCase() === code);
          if (sub) {
            return [
              String(sub.internal ?? ''),
              String(sub.external ?? ''),
              String(sub.total ?? ''),
              sub.result || ''
            ];
          }
          return ['', '', '', ''];
        });

        return [
          s.usn,
          s.name,
          String(summary.calculatedSgpa?.toFixed(2) ?? '0.00'),
          summary.result || '',
          ...subjectCells
        ];
      });

    const escapeCsv = (val: string) => {
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    };

    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...rows.map(row => row.map(escapeCsv).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `VTU_4th_Sem_Results_Section_${selectedSection}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-indigo-950/20 to-slate-950 flex flex-col relative overflow-hidden">
      {/* Background decorations */}
      <div className="absolute top-0 -left-1/4 w-1/2 h-1/2 bg-indigo-500/20 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-0 -right-1/4 w-1/2 h-1/2 bg-purple-500/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Header */}
      <header className="relative z-10 w-full border-b border-white/5 bg-slate-950/20 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 text-white font-bold tracking-wide">
            VTU FETCHER
          </div>
          <nav className="flex items-center gap-6 text-sm font-medium text-slate-300">
            <button 
              onClick={() => setActiveTab("SINGLE")}
              className={cn("hover:text-white transition-colors", activeTab === "SINGLE" && "text-indigo-400 font-bold")}
            >
              Single Fetch
            </button>
            <button 
              onClick={() => setActiveTab("BULK")}
              className={cn("hover:text-white transition-colors", activeTab === "BULK" && "text-indigo-400 font-bold")}
            >
              Bulk Fetch
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 relative z-10 flex flex-col items-center p-6 w-full max-w-7xl mx-auto mt-8">
        
        {/* Title Section */}
        <div className="text-center mb-10 space-y-4">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-white">
            {activeTab === "SINGLE" ? "Single Student Result" : "Bulk Batch Fetcher"}
          </h1>
          <p className="text-slate-400 max-w-2xl mx-auto text-lg">
            {activeTab === "SINGLE" 
              ? "Test the Edge Function API quickly by fetching a single student's results."
              : "Effortlessly scrape entire sections. The system runs sequentially to bypass rate limits."
            }
          </p>
        </div>

        {/* Glassmorphism Container */}
        <div className={cn(
          "w-full",
          activeTab === "SINGLE" ? "max-w-3xl" : "max-w-5xl",
          "bg-slate-900/40 backdrop-blur-xl",
          "border border-white/10 rounded-2xl shadow-2xl",
          "p-6 md:p-10",
          "flex flex-col relative overflow-hidden transition-all duration-500"
        )}>
          {/* Subtle inner glow */}
          <div className="absolute inset-0 bg-gradient-to-b from-white/5 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
          
          {/* ============================================================== */}
          {/* ======================= SINGLE FETCH UI ====================== */}
          {/* ============================================================== */}
          {activeTab === "SINGLE" && (
            <div className="relative z-10 w-full animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex flex-col items-center justify-center text-center space-y-6 mb-8">
                <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-2">
                  <Search className="w-8 h-8 text-indigo-400" />
                </div>
              </div>

              <form onSubmit={handleSingleSubmit} className="w-full max-w-lg mx-auto space-y-4">
                <div className="space-y-1 text-left">
                  <label className="text-sm font-medium text-slate-300 ml-1">USN Number</label>
                  <input 
                    type="text"
                    placeholder="e.g. 1CR20CS001"
                    value={usn}
                    onChange={(e) => setUsn(e.target.value)}
                    className="h-12 w-full bg-slate-950/50 rounded-xl border border-white/10 px-4 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-transparent transition-all uppercase"
                    required
                  />
                </div>

                <button 
                  type="submit" 
                  disabled={loading || !usn}
                  className="h-12 w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-600/50 disabled:cursor-not-allowed rounded-xl text-white font-medium shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2 transition-all mt-2"
                >
                  {loading ? (
                    <><Loader2 className="w-5 h-5 animate-spin" /> Fetching...</>
                  ) : (
                    <><Search className="w-5 h-5" /> Fetch Result</>
                  )}
                </button>
              </form>

              {error && (
                <div className="w-full max-w-lg mx-auto mt-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex gap-3 text-red-400">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <p className="text-sm text-left">{error}</p>
                </div>
              )}

              {result && result.summary && (
                <div className="w-full mt-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="bg-slate-950/40 rounded-2xl border border-white/10 overflow-hidden">
                    <div className="p-6 border-b border-white/5 bg-white/[0.02]">
                      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                        <div className="text-left">
                          <h3 className="text-xl font-bold text-white">{result.summary.name}</h3>
                          <p className="text-slate-400 text-sm mt-1">{result.summary.usn} • {result.summary.branch}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className={cn(
                            "px-4 py-2 rounded-lg border font-bold flex items-center gap-2",
                            result.summary.result === "PASS" 
                              ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                              : "bg-red-500/10 border-red-500/20 text-red-400"
                          )}>
                            {result.summary.result === "PASS" ? <CheckCircle2 className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
                            {result.summary.result}
                          </div>
                          <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-center">
                            <div className="text-xs text-slate-400 font-medium uppercase tracking-wider mb-0.5">SGPA</div>
                            <div className="font-semibold text-indigo-400">{result.summary.calculatedSgpa?.toFixed(2) || '0.00'}</div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="text-xs text-slate-400 bg-slate-950/50 uppercase">
                          <tr>
                            <th className="px-6 py-3 font-medium">Subject</th>
                            <th className="px-6 py-3 font-medium text-center">Int</th>
                            <th className="px-6 py-3 font-medium text-center">Ext</th>
                            <th className="px-6 py-3 font-medium text-center">Total</th>
                            <th className="px-6 py-3 font-medium text-center">Result</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-slate-300">
                          {result.summary.subjects?.map((sub: any, idx: number) => (
                            <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                              <td className="px-6 py-4">
                                <div className="font-medium text-white">{sub.code}</div>
                                <div className="text-xs text-slate-500 mt-0.5">{sub.name}</div>
                              </td>
                              <td className="px-6 py-4 text-center">{sub.internal ?? '-'}</td>
                              <td className="px-6 py-4 text-center">{sub.external ?? '-'}</td>
                              <td className="px-6 py-4 text-center font-medium">{sub.total ?? '-'}</td>
                              <td className="px-6 py-4 text-center">
                                <span className={cn(
                                  "inline-flex items-center justify-center px-2 py-1 rounded text-xs font-bold",
                                  sub.passed ? "bg-emerald-500/10 text-emerald-400" : "bg-red-500/10 text-red-400"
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
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* ======================== BULK FETCH UI ======================= */}
          {/* ============================================================== */}
          {activeTab === "BULK" && (
            <div className="relative z-10 w-full animate-in fade-in slide-in-from-bottom-4 duration-500 flex flex-col h-full">
              
              {/* Controls */}
              <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-8">
                <div className="flex bg-slate-950/50 p-1 rounded-xl border border-white/5">
                  {(["A", "B", "C"] as SectionKey[]).map(section => (
                    <button
                      key={section}
                      disabled={bulkRunning}
                      onClick={() => setSelectedSection(section)}
                      className={cn(
                        "px-6 py-2 rounded-lg font-medium transition-all text-sm disabled:opacity-50",
                        selectedSection === section
                          ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/20"
                          : "text-slate-400 hover:text-white hover:bg-white/5"
                      )}
                    >
                      Section {section}
                    </button>
                  ))}
                </div>

                <button 
                  onClick={handleStartBulk}
                  disabled={bulkRunning || bulkList.length === 0}
                  className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed rounded-xl text-white font-medium shadow-lg shadow-emerald-500/20 flex items-center gap-2 transition-all"
                >
                  {bulkRunning ? (
                    <><Loader2 className="w-5 h-5 animate-spin" /> Processing...</>
                  ) : (
                    <><Play className="w-5 h-5" /> Start Fetching Section {selectedSection}</>
                  )}
                </button>

                {bulkComplete && (
                  <button
                    onClick={handleExportCsv}
                    className="px-6 py-2.5 bg-cyan-600 hover:bg-cyan-700 rounded-xl text-white font-medium shadow-lg shadow-cyan-500/20 flex items-center gap-2 transition-all"
                  >
                    <Download className="w-5 h-5" /> Export CSV
                  </button>
                )}
              </div>

              {/* Progress Bar */}
              <div className="mb-6 space-y-2">
                <div className="flex justify-between text-sm font-medium">
                  <span className="text-slate-300">Overall Progress</span>
                  <span className="text-indigo-400">{fetchedStudents} / {totalStudents}</span>
                </div>
                <div className="w-full h-3 bg-slate-950/50 rounded-full overflow-hidden border border-white/5">
                  <div 
                    className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-300 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* List / Table View */}
              <div className="flex-1 min-h-[400px] max-h-[600px] overflow-y-auto rounded-xl border border-white/10 bg-slate-950/30">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-slate-400 bg-slate-950/80 uppercase sticky top-0 z-20 backdrop-blur-md">
                    <tr>
                      <th className="px-6 py-4 font-medium w-16 text-center">#</th>
                      <th className="px-6 py-4 font-medium w-40">USN</th>
                      <th className="px-6 py-4 font-medium">Student Name</th>
                      <th className="px-6 py-4 font-medium text-center w-32">Status</th>
                      <th className="px-6 py-4 font-medium w-48">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-slate-300">
                    {bulkList.map((student, idx) => (
                      <tr key={student.usn} className="hover:bg-white/[0.02] transition-colors">
                        <td className="px-6 py-3 text-center text-slate-500">{idx + 1}</td>
                        <td className="px-6 py-3 font-medium text-white">{student.usn}</td>
                        <td className="px-6 py-3">{student.name}</td>
                        <td className="px-6 py-3 text-center">
                          {student.status === "PENDING" && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 text-xs font-medium">
                              Pending
                            </span>
                          )}
                          {student.status === "FETCHING" && (
                            <span className={cn(
                              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium animate-pulse",
                              student.error 
                                ? "bg-amber-500/10 text-amber-400"
                                : "bg-indigo-500/10 text-indigo-400"
                            )}>
                              <Loader2 className="w-3 h-3 animate-spin" /> {student.error || "Fetching"}
                            </span>
                          )}
                          {student.status === "DONE" && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-medium">
                              <CheckCircle2 className="w-3 h-3" /> Done
                            </span>
                          )}
                          {student.status === "ERROR" && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-500/10 text-red-400 text-xs font-medium">
                              <AlertCircle className="w-3 h-3" /> Error
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3 text-xs">
                          {student.status === "DONE" && student.result?.summary?.result && (
                            <span className={cn(
                              "font-bold",
                              student.result.summary.result === "PASS" ? "text-emerald-400" : "text-red-400"
                            )}>
                              {student.result.summary.result} • SGPA: {student.result.summary.calculatedSgpa?.toFixed(2) || '0.00'}
                            </span>
                          )}
                          {student.status === "ERROR" && (
                            <span className="text-red-400 truncate max-w-[180px] inline-block" title={student.error}>
                              {student.error}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {bulkList.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                          No students found for this section.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

            </div>
          )}

        </div>
      </main>
    </div>
  );
}

export default function App() {
  const loadFromSupabase = useStore(s => s.loadFromSupabase);

  useEffect(() => {
    loadFromSupabase().catch(console.error);
  }, [loadFromSupabase]);

  return (
    <Router>
      <Shell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/fetch" element={<FetchPage />} />
          <Route path="/results" element={<ResultsPage />} />
          <Route path="/results/:usn" element={<StudentPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route path="/upload-analysis" element={<UploadAnalysisPage />} />
        </Routes>
      </Shell>
    </Router>
  );
}
