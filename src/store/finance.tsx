import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import type { ChatMessage } from "@/lib/finance/assistant";
import { restoreSavedState } from "@/lib/finance/backup";
import { formatMoney } from "@/lib/finance/format";
import { buildSample } from "@/lib/finance/sample";
import { EMPTY_STATE, type FinanceState } from "@/lib/finance/types";

// Single persistence seam. A person's finances live in their account (one private
// `finance_data` record per user); the theme and the Ask Finora chat stay in the browser.
// LEGACY_KEY is the copy saved before accounts existed, offered for import once.
const LEGACY_KEY = "finora-state-v1";
const LEGACY_CHAT_KEY = "finora-assistant-v1";
const THEME_KEY = "finora-theme";
const chatKey = (userId: string) => `finora-assistant-v1:${userId}`;
const dismissedKey = (userId: string) => `finora-import-dismissed:${userId}`;
const MAX_SAVED_MESSAGES = 60;
const SAVE_DELAY_MS = 600;

function readChat(key: string): ChatMessage[] {
  try {
    const p: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(p)) return [];
    return (p as ChatMessage[]).filter(
      (m) =>
        typeof m?.id === "string" &&
        (m.role === "user" || m.role === "assistant") &&
        Array.isArray(m.parts) &&
        m.parts.every((x) => x?.type === "text" && typeof x.text === "string"),
    );
  } catch {
    return [];
  }
}

/** The finances saved in this browser before accounts existed, if any were set up. */
function readBrowserCopy(): FinanceState | null {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return null;
    const state = restoreSavedState(JSON.parse(raw));
    return state.onboarded ? state : null;
  } catch {
    return null;
  }
}

type Theme = "light" | "dark";
interface Store {
  state: FinanceState;
  /** False until the account's saved data has been read. */
  ready: boolean;
  /** The current date, fixed once the app has loaded in the browser. */
  now: Date;
  update: (fn: (s: FinanceState) => FinanceState) => void;
  loadSample: () => void;
  reset: () => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  money: (n: number) => string;
  /** The single Ask Finora conversation, kept in this browser for this account. */
  chat: ChatMessage[];
  setChat: (fn: (c: ChatMessage[]) => ChatMessage[]) => void;
  /** Finances saved in this browser before accounts existed, not yet imported. */
  browserCopy: FinanceState | null;
  /** True when the import should be offered without being asked for. */
  offerImport: boolean;
  importBrowserCopy: () => void;
  dismissImportOffer: () => void;
  /** Writes any unsaved change to the account now. */
  flush: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);
const EPOCH = new Date(2000, 0, 1);

export function FinanceProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [state, setState] = useState<FinanceState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [now, setNow] = useState<Date>(EPOCH);
  const [theme, setThemeState] = useState<Theme>("light");
  const [chat, setChatState] = useState<ChatMessage[]>([]);
  const [browserCopy, setBrowserCopy] = useState<FinanceState | null>(null);
  const [offerImport, setOfferImport] = useState(false);

  const latest = useRef(state);
  latest.current = state;
  const savedJson = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());
  const warned = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    setLoadFailed(false);
    setNow(new Date());
    setThemeState(localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light");
    void (async () => {
      const { data, error } = await supabase
        .from("finance_data")
        .select("state")
        .eq("user_id", userId)
        .maybeSingle();
      if (cancelled) return;
      // Never fall back to an empty state on a failed read: saving it would overwrite the account.
      if (error) {
        setLoadFailed(true);
        return;
      }
      const loaded = data ? restoreSavedState(data.state) : EMPTY_STATE;
      savedJson.current = JSON.stringify(loaded);
      setState(loaded);
      setChatState(readChat(chatKey(userId)));
      const copy = readBrowserCopy();
      setBrowserCopy(copy);
      setOfferImport(copy !== null && !data && localStorage.getItem(dismissedKey(userId)) !== "1");
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, attempt]);

  const save = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    // One write at a time, so an older save can never land after a newer one.
    saving.current = saving.current.then(async () => {
      const json = JSON.stringify(latest.current);
      if (json === savedJson.current) return;
      const { error } = await supabase
        .from("finance_data")
        .upsert(
          { user_id: userId, state: JSON.parse(json) as { [key: string]: Json | undefined } },
          { onConflict: "user_id" },
        );
      if (error) {
        if (!alive.current) return;
        if (!warned.current) {
          warned.current = true;
          toast.error("Your latest changes couldn't be saved to your account. We'll keep trying.");
        }
        timer.current = setTimeout(save, 5000);
        return;
      }
      savedJson.current = json;
      if (warned.current) {
        warned.current = false;
        toast.success("Your changes are saved again.");
      }
    });
    return saving.current;
  }, [userId]);

  useEffect(() => {
    if (!ready || JSON.stringify(state) === savedJson.current) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_DELAY_MS);
  }, [state, ready, save]);

  // Save straight away when the tab is hidden or the pages are left.
  useEffect(() => {
    if (!ready) return;
    alive.current = true;
    const onHide = () => {
      if (document.visibilityState === "hidden") void save();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      if (timer.current) clearTimeout(timer.current);
      void save();
      alive.current = false;
    };
  }, [ready, save]);

  useEffect(() => {
    if (ready)
      localStorage.setItem(chatKey(userId), JSON.stringify(chat.slice(-MAX_SAVED_MESSAGES)));
  }, [chat, ready, userId]);

  const setChat = useCallback((fn: (c: ChatMessage[]) => ChatMessage[]) => setChatState(fn), []);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    localStorage.setItem(THEME_KEY, t);
    document.documentElement.classList.toggle("dark", t === "dark");
  }, []);

  const importBrowserCopy = useCallback(() => {
    const copy = readBrowserCopy();
    if (!copy) return;
    setState(copy);
    const oldChat = readChat(LEGACY_CHAT_KEY);
    if (oldChat.length > 0) setChatState(oldChat);
    // The copy now belongs to the account, so it no longer stays readable in this browser.
    localStorage.removeItem(LEGACY_KEY);
    localStorage.removeItem(LEGACY_CHAT_KEY);
    setBrowserCopy(null);
    setOfferImport(false);
  }, []);

  const dismissImportOffer = useCallback(() => {
    localStorage.setItem(dismissedKey(userId), "1");
    setOfferImport(false);
  }, [userId]);

  const flush = useCallback(async () => {
    await save();
  }, [save]);

  const value = useMemo<Store>(
    () => ({
      state,
      ready,
      now,
      update: (fn) => setState((s) => fn(s)),
      loadSample: () => setState((s) => ({ ...buildSample(new Date()), settings: s.settings })),
      reset: () => {
        setState(EMPTY_STATE);
        setChatState([]);
      },
      theme,
      setTheme,
      money: (n) => formatMoney(n, state.settings.currency),
      chat,
      setChat,
      browserCopy,
      offerImport,
      importBrowserCopy,
      dismissImportOffer,
      flush,
    }),
    [
      state,
      ready,
      now,
      theme,
      setTheme,
      chat,
      setChat,
      browserCopy,
      offerImport,
      importBrowserCopy,
      dismissImportOffer,
      flush,
    ],
  );

  if (loadFailed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4">
        <div className="max-w-md text-center">
          <h1 className="text-xl font-semibold tracking-tight">We couldn't load your finances</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing has been changed. Check your connection and try again.
          </p>
          <Button className="mt-6 rounded-xl" onClick={() => setAttempt((a) => a + 1)}>
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFinance() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useFinance must be used inside FinanceProvider");
  return ctx;
}

export const newId = () => crypto.randomUUID();
