import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { formatMoney } from "@/lib/finance/format";
import type { ChatMessage } from "@/lib/finance/assistant";
import { buildSample } from "@/lib/finance/sample";
import { EMPTY_STATE, type FinanceState } from "@/lib/finance/types";

// Single persistence seam: swap these two functions for API calls to move the
// data to a backend without touching the pages.
const KEY = "finora-state-v1";
const THEME_KEY = "finora-theme";
const CHAT_KEY = "finora-assistant-v1";
const MAX_SAVED_MESSAGES = 60;

function loadChat(): ChatMessage[] {
  try {
    const p: unknown = JSON.parse(localStorage.getItem(CHAT_KEY) ?? "[]");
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

function load(): FinanceState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_STATE;
    const p = JSON.parse(raw) as Partial<FinanceState>;
    return {
      ...EMPTY_STATE,
      ...p,
      profile: { ...EMPTY_STATE.profile, ...p.profile },
      budget: { ...EMPTY_STATE.budget, ...p.budget },
      calc: { ...EMPTY_STATE.calc, ...p.calc },
      settings: {
        ...EMPTY_STATE.settings,
        ...p.settings,
        notify: { ...EMPTY_STATE.settings.notify, ...p.settings?.notify },
      },
    };
  } catch {
    return EMPTY_STATE;
  }
}

type Theme = "light" | "dark";
interface Store {
  state: FinanceState;
  /** False until the saved data has been read in the browser. */
  ready: boolean;
  /** The current date, fixed once the app has loaded in the browser. */
  now: Date;
  update: (fn: (s: FinanceState) => FinanceState) => void;
  loadSample: () => void;
  reset: () => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  money: (n: number) => string;
  /** The single Ask Finora conversation, kept in this browser. */
  chat: ChatMessage[];
  setChat: (fn: (c: ChatMessage[]) => ChatMessage[]) => void;
}

const Ctx = createContext<Store | null>(null);
const EPOCH = new Date(2000, 0, 1);

export function FinanceProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FinanceState>(EMPTY_STATE);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState<Date>(EPOCH);
  const [theme, setThemeState] = useState<Theme>("light");
  const [chat, setChatState] = useState<ChatMessage[]>([]);

  useEffect(() => {
    setState(load());
    setChatState(loadChat());
    setNow(new Date());
    setThemeState(localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light");
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(state));
  }, [state, ready]);

  useEffect(() => {
    if (ready) localStorage.setItem(CHAT_KEY, JSON.stringify(chat.slice(-MAX_SAVED_MESSAGES)));
  }, [chat, ready]);

  const setChat = useCallback((fn: (c: ChatMessage[]) => ChatMessage[]) => setChatState(fn), []);

  const setTheme = useCallback((t: Theme) => {
    setThemeState(t);
    localStorage.setItem(THEME_KEY, t);
    document.documentElement.classList.toggle("dark", t === "dark");
  }, []);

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
    }),
    [state, ready, now, theme, setTheme, chat, setChat],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useFinance() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useFinance must be used inside FinanceProvider");
  return ctx;
}

export const newId = () => crypto.randomUUID();
