export type AuthLifecycleState = "loading" | "unauthenticated" | "onboarding" | "authenticated";
export type UnauthViewState = "onboarding" | "login";

export interface BootstrapDeps {
  getToken: () => Promise<string>;
  clearToken: () => Promise<void>;
  loadServerCapabilities: () => Promise<void>;
  refreshAll: () => Promise<any>;
  loadDemoProfiles: () => Promise<void>;
  onStateChange: (nextState: AuthLifecycleState) => void;
  onUnauthViewChange: (view: UnauthViewState) => void;
  onClearDashboard: () => void;
  onAuthError: (msg: string) => void;
  onLoadError: (msg: string) => void;
}

/**
 * Restores an existing FitHub session cleanly once per app initialization.
 * Never resets authState back to "loading" after authentication succeeds.
 */
export async function executeSessionBootstrap(deps: BootstrapDeps): Promise<AuthLifecycleState> {
  deps.onStateChange("loading");
  deps.onLoadError("");
  await deps.loadServerCapabilities();

  const tok = await deps.getToken();
  if (!tok) {
    deps.onClearDashboard();
    deps.onStateChange("unauthenticated");
    await deps.loadDemoProfiles();
    return "unauthenticated";
  }

  try {
    const dash = await deps.refreshAll();
    const nextState: AuthLifecycleState = dash?.profile?.onboarding_completed
      ? "authenticated"
      : "onboarding";
    deps.onStateChange(nextState);
    return nextState;
  } catch (err: any) {
    if (Number(err?.status) === 401) {
      await deps.clearToken();
      deps.onClearDashboard();
      deps.onAuthError("Session expired. Please sign in again.");
      deps.onUnauthViewChange("login");
      deps.onStateChange("unauthenticated");
      await deps.loadDemoProfiles();
      return "unauthenticated";
    }
    deps.onLoadError(err?.message || "Could not connect to FitHub server.");
    deps.onStateChange("authenticated");
    return "authenticated";
  }
}

/**
 * Workout generation should only run on initial load (when no preview exists),
 * explicit user adaptation/section switches, or explicit plan-changing events.
 */
export function shouldGenerateWorkoutPreview(opts: {
  hasExistingPlan: boolean;
  hasExplicitOverride: boolean;
  forceRefresh?: boolean;
}): boolean {
  if (opts.forceRefresh || opts.hasExplicitOverride) return true;
  return !opts.hasExistingPlan;
}
