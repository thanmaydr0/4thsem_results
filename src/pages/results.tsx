import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { Download, Search } from "lucide-react";
import { useStore } from "@/lib/store";
import { exportResultsToExcel } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SortField = 'sgpa' | 'name' | 'usn';
type SortDir = 'asc' | 'desc';

export default function ResultsPage() {
  const resultsMap = useStore((s) => s.results);
  const rawResults = Array.from(resultsMap.values());
  const [search, setSearch] = useState("");
  const [sectionFilter, setSectionFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sortField, setSortField] = useState<SortField>("sgpa");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const filteredAndSorted = useMemo(() => {
    let list = [...rawResults];

    // Filter
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(r => r.usn.toLowerCase().includes(q) || r.name.toLowerCase().includes(q));
    }
    if (sectionFilter !== "ALL") {
      list = list.filter(r => r.section === sectionFilter);
    }
    if (statusFilter !== "ALL") {
      list = list.filter(r => r.result === statusFilter);
    }

    // Sort
    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'sgpa') comparison = a.sgpa - b.sgpa;
      else if (sortField === 'name') comparison = a.name.localeCompare(b.name);
      else if (sortField === 'usn') comparison = a.usn.localeCompare(b.usn);
      
      return sortDir === 'asc' ? comparison : -comparison;
    });

    return list;
  }, [rawResults, search, sectionFilter, statusFilter, sortField, sortDir]);

  const totalPages = Math.ceil(filteredAndSorted.length / pageSize) || 1;
  const currentData = filteredAndSorted.slice((page - 1) * pageSize, page * pageSize);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir(field === 'sgpa' ? 'desc' : 'asc'); // default desc for sgpa, asc for strings
    }
    setPage(1);
  };

  const handleExport = () => {
    exportResultsToExcel(filteredAndSorted, `VTU_Results_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  if (rawResults.length === 0) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[60vh] text-center">
        <h2 className="text-xl font-semibold mb-2">No Results Found</h2>
        <p className="text-muted-foreground mb-6">You haven't fetched any results yet.</p>
        <Link to="/fetch" className="text-sm font-medium text-primary hover:underline">
          Go to Fetch Page &rarr;
        </Link>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-7xl mx-auto flex flex-col h-[calc(100vh-3.5rem)]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 shrink-0">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Results Browser</h1>
          <p className="text-sm text-muted-foreground mt-1">Search, filter, and export fetched data.</p>
        </div>
        <Button onClick={handleExport} variant="outline" className="gap-2">
          <Download className="h-4 w-4" /> Export Filtered to Excel
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6 shrink-0">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            type="text" 
            placeholder="Search USN or Name..." 
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          <select 
            value={sectionFilter} 
            onChange={(e) => { setSectionFilter(e.target.value); setPage(1); }}
            className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">All Sections</option>
            <option value="A">Section A</option>
            <option value="B">Section B</option>
            <option value="C">Section C</option>
          </select>
          <select 
            value={statusFilter} 
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="ALL">All Status</option>
            <option value="PASS">Pass Only</option>
            <option value="FAIL">Fail Only</option>
          </select>
        </div>
      </div>

      <div className="border border-border rounded-md overflow-hidden flex flex-col flex-1 min-h-0 bg-background">
        <div className="overflow-y-auto overflow-x-auto flex-1">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-muted-foreground text-xs sticky top-0 z-10 shadow-sm">
              <tr>
                <th className="px-6 py-3 font-medium w-16 text-center">#</th>
                <th className="px-6 py-3 font-medium text-left cursor-pointer hover:text-foreground select-none" onClick={() => handleSort('usn')}>
                  USN {sortField === 'usn' && (sortDir === 'asc' ? '↑' : '↓')}
                </th>
                <th className="px-6 py-3 font-medium text-left cursor-pointer hover:text-foreground select-none" onClick={() => handleSort('name')}>
                  Name {sortField === 'name' && (sortDir === 'asc' ? '↑' : '↓')}
                </th>
                <th className="px-6 py-3 font-medium text-center">Section</th>
                <th className="px-6 py-3 font-medium text-center">Status</th>
                <th className="px-6 py-3 font-medium text-right cursor-pointer hover:text-foreground select-none" onClick={() => handleSort('sgpa')}>
                  SGPA {sortField === 'sgpa' && (sortDir === 'asc' ? '↑' : '↓')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {currentData.map((r, i) => (
                <tr key={r.usn} className="hover:bg-muted/30 transition-colors group">
                  <td className="px-6 py-3 text-center text-muted-foreground">{(page - 1) * pageSize + i + 1}</td>
                  <td className="px-6 py-3 font-medium">
                    <Link to={`/results/${r.usn}`} className="text-primary hover:underline">{r.usn}</Link>
                  </td>
                  <td className="px-6 py-3">{r.name}</td>
                  <td className="px-6 py-3 text-center">{r.section}</td>
                  <td className="px-6 py-3 text-center">
                    <span className={cn("text-xs font-medium px-2 py-1 rounded", r.result === 'PASS' ? "bg-emerald-500/10 text-emerald-500" : "bg-red-500/10 text-red-500")}>
                      {r.result}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-right font-bold tabular-nums">
                    {r.sgpa.toFixed(2)}
                  </td>
                </tr>
              ))}
              {currentData.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                    No results match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination */}
        <div className="border-t border-border p-4 flex items-center justify-between bg-muted/20 shrink-0">
          <div className="text-sm text-muted-foreground">
            Showing <span className="font-medium text-foreground">{filteredAndSorted.length > 0 ? (page - 1) * pageSize + 1 : 0}</span> to <span className="font-medium text-foreground">{Math.min(page * pageSize, filteredAndSorted.length)}</span> of <span className="font-medium text-foreground">{filteredAndSorted.length}</span> results
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
              Previous
            </Button>
            <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages || totalPages === 0}>
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
