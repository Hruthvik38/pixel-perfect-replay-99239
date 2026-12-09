import { Download, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/download";
import { buildBackup, MAX_BACKUP_BYTES, parseBackup } from "@/lib/finance/backup";
import { toISO } from "@/lib/finance/calc";
import type { FinanceState } from "@/lib/finance/types";
import { useFinance } from "@/store/finance";
import { ConfirmDialog } from "./dialogs";

export function ExportBackupButton() {
  const { state } = useFinance();
  return (
    <Button
      variant="outline"
      size="sm"
      className="rounded-lg"
      onClick={() => {
        const now = new Date();
        downloadBlob(
          new Blob([buildBackup(state, now)], { type: "application/json" }),
          `finora-backup-${toISO(now)}.json`,
        );
        toast.success("Backup file downloaded");
      }}
    >
      <Download /> Export backup
    </Button>
  );
}

/** Picks a backup file, checks it, and replaces the saved data after confirmation. */
export function RestoreBackupButton({
  label = "Restore from backup",
  variant = "outline",
  onRestored,
}: {
  label?: string;
  variant?: "outline" | "link";
  onRestored?: () => void;
}) {
  const { state, update } = useFinance();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ state: FinanceState; exportedAt: string } | null>(null);

  function apply(next: FinanceState) {
    update(() => next);
    setPending(null);
    toast.success("Your data has been restored");
    onRestored?.();
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_BACKUP_BYTES) {
      toast.error("That file is too large to be a Finora AI backup.");
      return;
    }
    const result = parseBackup(await file.text());
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    // Nothing to lose before the welcome steps are completed, so skip the confirmation.
    if (!state.onboarded) apply(result.state);
    else setPending(result);
  }

  const when = pending ? new Date(pending.exportedAt) : null;
  const whenText = when && !Number.isNaN(when.getTime()) ? ` from ${when.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}` : "";
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label="Backup file"
        tabIndex={-1}
        onChange={(e) => {
          void onFile(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      {variant === "link" ? (
        <button type="button" className="font-medium text-primary underline-offset-4 hover:underline" onClick={() => input.current?.click()}>
          {label}
        </button>
      ) : (
        <Button variant="outline" size="sm" className="rounded-lg" onClick={() => input.current?.click()}>
          <Upload /> {label}
        </Button>
      )}
      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title="Replace your current data with this backup?"
        text={
          pending
            ? `The backup${whenText} holds ${pending.state.expenses.length} expenses, ${pending.state.incomes.length} income sources, ${pending.state.goals.length} goals and ${pending.state.holdings.length} investments. Everything saved in this browser now will be replaced.`
            : ""
        }
        confirmLabel="Restore backup"
        onConfirm={() => pending && apply(pending.state)}
      />
    </>
  );
}
