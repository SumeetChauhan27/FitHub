import React, { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StyleSheet,
  Modal,
} from "react-native";
import { COLORS } from "../theme/tokens";
import { ApiError, apiRequest, getStoredToken, setStoredToken } from "../services/api";
import { MuscleRecoverySvg } from "../components/MuscleRecoverySvg";
import { CalorieMacroRingSvg } from "../components/CalorieMacroRingSvg";

type TabId = "today" | "train" | "diet" | "coach" | "tribe";
type TrainSec = "heavy_weight" | "yoga" | "cardio_hiit" | "bodyweight_mobility";
type AuthState = "loading" | "unauthenticated" | "authenticated";
type AuthMode = "login" | "register";

export const FitHubApp: React.FC = () => {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authFullName, setAuthFullName] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [devDemoProfiles, setDevDemoProfiles] = useState<any[]>([]);
  const [loadError, setLoadError] = useState("");

  const [tab, setTab] = useState<TabId>("today");
  const [trainSec, setTrainSec] = useState<TrainSec>("heavy_weight");
  const [dash, setDash] = useState<any>(null);
  const [plan, setPlan] = useState<any>(null);
  const [dietPlan, setDietPlan] = useState<any>(null);
  const [country, setCountry] = useState("IN");
  const [dietType, setDietType] = useState("veg");
  const [bodyType, setBodyType] = useState("mesomorph");
  const [weightInput, setWeightInput] = useState("70");
  const [heightInput, setHeightInput] = useState("170");
  const [messages, setMessages] = useState<any[]>([]);
  const [coachInput, setCoachInput] = useState("");
  const [paywallVisible, setPaywallVisible] = useState(false);
  const [plans, setPlans] = useState<any[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState("plan-pro-annual");
  const [payMethod, setPayMethod] = useState<"upi_autopay" | "card" | "netbanking">("upi_autopay");
  const [payerHandle, setPayerHandle] = useState("athlete@okaxis");
  const [autoDebitConsent, setAutoDebitConsent] = useState(true);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [gymCodeInput, setGymCodeInput] = useState("");
  const [gymSponsorship, setGymSponsorship] = useState<any>(null);
  const [notice, setNotice] = useState("");

  async function loadDevDemoProfilesIfEnabled() {
    if (typeof __DEV__ === "undefined" || !__DEV__) {
      setDevDemoProfiles([]);
      return;
    }
    try {
      const dp = await apiRequest("/api/v1/auth/demo-profiles");
      setDevDemoProfiles(dp?.profiles || []);
    } catch {
      setDevDemoProfiles([]);
    }
  }

  async function bootstrap() {
    setAuthState("loading");
    setLoadError("");
    const tok = await getStoredToken();
    if (!tok) {
      setDash(null);
      setAuthState("unauthenticated");
      await loadDevDemoProfilesIfEnabled();
      return;
    }
    try {
      await refreshAll();
      setAuthState("authenticated");
    } catch (e: any) {
      if (e instanceof ApiError && e.status === 401) {
        await setStoredToken("");
        setDash(null);
        setAuthError("Session expired. Please sign in again.");
        setAuthState("unauthenticated");
        await loadDevDemoProfilesIfEnabled();
      } else {
        setLoadError(e?.message || "Could not connect to FitHub server.");
        setAuthState("authenticated");
      }
    }
  }

  async function submitAuth() {
    setAuthError("");
    const emailTrim = authEmail.trim().toLowerCase();
    if (emailTrim.length < 3) {
      setAuthError("Enter a valid email address.");
      return;
    }
    if (authPassword.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      return;
    }
    if (authMode === "register" && authFullName.trim().length < 2) {
      setAuthError("Enter your full name (at least 2 characters).");
      return;
    }
    try {
      setAuthBusy(true);
      const path = authMode === "login" ? "/api/v1/auth/login" : "/api/v1/auth/register";
      const body =
        authMode === "login"
          ? { email: emailTrim, password: authPassword }
          : {
              email: emailTrim,
              password: authPassword,
              full_name: authFullName.trim(),
              country_code: country,
              diet_preference: dietType,
              body_type: bodyType,
              weight_kg: parseFloat(weightInput) || 70,
              height_cm: parseFloat(heightInput) || 170,
            };
      const res = await apiRequest(path, { method: "POST", body: JSON.stringify(body) });
      await setStoredToken(res.access_token);
      setAuthPassword("");
      await refreshAll();
      setAuthState("authenticated");
    } catch (e: any) {
      setAuthError(e?.message || "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signInDevDemo(userId: string) {
    if (typeof __DEV__ === "undefined" || !__DEV__) return;
    try {
      setAuthBusy(true);
      setAuthError("");
      const res = await apiRequest(`/api/v1/auth/demo-login/${encodeURIComponent(userId)}`, { method: "POST" });
      await setStoredToken(res.access_token);
      await refreshAll();
      setAuthState("authenticated");
    } catch (e: any) {
      setAuthError(e?.message || "Dev demo sign-in failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    await setStoredToken("");
    setDash(null);
    setPlan(null);
    setDietPlan(null);
    setMessages([]);
    setGymSponsorship(null);
    setNotice("");
    setLoadError("");
    setAuthError("");
    setAuthState("unauthenticated");
    await loadDevDemoProfilesIfEnabled();
  }

  async function refreshAll(secOverride?: TrainSec) {
    const activeSec = secOverride || trainSec;
    const [d, dp, c, p, gs] = await Promise.all([
      apiRequest("/api/v1/dashboard"),
      apiRequest("/api/v1/diet/plan"),
      apiRequest("/api/v1/coach/history"),
      apiRequest("/api/v1/workouts/generate", { method: "POST", body: JSON.stringify({ section: activeSec, mood_or_adapt: "standard" }) }),
      apiRequest("/api/v1/gym/member/status").catch(() => ({ has_gym_access: false, sponsorship: null })),
    ]);
    setDash(d);
    setDietPlan(dp);
    setGymSponsorship(gs?.sponsorship || null);
    setCountry(d.profile.country_code || "IN");
    setDietType(d.profile.diet_preference || "veg");
    setBodyType(d.profile.body_type || "mesomorph");
    setWeightInput(String(d.profile.weight_kg || 70));
    setHeightInput(String(d.profile.height_cm || 170));
    setMessages(c.messages || []);
    setPlan(p);
  }

  useEffect(() => {
    bootstrap();
  }, []);

  async function buildCustomDiet() {
    try {
      const res = await apiRequest("/api/v1/diet/plan", {
        method: "POST",
        body: JSON.stringify({
          country_code: country,
          diet_type: dietType,
          body_type: bodyType,
          weight_kg: parseFloat(weightInput) || 70,
          height_cm: parseFloat(heightInput) || 170,
          save_to_profile: true,
        }),
      });
      setDietPlan(res);
    } catch {}
  }

  async function switchSection(sec: TrainSec) {
    setTrainSec(sec);
    try {
      const p = await apiRequest("/api/v1/workouts/generate", { method: "POST", body: JSON.stringify({ section: sec, mood_or_adapt: "standard" }) });
      setPlan(p);
    } catch {}
  }

  async function openUpgrade(featureHint?: string) {
    setPayError(featureHint ? `Pro Feature: ${featureHint}` : "");
    try {
      const data = await apiRequest("/api/v1/subscriptions/plans");
      setPlans(data.plans || []);
    } catch {
      setPlans([
        { id: "plan-free", name: "FitHub Free", price_inr: 0, price_usd: 0, billing_cycle: "forever", tier_code: "free" },
        { id: "plan-pro-monthly", name: "FitHub Pro Monthly", price_inr: 99, price_usd: 1.99, billing_cycle: "monthly", tier_code: "pro" },
        { id: "plan-pro-annual", name: "FitHub Pro Annual", price_inr: 1099, price_usd: 13.99, billing_cycle: "annual", tier_code: "pro" },
      ]);
    }
    setPaywallVisible(true);
  }

  async function completeAutoDebitCheckout() {
    setPayError("");
    if (selectedPlanId === "plan-free") {
      try {
        setPaying(true);
        await apiRequest("/api/v1/subscriptions/switch", { method: "POST", body: JSON.stringify({ plan_id: "plan-free" }) });
        await refreshAll();
        setPaywallVisible(false);
      } catch (e: any) {
        setPayError(e.message || "Could not switch plan");
      } finally {
        setPaying(false);
      }
      return;
    }
    if (!autoDebitConsent) {
      setPayError("Confirm auto-debit authorization to continue.");
      return;
    }
    try {
      setPaying(true);
      const order = await apiRequest("/api/v1/payments/checkout/create-order", {
        method: "POST",
        body: JSON.stringify({ plan_id: selectedPlanId, payment_method: payMethod }),
      });
      const verified = await apiRequest("/api/v1/payments/checkout/verify", {
        method: "POST",
        body: JSON.stringify({
          plan_id: selectedPlanId,
          order_id: order.order_id,
          payment_id: `pay_mob_${Date.now()}`,
          signature: "sandbox_sig",
          payment_method: payMethod,
          payer_handle: payerHandle.trim() || "user@upi",
          auto_debit_consent: true,
        }),
      });
      await refreshAll();
      setNotice(`Pro active · ₹${verified.amount_debited_inr} auto-debit (${verified.gateway_mode})`);
      setPaywallVisible(false);
    } catch (e: any) {
      setPayError(e.message || "Auto-debit checkout failed");
    } finally {
      setPaying(false);
    }
  }

  async function redeemGymCode(closeModalAfter = false) {
    const code = gymCodeInput.trim().toUpperCase();
    if (!code) {
      setPayError("Enter a Gym Member Code first.");
      return;
    }
    try {
      setPaying(true);
      setPayError("");
      const res = await apiRequest("/api/v1/gym/member/redeem", {
        method: "POST",
        body: JSON.stringify({ pass_code: code }),
      });
      setGymCodeInput("");
      await refreshAll();
      setNotice(`Sponsored Pro Free via ${res.gym_name}`);
      if (closeModalAfter) setPaywallVisible(false);
    } catch (e: any) {
      setPayError(e.message || "Could not redeem Gym Code");
    } finally {
      setPaying(false);
    }
  }

  async function sendCoachMessage() {
    if (!coachInput.trim()) return;
    const msg = coachInput.trim();
    setCoachInput("");
    try {
      const res = await apiRequest("/api/v1/coach/chat", { method: "POST", body: JSON.stringify({ message: msg }) });
      setMessages((prev) => [...prev, { sender: "user", message: msg }, { sender: "coach", message: res.reply }]);
    } catch (e: any) {
      setMessages((prev) => [...prev, { sender: "coach", message: e.message }]);
      if (e.message.toLowerCase().includes("upgrade")) openUpgrade("Unlimited AI Personal Coach");
    }
  }

  if (authState === "loading") {
    return (
      <SafeAreaView style={[styles.root, { justifyContent: "center", alignItems: "center", padding: 24 }]}>
        <Text style={styles.brand}>FitHub</Text>
        <Text style={[styles.muted, { marginTop: 8 }]}>Checking session...</Text>
      </SafeAreaView>
    );
  }

  if (authState === "unauthenticated") {
    return (
      <SafeAreaView style={styles.root}>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingTop: 28 }]}>
          <Text style={[styles.brand, { fontSize: 26 }]}>FitHub</Text>
          <Text style={styles.muted}>Your everyday AI-powered fitness companion</Text>

          <View style={[styles.card, { gap: 10, marginTop: 8 }]}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TouchableOpacity
                onPress={() => {
                  setAuthMode("login");
                  setAuthError("");
                }}
                style={[styles.chip, authMode === "login" && styles.chipActive]}
              >
                <Text style={{ color: authMode === "login" ? "#032219" : COLORS.text, fontWeight: "700" }}>Sign In</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  setAuthMode("register");
                  setAuthError("");
                }}
                style={[styles.chip, authMode === "register" && styles.chipActive]}
              >
                <Text style={{ color: authMode === "register" ? "#032219" : COLORS.text, fontWeight: "700" }}>Create Account</Text>
              </TouchableOpacity>
            </View>

            {!!authError && <Text style={{ color: COLORS.rose, fontSize: 12 }}>{authError}</Text>}

            {authMode === "register" && (
              <TextInput
                value={authFullName}
                onChangeText={setAuthFullName}
                placeholder="Full Name"
                placeholderTextColor={COLORS.muted}
                style={[styles.input, { flex: 0 }]}
              />
            )}

            <TextInput
              value={authEmail}
              onChangeText={setAuthEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="Email address"
              placeholderTextColor={COLORS.muted}
              style={[styles.input, { flex: 0 }]}
            />
            <TextInput
              value={authPassword}
              onChangeText={setAuthPassword}
              secureTextEntry
              placeholder="Password (min 6 chars)"
              placeholderTextColor={COLORS.muted}
              style={[styles.input, { flex: 0 }]}
            />

            {authMode === "register" && (
              <View style={{ gap: 8 }}>
                <Text style={styles.muted}>Diet Preference & Country</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {["IN", "US", "GB", "AE", "JP"].map((c) => (
                    <TouchableOpacity key={c} onPress={() => setCountry(c)} style={[styles.chip, country === c && styles.chipActive]}>
                      <Text style={{ color: country === c ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {["veg", "non_veg", "vegan", "eggetarian", "pescatarian"].map((dt) => (
                    <TouchableOpacity key={dt} onPress={() => setDietType(dt)} style={[styles.chip, dietType === dt && styles.chipActive]}>
                      <Text style={{ color: dietType === dt ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>{dt.toUpperCase()}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <TextInput value={weightInput} onChangeText={setWeightInput} keyboardType="numeric" placeholder="Weight kg" placeholderTextColor={COLORS.muted} style={styles.input} />
                  <TextInput value={heightInput} onChangeText={setHeightInput} keyboardType="numeric" placeholder="Height cm" placeholderTextColor={COLORS.muted} style={styles.input} />
                </View>
              </View>
            )}

            <TouchableOpacity style={[styles.btn, { alignItems: "center", opacity: authBusy ? 0.6 : 1 }]} disabled={authBusy} onPress={submitAuth}>
              <Text style={{ color: "#032219", fontWeight: "800" }}>
                {authBusy ? "Please wait..." : authMode === "login" ? "Sign In" : "Create Free Account"}
              </Text>
            </TouchableOpacity>
          </View>

          {typeof __DEV__ !== "undefined" && __DEV__ && devDemoProfiles.length > 0 && (
            <View style={[styles.card, { gap: 8 }]}>
              <Text style={styles.title}>Dev Only: Demo Accounts</Text>
              <Text style={styles.muted}>Visible only in local development when FITHUB_ALLOW_DEMO_PROFILES=true.</Text>
              {devDemoProfiles.slice(0, 3).map((dp) => (
                <TouchableOpacity key={dp.id} style={[styles.chip, { paddingVertical: 10 }]} disabled={authBusy} onPress={() => signInDevDemo(dp.id)}>
                  <Text style={{ color: COLORS.text, fontWeight: "700", fontSize: 12 }}>{dp.full_name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (!dash) {
    return (
      <SafeAreaView style={[styles.root, { justifyContent: "center", alignItems: "center", padding: 24, gap: 12 }]}>
        <Text style={styles.brand}>FitHub</Text>
        <Text style={{ color: COLORS.rose, textAlign: "center" }}>{loadError || "Unable to load your FitHub profile."}</Text>
        <TouchableOpacity style={styles.btn} onPress={bootstrap}>
          <Text style={{ color: "#032219", fontWeight: "800" }}>Retry</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.chip} onPress={signOut}>
          <Text style={{ color: COLORS.text, fontWeight: "700" }}>Sign Out</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>FitHub</Text>
          <Text style={styles.muted}>{dash.user.full_name}</Text>
        </View>
        <TouchableOpacity style={styles.proPill} onPress={() => openUpgrade()}>
          <Text style={{ color: "#FFF", fontWeight: "700", fontSize: 12 }}>
            {dash.user.subscription_tier === "free" ? "PRO ₹99/mo" : `${dash.user.subscription_tier.toUpperCase()} ✓`}
          </Text>
        </TouchableOpacity>
      </View>

      {!!notice && <Text style={[styles.muted, { paddingHorizontal: 16, marginBottom: 4 }]}>{notice}</Text>}

      <ScrollView contentContainerStyle={styles.scroll}>
        {tab === "today" && (
          <>
            <View style={styles.card}>
              <CalorieMacroRingSvg
                goal={dash.calorie_balance.goal_kcal}
                food={dash.calorie_balance.food_kcal}
                exercise={dash.calorie_balance.exercise_kcal}
                remaining={dash.calorie_balance.remaining_kcal}
              />
            </View>
            <MuscleRecoverySvg recovery={dash.muscle_recovery} gender={dash.profile.gender} />
          </>
        )}

        {tab === "train" && (
          <View style={{ gap: 10 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {([
                ["heavy_weight", "Heavy Weight"],
                ["yoga", "Yoga"],
                ["cardio_hiit", "HIIT"],
                ["bodyweight_mobility", "Home/Bodyweight"],
              ] as [TrainSec, string][]).map(([id, label]) => (
                <TouchableOpacity key={id} onPress={() => switchSection(id)} style={[styles.chip, trainSec === id && styles.chipActive]}>
                  <Text style={{ color: trainSec === id ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 12 }}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.card}>
              <Text style={styles.title}>{plan ? plan.title : "Training Section"}</Text>
              {(plan?.exercises || []).map((ex: any) => (
                <View key={ex.exercise_id} style={{ paddingVertical: 10, borderBottomWidth: 1, borderColor: COLORS.border }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: COLORS.text, fontWeight: "700" }}>{ex.name}</Text>
                    <Text style={{ color: COLORS.emerald, fontWeight: "700", fontSize: 12 }}>{ex.sets} × {ex.reps}</Text>
                  </View>
                  <Text style={styles.muted}>Load: {ex.recommended_for_user || "Variable by level"} · Prime: {ex.primary_muscle}</Text>
                  <Text style={[styles.muted, { marginTop: 3 }]}>How: {(ex.how_to_perform || [])[1] || (ex.form_cues || [])[0] || ""}</Text>
                  {!!(ex.common_mistakes || [])[0] && (
                    <Text style={{ color: COLORS.rose, fontSize: 11, marginTop: 2 }}>
                      Fix: {ex.common_mistakes[0].mistake} → {ex.common_mistakes[0].fix}
                    </Text>
                  )}
                </View>
              ))}
              <TouchableOpacity
                style={[styles.btn, { marginTop: 12, alignItems: "center" }]}
                onPress={async () => {
                  if (!plan) return;
                  try {
                    const sets = plan.exercises.map((e: any) => ({
                      exercise_name: e.name,
                      muscle_group: e.primary_muscle,
                      weight_kg: e.suggested_weight_kg || 0,
                      reps: e.reps,
                      rpe: 8,
                    }));
                    await apiRequest("/api/v1/workouts/complete", {
                      method: "POST",
                      body: JSON.stringify({ routine_title: plan.title, duration_min: plan.duration_min, sets, share_to_feed: true }),
                    });
                    await refreshAll();
                  } catch {}
                }}
              >
                <Text style={{ color: "#032219", fontWeight: "800" }}>✓ Complete All Exercises & Finish</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {tab === "diet" && (
          <View style={{ gap: 12 }}>
            <View style={styles.card}>
              <Text style={styles.title}>Personalized Diet Builder</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 6 }}>
                {["IN", "US", "GB", "AE", "JP"].map((c) => (
                  <TouchableOpacity key={c} onPress={() => setCountry(c)} style={[styles.chip, country === c && styles.chipActive]}>
                    <Text style={{ color: country === c ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>{c}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginVertical: 6 }}>
                {["veg", "non_veg", "vegan", "eggetarian", "pescatarian"].map((dt) => (
                  <TouchableOpacity key={dt} onPress={() => setDietType(dt)} style={[styles.chip, dietType === dt && styles.chipActive]}>
                    <Text style={{ color: dietType === dt ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>{dt.toUpperCase()}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 6, marginVertical: 6 }}>
                {["ectomorph", "mesomorph", "endomorph"].map((bt) => (
                  <TouchableOpacity key={bt} onPress={() => setBodyType(bt)} style={[styles.chip, bodyType === bt && styles.chipActive]}>
                    <Text style={{ color: bodyType === bt ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>{bt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 8, marginTop: 6 }}>
                <TextInput value={weightInput} onChangeText={setWeightInput} keyboardType="numeric" placeholder="Weight kg" placeholderTextColor={COLORS.muted} style={styles.input} />
                <TextInput value={heightInput} onChangeText={setHeightInput} keyboardType="numeric" placeholder="Height cm" placeholderTextColor={COLORS.muted} style={styles.input} />
              </View>
              <TouchableOpacity style={[styles.btn, { marginTop: 10, alignItems: "center" }]} onPress={buildCustomDiet}>
                <Text style={{ color: "#032219", fontWeight: "800" }}>Generate My Diet Plan</Text>
              </TouchableOpacity>
            </View>

            {dietPlan && (
              <View style={styles.card}>
                <Text style={styles.title}>{dietPlan.country_name} · {dietPlan.diet_type.toUpperCase()} ({dietPlan.metabolic_profile.daily_calorie_target} kcal)</Text>
                {(dietPlan.meals || []).map((m: any) => (
                  <View key={m.meal_slot} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: COLORS.border }}>
                    <Text style={{ color: COLORS.emerald, fontWeight: "700", fontSize: 11 }}>{m.meal_slot.toUpperCase()}</Text>
                    <Text style={{ color: COLORS.text, fontWeight: "700" }}>{m.food_name}</Text>
                    <Text style={styles.muted}>{m.calories_kcal} kcal · P {m.protein_g}g · C {m.carbs_g}g · F {m.fat_g}g</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {tab === "coach" && (
          <View style={styles.card}>
            <Text style={styles.title}>FitHub AI Personal Coach</Text>
            {messages.map((m, idx) => (
              <View key={idx} style={{ backgroundColor: m.sender === "user" ? COLORS.emerald : COLORS.surface, padding: 10, borderRadius: 12, marginTop: 8 }}>
                <Text style={{ color: m.sender === "user" ? "#032219" : COLORS.text }}>{m.message}</Text>
              </View>
            ))}
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              <TextInput value={coachInput} onChangeText={setCoachInput} placeholder="Ask FitHub AI Coach..." placeholderTextColor={COLORS.muted} style={styles.input} />
              <TouchableOpacity style={styles.btn} onPress={sendCoachMessage}>
                <Text style={{ color: "#032219", fontWeight: "700" }}>Send</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {tab === "tribe" && (
          <View style={styles.card}>
            <Text style={styles.title}>Tribe, Gym Pass & Subscription</Text>
            <Text style={styles.muted}>Streak: {dash.user.current_streak_days} days · GrowCoins: {dash.user.grow_coins}</Text>
            {gymSponsorship ? (
              <View style={{ marginTop: 10, padding: 10, borderRadius: 12, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.emerald }}>
                <Text style={{ color: COLORS.emerald, fontWeight: "800" }}>Sponsored Free by {gymSponsorship.gym_name}</Text>
                <Text style={styles.muted}>Tier: {gymSponsorship.included_tier.toUpperCase()} · Code: {gymSponsorship.pass_code_used || "DIRECT"}</Text>
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
                <TextInput
                  value={gymCodeInput}
                  onChangeText={setGymCodeInput}
                  autoCapitalize="characters"
                  placeholder="Gym Code (e.g. IRON-VIP01)"
                  placeholderTextColor={COLORS.muted}
                  style={styles.input}
                />
                <TouchableOpacity style={styles.btn} onPress={() => redeemGymCode(false)}>
                  <Text style={{ color: "#032219", fontWeight: "700" }}>Claim</Text>
                </TouchableOpacity>
              </View>
            )}
            <TouchableOpacity style={[styles.btn, { marginTop: 12 }]} onPress={() => openUpgrade("Compare Free vs Pro AutoPay")}>
              <Text style={{ color: "#032219", fontWeight: "700" }}>FitHub Pro · ₹99/mo or ₹1,099/yr</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.chip, { marginTop: 10, alignItems: "center", paddingVertical: 10 }]} onPress={signOut}>
              <Text style={{ color: COLORS.rose, fontWeight: "700" }}>Sign Out</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <View style={styles.nav}>
        {(["today", "train", "diet", "coach", "tribe"] as TabId[]).map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)} style={{ alignItems: "center" }}>
            <Text style={{ color: tab === t ? COLORS.emerald : COLORS.muted, fontWeight: "700", fontSize: 12, textTransform: "uppercase" }}>
              {t}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Modal visible={paywallVisible} transparent animationType="slide">
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "flex-end" }}>
          <View style={[styles.card, { borderColor: COLORS.violet, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, paddingBottom: 24 }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
              <Text style={[styles.title, { fontSize: 18 }]}>Unlock FitHub Pro</Text>
              <TouchableOpacity onPress={() => setPaywallVisible(false)}>
                <Text style={{ color: COLORS.muted, fontWeight: "700", fontSize: 15 }}>✕</Text>
              </TouchableOpacity>
            </View>
            {!!payError && <Text style={{ color: COLORS.rose, fontSize: 12, marginBottom: 6 }}>{payError}</Text>}
            {plans.map((pl) => {
              const active = selectedPlanId === pl.id;
              const priceLabel = pl.price_inr > 0 ? `₹${pl.price_inr}/${pl.billing_cycle === "annual" ? "yr" : "mo"}` : "₹0 Free";
              return (
                <TouchableOpacity
                  key={pl.id}
                  onPress={() => setSelectedPlanId(pl.id)}
                  style={{
                    padding: 12,
                    backgroundColor: COLORS.surface,
                    borderRadius: 12,
                    marginTop: 8,
                    borderWidth: 1.5,
                    borderColor: active ? COLORS.emerald : COLORS.border,
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <View>
                    <Text style={{ color: COLORS.text, fontWeight: "700" }}>{pl.name}</Text>
                    <Text style={styles.muted}>{pl.billing_cycle === "annual" ? "Yearly auto-debit (save 7%)" : pl.billing_cycle === "monthly" ? "Monthly auto-debit" : "Basic access"}</Text>
                  </View>
                  <Text style={{ color: COLORS.emerald, fontWeight: "800" }}>{priceLabel}</Text>
                </TouchableOpacity>
              );
            })}

            {selectedPlanId !== "plan-free" && (
              <View style={{ marginTop: 12, gap: 8 }}>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  {([
                    ["upi_autopay", "UPI AutoPay"],
                    ["card", "Card Mandate"],
                    ["netbanking", "NetBanking"],
                  ] as ["upi_autopay" | "card" | "netbanking", string][]).map(([mId, mLabel]) => (
                    <TouchableOpacity key={mId} onPress={() => setPayMethod(mId)} style={[styles.chip, payMethod === mId && styles.chipActive]}>
                      <Text style={{ color: payMethod === mId ? "#032219" : COLORS.text, fontWeight: "700", fontSize: 11 }}>{mLabel}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput
                  value={payerHandle}
                  onChangeText={setPayerHandle}
                  placeholder="UPI ID (e.g. name@okaxis) or Bank Ref"
                  placeholderTextColor={COLORS.muted}
                  style={[styles.input, { flex: 0 }]}
                />
                <TouchableOpacity onPress={() => setAutoDebitConsent((v) => !v)} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={{ color: autoDebitConsent ? COLORS.emerald : COLORS.muted, fontWeight: "700", fontSize: 12 }}>
                    {autoDebitConsent ? "☑" : "☐"} Authorize recurring auto-debit to FitHub Merchant Account
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity style={[styles.btn, { marginTop: 14, alignItems: "center", opacity: paying ? 0.6 : 1 }]} disabled={paying} onPress={completeAutoDebitCheckout}>
              <Text style={{ color: "#032219", fontWeight: "800" }}>
                {paying ? "Processing Mandate..." : selectedPlanId === "plan-pro-monthly" ? "Start Auto-Debit ₹99/month" : selectedPlanId === "plan-pro-annual" ? "Start Auto-Debit ₹1,099/year" : "Keep Free Plan"}
              </Text>
            </TouchableOpacity>
            <View style={{ marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderColor: COLORS.border, gap: 6 }}>
              <Text style={styles.muted}>Have a Gym Member Code? (₹0 Paid by Gym)</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  value={gymCodeInput}
                  onChangeText={setGymCodeInput}
                  autoCapitalize="characters"
                  placeholder="Enter Gym Code (e.g. IRON-VIP01)"
                  placeholderTextColor={COLORS.muted}
                  style={styles.input}
                />
                <TouchableOpacity style={styles.btn} onPress={() => redeemGymCode(true)}>
                  <Text style={{ color: "#032219", fontWeight: "700" }}>Claim</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, borderBottomWidth: 1, borderColor: COLORS.border },
  brand: { color: COLORS.emerald, fontSize: 20, fontWeight: "900" },
  proPill: { backgroundColor: COLORS.violet, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  scroll: { padding: 14, gap: 12 },
  card: { backgroundColor: COLORS.card, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: COLORS.border },
  title: { color: COLORS.text, fontSize: 15, fontWeight: "700", marginBottom: 4 },
  muted: { color: COLORS.muted, fontSize: 12 },
  chip: { backgroundColor: COLORS.surface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.emerald, borderColor: COLORS.emerald },
  input: { flex: 1, backgroundColor: COLORS.surface, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: COLORS.text, borderWidth: 1, borderColor: COLORS.border },
  btn: { backgroundColor: COLORS.emerald, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10, justifyContent: "center" },
  nav: { flexDirection: "row", justifyContent: "space-around", paddingVertical: 12, borderTopWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface },
});
