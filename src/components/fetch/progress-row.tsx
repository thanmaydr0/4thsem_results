import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import type { FetchStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

interface ProgressRowProps {
  index: number;
  usn: string;
  name: string;
  status: FetchStatus;
  sgpa?: number;
  overallResult?: string;
  detail?: string;
  dbError?: boolean;
}

export function ProgressRow({ index, usn, name, status, sgpa, overallResult, detail, dbError }: ProgressRowProps) {
  return (
    <tr className="border-b border-border hover:bg-muted/30 transition-colors duration-100">
      <td className="px-4 py-2.5 text-center text-muted-foreground text-xs tabular-nums">{index + 1}</td>
      <td className="px-4 py-2.5 font-medium text-sm">{usn}</td>
      <td className="px-4 py-2.5 text-sm text-muted-foreground">{name}</td>
      <td className="px-4 py-2.5 text-center">
        {status === 'idle' && (
          <span className="text-xs text-muted-foreground">Pending</span>
        )}
        {status === 'fetching' && (
          <span className="inline-flex items-center gap-1.5 text-xs text-foreground">
            <Loader2 className="h-3 w-3 animate-spin" /> Fetching
          </span>
        )}
        {status === 'retrying' && (
          <span className="inline-flex items-center gap-1.5 text-xs text-yellow-500">
            <Loader2 className="h-3 w-3 animate-spin" /> Retrying
          </span>
        )}
        {status === 'done' && (
          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-500">
            <CheckCircle2 className="h-3 w-3" /> Done
          </span>
        )}
        {status === 'error' && (
          <span className="inline-flex items-center gap-1.5 text-xs text-red-500">
            <AlertCircle className="h-3 w-3" /> Error
          </span>
        )}
      </td>
      <td className="px-4 py-2.5 text-sm">
        {status === 'done' && overallResult && (
          <span className={cn("font-medium", overallResult === 'PASS' ? "text-emerald-500" : "text-red-500")}>
            {overallResult} · {sgpa?.toFixed(2)}
            {dbError && (
              <span className="ml-2 text-yellow-500 text-xs" title="Failed to save to database">⚠ not saved</span>
            )}
          </span>
        )}
        {(status === 'retrying' || (status === 'fetching' && detail)) && (
          <span className="text-xs text-muted-foreground">{detail}</span>
        )}
        {status === 'error' && detail && (
          <span className="text-xs text-red-500 truncate max-w-[200px] inline-block" title={detail}>{detail}</span>
        )}
      </td>
    </tr>
  );
}
