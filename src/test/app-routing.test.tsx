import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("keeps every finance page behind the signed-in gate", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const path of ["/dashboard", "/expenses", "/journal", "/budget", "/assistant", "/advisor", "/portfolio", "/reports", "/settings", "/onboarding", "/account"]) {
      const ids = router.matchRoutes(path).map((m) => m.routeId);
      expect(ids, path).toContain("/_authenticated");
    }
    for (const path of ["/auth", "/forgot-password", "/reset-password"]) {
      const ids = router.matchRoutes(path).map((m) => m.routeId);
      expect(ids, path).not.toContain("/_authenticated");
    }
  });
});
