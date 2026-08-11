import { NavLink } from "react-router-dom";
import { LayoutDashboard, DownloadCloud, Database, LineChart, FileSpreadsheet } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { name: "Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Fetch", href: "/fetch", icon: DownloadCloud },
  { name: "Upload Analysis", href: "/upload-analysis", icon: FileSpreadsheet },
  { name: "Results", href: "/results", icon: Database },
  { name: "Analytics", href: "/analytics", icon: LineChart },
];

export function Sidebar() {
  return (
    <div className="w-[200px] border-r border-border bg-background flex flex-col h-screen overflow-y-auto app-scrollbar">
      <div className="p-4 py-6">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">VTU Results</h2>
        <p className="text-xs text-muted-foreground">Analytics Platform</p>
      </div>

      <nav className="flex-1 space-y-1 mt-4">
        {navItems.map((item) => (
          <NavLink
            key={item.href}
            to={item.href}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 px-4 py-2 text-sm font-medium transition-colors border-l-2",
                isActive
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:border-border"
              )
            }
          >
            <item.icon className="h-4 w-4" />
            {item.name}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-border">
        <div className="text-xs text-muted-foreground mb-2 font-medium">SECTIONS</div>
        <div className="space-y-1">
          <div className="flex justify-between items-center text-xs text-muted-foreground">
            <span>Section A</span>
            <span>72</span>
          </div>
          <div className="flex justify-between items-center text-xs text-muted-foreground">
            <span>Section B</span>
            <span>72</span>
          </div>
          <div className="flex justify-between items-center text-xs text-muted-foreground">
            <span>Section C</span>
            <span>72</span>
          </div>
        </div>
      </div>
    </div>
  );
}
