import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  Bell,
  CheckCircle2,
  FileBarChart,
  LayoutDashboard,
  LineChart,
  LogOut,
  MessagesSquare,
  Moon,
  NotebookText,
  PiggyBank,
  Receipt,
  Search,
  Settings,
  Sparkles,
  Sun,
  TriangleAlert,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { useAccount } from "@/hooks/use-account";
import { initialsOf } from "@/lib/auth/errors";
import { signOutEverywhere } from "@/lib/auth/session";
import { budgetAlerts } from "@/lib/finance/calc";
import { cn } from "@/lib/utils";
import { useFinance } from "@/store/finance";
import { Disclaimer, Logo, Pill } from "./ui";

export const NAV = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/expenses", label: "Expense Tracker", icon: Receipt },
  { to: "/journal", label: "Transaction Journal", icon: NotebookText },
  { to: "/budget", label: "Budget Planner", icon: PiggyBank },
  { to: "/assistant", label: "Ask Finora", icon: MessagesSquare },
  { to: "/advisor", label: "AI Investment Advisor", icon: Sparkles },
  { to: "/portfolio", label: "Investment Portfolio", icon: LineChart },
  { to: "/reports", label: "Financial Reports", icon: FileBarChart },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function NavItems({ pathname }: { pathname: string }) {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenu className="gap-1">
      {NAV.map((item) => {
        const active = pathname === item.to;
        return (
          <SidebarMenuItem key={item.to}>
            <SidebarMenuButton
              asChild
              isActive={active}
              tooltip={item.label}
              className={cn(
                "relative h-10 rounded-xl px-3 text-sm transition-colors",
                active && "bg-sidebar-accent font-medium text-sidebar-accent-foreground",
              )}
            >
              <Link to={item.to} onClick={() => setOpenMobile(false)}>
                {active && (
                  <motion.span
                    layoutId="nav-indicator"
                    className="absolute top-2 bottom-2 left-0 w-1 rounded-full bg-sidebar-primary"
                  />
                )}
                <item.icon className={cn(active && "text-sidebar-primary")} />
                <span>{item.label}</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        );
      })}
    </SidebarMenu>
  );
}

function GlobalSearch() {
  const { state, money } = useFinance();
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const term = q.trim().toLowerCase();
  const pages = term ? NAV.filter((n) => n.label.toLowerCase().includes(term)) : [];
  const tx = term
    ? state.expenses
        .filter((e) => `${e.title} ${e.category} ${e.description}`.toLowerCase().includes(term))
        .slice(0, 5)
    : [];
  const close = () => {
    setOpen(false);
    setQ("");
  };
  return (
    <div className="relative hidden w-full max-w-xs md:block">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        placeholder="Search pages and transactions"
        aria-label="Search pages and transactions"
        className="h-10 rounded-xl border-border/70 bg-card pl-9"
      />
      {open && term && (
        <div className="absolute top-12 right-0 left-0 z-50 rounded-xl border border-border bg-popover p-2 shadow-soft">
          {pages.length + tx.length === 0 && (
            <p className="px-2 py-3 text-sm text-muted-foreground">No results for “{q}”.</p>
          )}
          {pages.map((p) => (
            <button
              key={p.to}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                close();
                void navigate({ to: p.to });
              }}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted"
            >
              <p.icon className="size-4 text-muted-foreground" />
              {p.label}
            </button>
          ))}
          {tx.map((e) => (
            <button
              key={e.id}
              type="button"
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => {
                close();
                void navigate({ to: "/expenses", search: { q: e.title } });
              }}
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted"
            >
              <span className="truncate">
                {e.title} <span className="text-muted-foreground">· {e.category}</span>
              </span>
              <span className="tabular-nums">{money(e.amount)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const { state, now, money } = useFinance();
  const alerts = useMemo(() => budgetAlerts(state, now, money), [state, now, money]);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative rounded-xl" aria-label="Notifications">
          <Bell />
          {alerts.length > 0 && (
            <span className="absolute top-1 right-1 grid size-4 place-items-center rounded-full bg-destructive text-[10px] font-semibold text-destructive-foreground">
              {alerts.length}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 rounded-2xl p-0">
        <p className="border-b border-border px-4 py-3 text-sm font-semibold">Notifications</p>
        <div className="max-h-80 overflow-y-auto p-2">
          {alerts.length === 0 && (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              You're all caught up. Budget and goal alerts appear here.
            </p>
          )}
          {alerts.map((a) => (
            <div key={a.id} className="flex gap-3 rounded-xl px-2 py-2.5">
              {a.level === "success" ? (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
              ) : (
                <TriangleAlert
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    a.level === "danger" ? "text-destructive" : "text-warning",
                  )}
                />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium">{a.title}</p>
                <p className="text-xs text-muted-foreground">{a.message}</p>
              </div>
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function TopBar({ title }: { title: string }) {
  const { now, ready, theme, setTheme, loadSample, flush } = useFinance();
  const account = useAccount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const name = account.full_name;
  const initials = initialsOf(name);

  async function logOut() {
    // Save first: once signed out, nothing more can be written to the account.
    await flush();
    await signOutEverywhere(queryClient);
    toast.success("You have been signed out");
    void navigate({ to: "/auth", replace: true });
  }
  const date = ready
    ? now.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
    : "";
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/70 bg-background/80 px-4 backdrop-blur-md sm:px-6 print:hidden">
      <SidebarTrigger className="rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-muted-foreground">
          Finora AI <span className="mx-1">/</span> {title}
        </p>
        <p className="truncate text-sm font-semibold">{title}</p>
      </div>
      <GlobalSearch />
      <div className="hidden text-right lg:block">
        <p className="text-xs text-muted-foreground">{date}</p>
        <p className="max-w-40 truncate text-sm font-medium">Welcome, {name.split(" ")[0]}</p>
      </div>
      <Notifications />
      <Button
        variant="ghost"
        size="icon"
        className="rounded-xl"
        aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      >
        {theme === "dark" ? <Sun /> : <Moon />}
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Account menu"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-gradient-navy text-xs font-semibold text-navy-foreground"
          >
            {initials}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 rounded-xl">
          <DropdownMenuLabel className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 font-normal">
            <span className="grid size-10 place-items-center rounded-full bg-gradient-navy text-sm font-semibold text-navy-foreground">
              {initials}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{name}</span>
              <span className="block truncate text-xs text-muted-foreground">@{account.username}</span>
              <span className="block truncate text-xs text-muted-foreground">{account.email}</span>
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void navigate({ to: "/account" })}>My Profile</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void navigate({ to: "/settings" })}>Account Settings</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void navigate({ to: "/account", hash: "security" })}>
            Security Settings
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void navigate({ to: "/onboarding" })}>
            Update financial profile
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              loadSample();
              toast.success("Sample project data loaded");
            }}
          >
            Load sample data
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => void logOut()}>
            <LogOut /> Logout
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}

function ShellSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading your finances">
      <Skeleton className="h-9 w-64 rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (l) => l.pathname });
  const navigate = useNavigate();
  const { state, ready, reset } = useFinance();
  const needsOnboarding = ready && !state.onboarded && pathname !== "/onboarding";

  useEffect(() => {
    if (needsOnboarding) void navigate({ to: "/onboarding" });
  }, [needsOnboarding, navigate]);

  if (pathname === "/onboarding") return <>{children}</>;

  const title =
    NAV.find((n) => n.to === pathname)?.label ?? (pathname === "/account" ? "My Profile" : "Finora AI");
  return (
    <SidebarProvider>
      <Sidebar collapsible="icon" className="print:hidden">
        <SidebarHeader className="px-3 py-4">
          <Link to="/dashboard" className="flex items-center gap-3 overflow-hidden">
            <Logo />
            <span className="min-w-0 group-data-[collapsible=icon]:hidden">
              <span className="block truncate text-base font-semibold text-sidebar-accent-foreground">
                Finora AI
              </span>
              <span className="block truncate text-[11px] text-sidebar-foreground/70">
                Smart Expense & Investment Advisor
              </span>
            </span>
          </Link>
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/50">Menu</SidebarGroupLabel>
            <SidebarGroupContent>
              <NavItems pathname={pathname} />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="p-3 group-data-[collapsible=icon]:hidden">
          <div className="rounded-xl bg-sidebar-accent/60 p-3 text-xs leading-relaxed text-sidebar-foreground/80">
            Earn Smart. Spend Wise.
            <br />
            Save Better. Invest Smarter.
          </div>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>
      <SidebarInset className="min-w-0 bg-background bg-page">
        <TopBar title={title} />
        <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {!ready || needsOnboarding ? (
            <ShellSkeleton />
          ) : (
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
            >
              {state.isSample && (
                <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-purple/25 bg-purple/8 px-4 py-3 text-sm print:hidden">
                  <Pill tone="purple">Illustrative data</Pill>
                  <span className="min-w-0 flex-1 basis-full text-muted-foreground sm:basis-0">
                    These figures are sample project data, not yours. Edit anything, or start fresh with
                    your own numbers.
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-lg"
                    onClick={() => {
                      reset();
                      void navigate({ to: "/onboarding" });
                    }}
                  >
                    Use my own data
                  </Button>
                </div>
              )}
              {children}
            </motion.div>
          )}
          <footer className="mt-10 border-t border-border/70 pt-5">
            <Disclaimer />
          </footer>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
