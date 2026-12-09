import { supabase } from "@/integrations/supabase/client";
import { createFileRoute, Link } from "@tanstack/react-router";
import { RotateCcw, ShieldCheck, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { ConfirmDialog } from "@/components/finora/dialogs";
import { Logo, PageIntro, Pill } from "@/components/finora/ui";
import { Button } from "@/components/ui/button";
import {
  buildAssistantContext,
  MAX_QUESTION_CHARS,
  MAX_TURNS,
  messageText,
  type AssistantRequest,
  type ChatMessage,
} from "@/lib/finance/assistant";
import { newId, useFinance } from "@/store/finance";

const TITLE = "Ask Finora – Finora AI";
const DESCRIPTION =
  "Ask questions about your expenses and budgets and get AI-written explanations of your spending patterns and budget ideas.";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AssistantPage,
});

const STARTERS = [
  "Where did most of my money go this month?",
  "Which budgets am I close to exceeding, and why?",
  "How has my spending changed over recent months?",
  "Suggest new category limits so I can save more each month.",
];

type Status = "ready" | "submitted" | "streaming";
type Frame =
  { type: "delta"; text: string } | { type: "error"; message: string } | { type: "done" };
const GENERIC_ERROR = "The assistant could not answer just now. Please try again.";

function AssistantPage() {
  const { state, now, ready, chat, setChat } = useFinance();
  const [status, setStatus] = useState<Status>("ready");
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const composerRef = useRef<HTMLDivElement>(null);

  const context = useMemo(() => buildAssistantContext(state, now), [state, now]);
  const hasData = context.income > 0 || context.categories.length > 0;
  const busy = status !== "ready";

  const focusInput = useCallback(() => {
    composerRef.current?.querySelector("textarea")?.focus();
  }, []);
  useEffect(() => {
    if (ready && !busy) focusInput();
  }, [ready, busy, focusInput]);
  // Leaving the page stops an answer in progress.
  useEffect(() => () => abortRef.current?.abort(), []);

  const ask = useCallback(
    async (history: ChatMessage[]) => {
      const answerId = newId();
      const controller = new AbortController();
      abortRef.current = controller;
      setError(null);
      setStatus("submitted");
      let received = "";
      const fail = (message: string) => {
        setError(message);
        if (!received) setChat((c) => c.filter((m) => m.id !== answerId));
      };
      try {
        const body: AssistantRequest = {
          context,
          messages: history
            .slice(-MAX_TURNS)
            .map((m) => ({ role: m.role, text: messageText(m).slice(0, 12000) })),
        };
        // Only the Stop button or leaving the page cancels this request.
        const { data: auth } = await supabase.auth.getSession();
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${auth.session?.access_token ?? ""}`,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          fail(GENERIC_ERROR);
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const handle = (line: string) => {
          if (!line.trim()) return;
          const frame = JSON.parse(line) as Frame;
          if (frame.type === "delta") {
            received += frame.text;
            const text = received;
            setStatus("streaming");
            setChat((c) => {
              const answer: ChatMessage = {
                id: answerId,
                role: "assistant",
                parts: [{ type: "text", text }],
              };
              return c.some((m) => m.id === answerId)
                ? c.map((m) => (m.id === answerId ? answer : m))
                : [...c, answer];
            });
          } else if (frame.type === "error") {
            fail(frame.message);
          }
        };
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          lines.forEach(handle);
        }
        handle(buffer);
        if (!received) fail(GENERIC_ERROR);
      } catch (e) {
        // Stopping keeps whatever was already written.
        if (!(e instanceof DOMException && e.name === "AbortError")) {
          console.error(e);
          fail(GENERIC_ERROR);
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setStatus("ready");
      }
    },
    [context, setChat],
  );

  const send = (raw: string) => {
    const text = raw.trim().slice(0, MAX_QUESTION_CHARS);
    if (!text || busy) return;
    const next: ChatMessage[] = [
      ...chat,
      { id: newId(), role: "user", parts: [{ type: "text", text }] },
    ];
    setChat(() => next);
    void ask(next);
  };
  const last = chat.at(-1);
  const canRetry = !busy && error !== null && last?.role === "user";

  return (
    <div>
      <PageIntro
        title="Ask Finora"
        text="Ask about your expenses and budgets. Answers are written by an AI model from the figures you have saved."
        action={
          chat.length > 0 ? (
            <Button
              variant="outline"
              size="sm"
              className="rounded-lg"
              disabled={busy}
              onClick={() => setConfirmClear(true)}
            >
              <RotateCcw /> Start over
            </Button>
          ) : undefined
        }
      />

      <section className="flex h-[calc(100dvh-17rem)] min-h-[30rem] flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-border/70 px-4 py-3 sm:px-6">
          <Logo className="size-8" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">Ask Finora</p>
            <p className="truncate text-xs text-muted-foreground">
              Reading {context.month} and recent months
            </p>
          </div>
          <Pill tone="purple">AI-generated</Pill>
          {state.isSample && <Pill tone="amber">Sample data</Pill>}
        </header>

        <Conversation>
          <ConversationContent className="mx-auto w-full max-w-3xl gap-6 px-4 py-6 sm:px-6">
            {chat.length === 0 && (
              <div className="flex flex-col items-center gap-3 py-6 text-center">
                <Logo className="size-12" />
                <h2 className="text-lg font-semibold tracking-tight">
                  What would you like to understand?
                </h2>
                <p className="max-w-md text-sm text-muted-foreground">
                  {hasData
                    ? "Ask in your own words, or start with one of these."
                    : "There is nothing to explain yet. Add your income and a few expenses first, then come back and ask."}
                </p>
                {hasData ? (
                  <div className="mt-2 grid w-full max-w-xl gap-2 sm:grid-cols-2">
                    {STARTERS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        disabled={busy}
                        onClick={() => send(s)}
                        className="rounded-xl border border-border bg-background px-4 py-3 text-left text-sm transition-colors hover:border-primary/50 hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring focus-visible:outline-hidden"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Button asChild size="sm" className="mt-2 rounded-lg">
                    <Link to="/expenses">Go to Expense Tracker</Link>
                  </Button>
                )}
              </div>
            )}

            {chat.map((m) => (
              <Message key={m.id} from={m.role}>
                <MessageContent className="group-[.is-user]:rounded-2xl group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                  {m.parts.map((part, i) =>
                    m.role === "assistant" ? (
                      <MessageResponse key={i} isAnimating={busy && m.id === last?.id}>
                        {part.text}
                      </MessageResponse>
                    ) : (
                      <p key={i} className="whitespace-pre-wrap break-words">
                        {part.text}
                      </p>
                    ),
                  )}
                </MessageContent>
              </Message>
            ))}

            {status === "submitted" && (
              <Message from="assistant">
                <MessageContent>
                  <Shimmer>Looking at your figures…</Shimmer>
                </MessageContent>
              </Message>
            )}

            {error && (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm"
              >
                <TriangleAlert className="size-4 shrink-0 text-destructive" />
                <span className="min-w-0 flex-1 basis-48">{error}</span>
                {canRetry && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-lg"
                    onClick={() => void ask(chat)}
                  >
                    Try again
                  </Button>
                )}
              </div>
            )}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

        <div ref={composerRef} className="border-t border-border/70 px-4 py-3 sm:px-6">
          <div className="mx-auto w-full max-w-3xl">
            <PromptInput
              onSubmit={(message: PromptInputMessage) => {
                send(message.text);
              }}
            >
              <PromptInputTextarea
                autoFocus
                // Keep the draft while an answer is being written.
                onKeyDown={(e) => {
                  if (busy && e.key === "Enter" && !e.shiftKey) e.preventDefault();
                }}
                aria-label="Your question"
                maxLength={MAX_QUESTION_CHARS}
                placeholder="Ask about your spending or budgets…"
              />
              <PromptInputFooter className="justify-end">
                <PromptInputSubmit
                  status={status}
                  onStop={() => abortRef.current?.abort()}
                  aria-label={busy ? "Stop answering" : "Send question"}
                />
              </PromptInputFooter>
            </PromptInput>
            <p className="mt-2 flex gap-2 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
              <span>
                When you ask, a summary of your income, spending, budgets and goals is sent to an AI
                model to write the answer. Answers can be wrong: check the figures, and treat
                suggestions as education, not financial advice.
              </span>
            </p>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={(o) => !o && setConfirmClear(false)}
        title="Start a new conversation?"
        text="This removes the current conversation from this browser. Your expenses and budgets are not affected."
        confirmLabel="Start over"
        onConfirm={() => {
          setChat(() => []);
          setError(null);
          setConfirmClear(false);
        }}
      />
    </div>
  );
}
