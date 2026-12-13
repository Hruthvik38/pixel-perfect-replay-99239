import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { toISO } from "@/lib/finance/calc";
import { toNumber } from "@/lib/finance/format";
import {
  CATEGORIES,
  PAYMENT_METHODS,
  TRANSFER_ACCOUNTS,
  type Category,
  type Expense,
  type Goal,
  type Holding,
  type Income,
  type PaymentMethod,
  type Transfer,
  type TransferAccount,
} from "@/lib/finance/types";
import { newId, useFinance } from "@/store/finance";
import { Field } from "./ui";

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  text,
  confirmLabel = "Delete",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  text: string;
  confirmLabel?: string;
  onConfirm: () => void;
}) {
  // Keep the last title while the dialog animates out, after the item is gone.
  const shown = useRef(title);
  if (open) shown.current = title;
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{shown.current}</AlertDialogTitle>
          <AlertDialogDescription>{text}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-xl">Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="rounded-xl bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  onSubmit,
  submitLabel,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  onSubmit: () => void;
  submitLabel: string;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          {children}
          <DialogFooter className="gap-2 pt-2">
            <Button type="button" variant="outline" className="rounded-xl" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" className="rounded-xl">
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

type Errors = Record<string, string>;
const input = "h-10 rounded-xl";

export function ExpenseDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Expense | null;
}) {
  const { update } = useFinance();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState<Category>("Food");
  const [date, setDate] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [description, setDescription] = useState("");
  const [recurring, setRecurring] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? "");
    setAmount(editing ? String(editing.amount) : "");
    setCategory(editing?.category ?? "Food");
    setDate(editing?.date ?? toISO(new Date()));
    setMethod(editing?.method ?? "UPI");
    setDescription(editing?.description ?? "");
    setRecurring(editing?.recurring ?? false);
    setErrors({});
  }, [open, editing]);

  function submit() {
    const e: Errors = {};
    if (!title.trim()) e["title"] = "Give this expense a title";
    if (toNumber(amount) <= 0) e["amount"] = "Enter an amount above 0";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) e["date"] = "Choose a date";
    setErrors(e);
    if (Object.keys(e).length) return;
    const item: Expense = {
      id: editing?.id ?? newId(),
      title: title.trim(),
      amount: toNumber(amount),
      category,
      date,
      method,
      description: description.trim(),
      recurring,
    };
    update((s) => ({
      ...s,
      expenses: editing ? s.expenses.map((x) => (x.id === editing.id ? item : x)) : [item, ...s.expenses],
    }));
    toast.success(editing ? "Expense updated" : "Expense added");
    onOpenChange(false);
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit expense" : "Add expense"}
      description="Amounts are in your selected currency."
      onSubmit={submit}
      submitLabel={editing ? "Save changes" : "Add expense"}
    >
      <Field label="Expense title" error={errors["title"]}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="e.g. Groceries" className={input} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" error={errors["amount"]}>
          <Input type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={input} />
        </Field>
        <Field label="Date" error={errors["date"]}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        </Field>
        <Field label="Category">
          <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
            <SelectTrigger className={input} aria-label="Category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CATEGORIES.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Payment method">
          <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod)}>
            <SelectTrigger className={input} aria-label="Payment method">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAYMENT_METHODS.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Description">
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="Optional note" className="rounded-xl" rows={2} />
      </Field>
      <div className="flex items-center justify-between rounded-xl border border-border p-3">
        <div>
          <p className="text-sm font-medium">Recurring expense</p>
          <p className="text-xs text-muted-foreground">Mark bills that repeat every month.</p>
        </div>
        <Switch checked={recurring} onCheckedChange={setRecurring} aria-label="Recurring expense" />
      </div>
    </FormDialog>
  );
}

export function IncomeDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Income | null;
}) {
  const { update } = useFinance();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<Income["type"]>("Other");
  const [date, setDate] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? "");
    setAmount(editing ? String(editing.amount) : "");
    setType(editing?.type ?? "Other");
    setDate(editing?.date ?? toISO(new Date()));
    setErrors({});
  }, [open, editing]);

  function submit() {
    const e: Errors = {};
    if (!title.trim()) e["title"] = "Name this income source";
    if (toNumber(amount) <= 0) e["amount"] = "Enter an amount above 0";
    if (!date) e["date"] = "Choose a date";
    setErrors(e);
    if (Object.keys(e).length) return;
    const item: Income = { id: editing?.id ?? newId(), title: title.trim(), amount: toNumber(amount), type, date };
    update((s) => ({
      ...s,
      incomes: editing ? s.incomes.map((x) => (x.id === editing.id ? item : x)) : [...s.incomes, item],
    }));
    toast.success(editing ? "Income updated" : "Income added");
    onOpenChange(false);
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit income" : "Add income"}
      description="Enter the amount you receive each month."
      onSubmit={submit}
      submitLabel={editing ? "Save changes" : "Add income"}
    >
      <Field label="Source" error={errors["title"]}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="e.g. Freelance design" className={input} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Monthly amount" error={errors["amount"]}>
          <Input type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={input} />
        </Field>
        <Field label="Income date" error={errors["date"]}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        </Field>
      </div>
      <Field label="Type">
        <Select value={type} onValueChange={(v) => setType(v as Income["type"])}>
          <SelectTrigger className={input} aria-label="Income type">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Salary">Salary</SelectItem>
            <SelectItem value="Other">Additional income</SelectItem>
          </SelectContent>
        </Select>
      </Field>
    </FormDialog>
  );
}

export function TransferDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Transfer | null;
}) {
  const { update } = useFinance();
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [from, setFrom] = useState<TransferAccount>("Bank account");
  const [to, setTo] = useState<TransferAccount>("Savings account");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!open) return;
    setTitle(editing?.title ?? "");
    setAmount(editing ? String(editing.amount) : "");
    setDate(editing?.date ?? toISO(new Date()));
    setFrom(editing?.from ?? "Bank account");
    setTo(editing?.to ?? "Savings account");
    setNote(editing?.note ?? "");
    setErrors({});
  }, [open, editing]);

  function submit() {
    const e: Errors = {};
    if (!title.trim()) e["title"] = "Give this transfer a title";
    if (toNumber(amount) <= 0) e["amount"] = "Enter an amount above 0";
    if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) e["date"] = "Choose a date";
    if (from === to) e["to"] = "Choose a different place than the one it leaves";
    setErrors(e);
    if (Object.keys(e).length) return;
    const item: Transfer = {
      id: editing?.id ?? newId(),
      title: title.trim(),
      amount: toNumber(amount),
      date,
      from,
      to,
      note: note.trim(),
    };
    update((s) => ({
      ...s,
      transfers: editing
        ? s.transfers.map((x) => (x.id === editing.id ? item : x))
        : [item, ...s.transfers],
    }));
    toast.success(editing ? "Transfer updated" : "Transfer added");
    onOpenChange(false);
  }

  const accounts = TRANSFER_ACCOUNTS.map((c) => (
    <SelectItem key={c} value={c}>
      {c}
    </SelectItem>
  ));

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit transfer" : "Add transfer"}
      description="Money moved between your own accounts. It does not count as income or spending."
      onSubmit={submit}
      submitLabel={editing ? "Save changes" : "Add transfer"}
    >
      <Field label="Transfer title" error={errors["title"]}>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="e.g. Move to savings" className={input} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" error={errors["amount"]}>
          <Input type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={input} />
        </Field>
        <Field label="Date" error={errors["date"]}>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={input} />
        </Field>
        <Field label="From">
          <Select value={from} onValueChange={(v) => setFrom(v as TransferAccount)}>
            <SelectTrigger className={input} aria-label="From">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>{accounts}</SelectContent>
          </Select>
        </Field>
        <Field label="To" error={errors["to"]}>
          <Select value={to} onValueChange={(v) => setTo(v as TransferAccount)}>
            <SelectTrigger className={input} aria-label="To">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>{accounts}</SelectContent>
          </Select>
        </Field>
      </div>
      <Field label="Note">
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Optional note" className="rounded-xl" rows={2} />
      </Field>
    </FormDialog>
  );
}

export function GoalDialog({
  open,
  onOpenChange,
  editing,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Goal | null;
}) {
  const { update } = useFinance();
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [saved, setSaved] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setTarget(editing ? String(editing.target) : "");
    setSaved(editing ? String(editing.saved) : "");
    setErrors({});
  }, [open, editing]);

  function submit() {
    const e: Errors = {};
    if (!name.trim()) e["name"] = "Name your goal";
    if (toNumber(target) <= 0) e["target"] = "Enter a target above 0";
    if (toNumber(saved) < 0) e["saved"] = "Enter 0 or more";
    setErrors(e);
    if (Object.keys(e).length) return;
    const item: Goal = { id: editing?.id ?? newId(), name: name.trim(), target: toNumber(target), saved: toNumber(saved) };
    update((s) => ({
      ...s,
      goals: editing ? s.goals.map((x) => (x.id === editing.id ? item : x)) : [...s.goals, item],
    }));
    toast.success(editing ? "Goal updated" : "Goal added");
    onOpenChange(false);
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit goal" : "Add a goal"}
      description="Set a target and how much you have saved so far."
      onSubmit={submit}
      submitLabel={editing ? "Save changes" : "Add goal"}
    >
      <Field label="Goal name" error={errors["name"]}>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Emergency fund" className={input} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Target amount" error={errors["target"]}>
          <Input type="number" min={0} value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0" className={input} />
        </Field>
        <Field label="Saved so far" error={errors["saved"]}>
          <Input type="number" min={0} value={saved} onChange={(e) => setSaved(e.target.value)} placeholder="0" className={input} />
        </Field>
      </div>
    </FormDialog>
  );
}

export function HoldingDialog({
  open,
  onOpenChange,
  editing,
  categories,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  editing: Holding | null;
  categories: string[];
}) {
  const { update } = useFinance();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Other");
  const [amount, setAmount] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? "");
    setCategory(editing?.category ?? categories[0] ?? "Other");
    setAmount(editing ? String(editing.amount) : "");
    setErrors({});
  }, [open, editing, categories]);

  function submit() {
    const e: Errors = {};
    if (!name.trim()) e["name"] = "Name this investment";
    if (toNumber(amount) <= 0) e["amount"] = "Enter an amount above 0";
    setErrors(e);
    if (Object.keys(e).length) return;
    const item: Holding = { id: editing?.id ?? newId(), name: name.trim(), category, amount: toNumber(amount) };
    update((s) => ({
      ...s,
      holdings: editing ? s.holdings.map((x) => (x.id === editing.id ? item : x)) : [...s.holdings, item],
    }));
    toast.success(editing ? "Investment updated" : "Investment added");
    onOpenChange(false);
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Edit investment" : "Add investment"}
      description="Record the amount you have put in. Finora does not track live prices."
      onSubmit={submit}
      submitLabel={editing ? "Save changes" : "Add investment"}
    >
      <Field label="Name" error={errors["name"]}>
        <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="e.g. Index fund SIP" className={input} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category">
          <Select value={category} onValueChange={setCategory}>
            <SelectTrigger className={input} aria-label="Investment category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field label="Amount invested" error={errors["amount"]}>
          <Input type="number" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" className={input} />
        </Field>
      </div>
    </FormDialog>
  );
}
