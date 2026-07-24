import { Search, Download } from "lucide-react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStore } from "@/lib/store";
import { exportResultsToExcel } from "@/lib/utils";

export function Header() {
  const location = useLocation();
  const results = useStore(s => s.results);

  const pageTitle = () => {
    if (location.pathname === "/") return "Dashboard";
    if (location.pathname === "/fetch") return "Fetch Results";
    if (location.pathname.startsWith("/results")) return "Results Browser";
    if (location.pathname === "/analytics") return "Analytics";
    return "Results";
  };

  return (
    <header className="h-14 border-b border-border bg-background flex items-center justify-between px-6 shrink-0">
      <div className="flex items-center">
        <h1 className="text-sm font-semibold tracking-tight">{pageTitle()}</h1>
      </div>

      <div className="flex-1 flex justify-center max-w-md px-6">
        <div className="relative w-full">
          <Search className="absolute left-2.5 top-2 h-4 w-4 text-muted-foreground" />
          <Input 
            type="search" 
            placeholder="Search students... (Cmd+K)" 
            className="w-full bg-muted/50 pl-9 h-8 text-sm rounded-md border-transparent focus-visible:ring-1 focus-visible:bg-background"
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button 
          variant="outline" 
          size="sm" 
          className="h-8 gap-2 hidden sm:flex"
          onClick={() => {
            const allResults = Array.from(results.values());
            if (allResults.length === 0) {
              alert("No data to export");
              return;
            }
            exportResultsToExcel(allResults, 'all_results.xlsx');
          }}
        >
          <Download className="h-4 w-4" />
          <span>Export Excel</span>
        </Button>
      </div>
    </header>
  );
}
