import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SingleFetch } from "@/components/fetch/single-fetch";
import { BulkFetch } from "@/components/fetch/bulk-fetch";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { useState } from "react";

export default function FetchPage() {
  const clearAllResults = useStore(s => s.clearAllResults);
  const [isClearing, setIsClearing] = useState(false);

  const handleReset = async () => {
    if (window.confirm("Are you sure you want to permanently delete ALL fetched results from the database? This cannot be undone.")) {
      setIsClearing(true);
      try {
        await clearAllResults();
      } catch (err) {
        alert("Failed to clear database.");
      } finally {
        setIsClearing(false);
      }
    }
  };

  return (
    <div className="p-8 max-w-5xl">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Fetch Results</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Look up a single student or fetch an entire section in bulk.
          </p>
        </div>
        <Button 
          variant="destructive" 
          size="sm" 
          onClick={handleReset}
          disabled={isClearing}
          className="flex items-center gap-2"
        >
          <Trash2 className="w-4 h-4" />
          {isClearing ? "Clearing..." : "Reset Data"}
        </Button>
      </div>

      <Tabs defaultValue="bulk" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="single">Single Lookup</TabsTrigger>
          <TabsTrigger value="bulk">Bulk Fetch</TabsTrigger>
        </TabsList>

        <TabsContent value="single">
          <SingleFetch />
        </TabsContent>

        <TabsContent value="bulk">
          <BulkFetch />
        </TabsContent>
      </Tabs>
    </div>
  );
}
