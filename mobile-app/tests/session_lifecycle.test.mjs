import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  executeSessionBootstrap,
  shouldGenerateWorkoutPreview,
} from "../src/utils/sessionLifecycle.ts";

const root = path.resolve(import.meta.dirname, "..");
const appSource = fs.readFileSync(path.join(root, "src", "screens", "FitHubApp.tsx"), "utf8");

// 1. Structural guard: FitHubApp must never re-run bootstrap() when authState flips
assert.ok(
  !appSource.includes('[authState === "authenticated"]'),
  "FitHubApp useEffect must never depend on authState === 'authenticated' (causes infinite bootstrap loop)"
);
assert.ok(
  appSource.includes("bootstrapInFlightRef"),
  "FitHubApp must guard bootstrap against concurrent duplicate runs"
);
assert.ok(
  appSource.includes("isAuthenticatedRef"),
  "FitHubApp must read auth state via ref for notification deep link subscription"
);

// 2. Missing token startup transitions cleanly once: loading -> unauthenticated
{
  const states = [];
  let refreshed = 0;
  const finalState = await executeSessionBootstrap({
    getToken: async () => "",
    clearToken: async () => {},
    loadServerCapabilities: async () => {},
    refreshAll: async () => {
      refreshed += 1;
      return {};
    },
    loadDemoProfiles: async () => {},
    onStateChange: (s) => states.push(s),
    onUnauthViewChange: () => {},
    onClearDashboard: () => {},
    onAuthError: () => {},
    onLoadError: () => {},
  });
  assert.equal(finalState, "unauthenticated");
  assert.deepEqual(states, ["loading", "unauthenticated"]);
  assert.equal(refreshed, 0);
}

// 3. Successful authenticated startup transitions cleanly once and stays authenticated
{
  const states = [];
  let refreshed = 0;
  const finalState = await executeSessionBootstrap({
    getToken: async () => "valid-jwt-token",
    clearToken: async () => {},
    loadServerCapabilities: async () => {},
    refreshAll: async () => {
      refreshed += 1;
      return { profile: { onboarding_completed: true } };
    },
    loadDemoProfiles: async () => {},
    onStateChange: (s) => states.push(s),
    onUnauthViewChange: () => {},
    onClearDashboard: () => {},
    onAuthError: () => {},
    onLoadError: () => {},
  });
  assert.equal(finalState, "authenticated");
  assert.deepEqual(states, ["loading", "authenticated"]);
  assert.equal(refreshed, 1, "Initial authenticated startup must invoke refreshAll exactly once");
}

// 4. Invalid / expired session (401) clears token, shows session expired message, and routes to login
{
  const states = [];
  let cleared = false;
  let unauthView = "";
  let authMsg = "";
  const err401 = Object.assign(new Error("Unauthorized"), { status: 401 });
  const finalState = await executeSessionBootstrap({
    getToken: async () => "expired-jwt",
    clearToken: async () => {
      cleared = true;
    },
    loadServerCapabilities: async () => {},
    refreshAll: async () => {
      throw err401;
    },
    loadDemoProfiles: async () => {},
    onStateChange: (s) => states.push(s),
    onUnauthViewChange: (v) => {
      unauthView = v;
    },
    onClearDashboard: () => {},
    onAuthError: (m) => {
      authMsg = m;
    },
    onLoadError: () => {},
  });
  assert.equal(finalState, "unauthenticated");
  assert.equal(cleared, true);
  assert.equal(unauthView, "login");
  assert.ok(authMsg.includes("Session expired"));
  assert.deepEqual(states, ["loading", "unauthenticated"]);
}

// 5. No automatic duplicate workout generation once a preview already exists
assert.equal(
  shouldGenerateWorkoutPreview({ hasExistingPlan: false, hasExplicitOverride: false }),
  true,
  "Initial startup without an existing preview should generate once"
);
assert.equal(
  shouldGenerateWorkoutPreview({ hasExistingPlan: true, hasExplicitOverride: false }),
  false,
  "Routine refreshes / tab switches must not re-run POST /workouts/generate"
);
assert.equal(
  shouldGenerateWorkoutPreview({ hasExistingPlan: true, hasExplicitOverride: true }),
  true,
  "Explicit adaptation switches must regenerate the preview"
);
assert.equal(
  shouldGenerateWorkoutPreview({ hasExistingPlan: true, hasExplicitOverride: false, forceRefresh: true }),
  true,
  "Settings updates with forceRefresh must regenerate the preview"
);

// 6. Tab navigation (`setTab`) only updates active tab state and does not invoke bootstrap or refreshAll
assert.ok(
  appSource.includes("onPress={() => setTab(t)}"),
  "Bottom tab navigation must switch tabs purely via setTab without reloading session"
);
assert.ok(
  !appSource.includes("}, [tab]") && !appSource.includes("}, [plan]"),
  "FitHubApp must not trigger session restoration or workout generation on tab/plan effects"
);

console.log("FitHub session lifecycle & anti-loop regression tests passed!");
