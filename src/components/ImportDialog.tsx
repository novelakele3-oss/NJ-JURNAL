import { useRef, useState } from "react";
import { toast } from "sonner";
import { UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { parseCSV, diagnoseCSV } from "@/lib/trade";
import { checkFirmCsv } from "@/lib/csvTemplates";
import { useStore } from "@/lib/store";
import { useActiveAccount } from "@/lib/accounts";

export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { addTrades } = useStore();
  const { active } = useActiveAccount();
  const [text, setText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const handle = (csv: string) => {
    const firmCheck = checkFirmCsv(csv, active.broker, active.accountType);
    if (!firmCheck.ok) {
      toast.error(firmCheck.reason);
      return;
    }
    const trades = parseCSV(csv);
    if (!trades.length) {
      toast.error(diagnoseCSV(csv) ?? "No valid rows found. Check the headers and date format.");
      return;
    }
    addTrades(trades);
    toast.success(`Imported ${trades.length} trades`);
    setText("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display">Import trade history</DialogTitle>
          <DialogDescription>
            Drop a CSV export from MT4/MT5, cTrader, or your prop-firm dashboard.
          </DialogDescription>
        </DialogHeader>

        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="group press flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-border bg-surface-2/40 px-6 py-8 text-center transition-all duration-200 hover:border-primary/50 hover:bg-primary/5"
        >
          <UploadCloud className="h-7 w-7 text-primary transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-hover:-translate-y-1" />
          <span className="text-sm font-medium">Choose a CSV file</span>
          <span className="text-xs text-muted-foreground">
            Recognised columns: symbol, type, lots, open/close price, open/close time, profit
          </span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) handle(await f.text());
            e.target.value = "";
          }}
        />

        <div className="space-y-1.5">
          <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">or paste CSV</p>
          <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="symbol,type,lots,..." />
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!text.trim()} onClick={() => handle(text)}>
            Import pasted rows
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
