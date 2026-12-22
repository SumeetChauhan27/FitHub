import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const repoRoot = path.resolve(root, "..");

const appJson = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));
assert.equal(appJson.expo.name, "FitHub");
assert.equal(appJson.expo.scheme, "fithub");
assert.equal(appJson.expo.android.package, "com.fithub.app");
assert.equal(appJson.expo.ios.bundleIdentifier, "com.fithub.app");
assert.ok(JSON.stringify(appJson.expo.plugins || []).includes("expo-notifications"), "expo-notifications plugin must be registered");

const easJson = JSON.parse(fs.readFileSync(path.join(root, "eas.json"), "utf8"));
assert.equal(easJson.build.preview.android.buildType, "apk");
assert.equal(easJson.build.production.android.buildType, "app-bundle");

const sql = fs.readFileSync(path.join(repoRoot, "sql", "fithub_schema.sql"), "utf8");
assert.ok(sql.includes("enable row level security"));
assert.ok(sql.includes("subscription_plans"));
assert.ok(sql.includes("muscle_recovery_states"));

const appScreen = fs.readFileSync(path.join(root, "src", "screens", "FitHubApp.tsx"), "utf8");
assert.ok(!appScreen.includes("OFFLINE_FALLBACK"), "Fake offline fallback user must not exist");
assert.ok(!appScreen.includes("demo-login/demo-aarav"), "Hardcoded demo-aarav auto-login must not exist");
assert.ok(appScreen.includes('"unauthenticated"'), "Unauthenticated sign-in state must exist");
assert.ok(appScreen.includes("__DEV__"), "Any dev demo helper must be gated behind __DEV__");
const profileTabScreen = fs.readFileSync(path.join(root, "src", "components", "ProfileTab.tsx"), "utf8");
assert.ok(appScreen.includes("ProfileTab"), "FitHubApp must render ProfileTab");
assert.ok(profileTabScreen.includes("Permanent Baseline"), "Permanent baseline card must exist in ProfileTab");
assert.ok(profileTabScreen.includes("Edit Height"), "ProfileTab must provide explicit Edit Height flow");
assert.ok(profileTabScreen.includes("90-Day Consistency Challenge"), "ProfileTab must surface 90-day challenge card");
assert.ok(profileTabScreen.includes("Badges & Achievements"), "ProfileTab must surface 5-category badges card");
assert.ok(profileTabScreen.includes("Notifications & Quiet Hours"), "ProfileTab must surface notification controls");
assert.ok(!profileTabScreen.includes("\u{1F512}"), "ProfileTab must not render padlock emojis");
assert.ok(appScreen.includes("SearchableSelectModal"), "FitHubApp must use SearchableSelectModal for Region & Diet");
const trainTabScreen = fs.readFileSync(path.join(root, "src", "components", "TrainingTab.tsx"), "utf8");
assert.ok(appScreen.includes("TrainingTab"), "FitHubApp must render TrainingTab");
assert.ok(trainTabScreen.includes("TrainingCategoryCard"), "TrainingTab must use TrainingCategoryCard for unified training selection");
assert.ok(appScreen.includes("/api/v1/plans/weight-training/active"), "FitHubApp must load persisted Weight Training weekly plan");
assert.ok(appScreen.includes("/api/v1/ml/readiness"), "FitHubApp must surface ML readiness / privacy controls");
assert.ok(!appScreen.includes("\u{1F512}"), "FitHubApp must not render padlock emojis");

const trainingCatalog = fs.readFileSync(path.join(root, "src", "data", "trainingCategories.ts"), "utf8");
assert.ok(trainingCatalog.includes("Coming soon"), "Disabled training categories must explicitly state Coming soon");

const appJson2 = JSON.parse(fs.readFileSync(path.join(root, "app.json"), "utf8"));
assert.equal(appJson2.expo.ios.usesAppleSignIn, true, "Apple Sign-In entitlement must be enabled for iOS");
assert.deepEqual(appJson2.expo.android.permissions, [], "Unused location/motion Android permissions must be removed until Health Connect ships (S0-07)");
assert.ok(JSON.stringify(appJson2.expo.plugins || []).includes("expo-secure-store"), "expo-secure-store plugin must be registered");

const apiService = fs.readFileSync(path.join(root, "src", "services", "api.ts"), "utf8");
assert.ok(apiService.includes("your_pc_ip"), "API host resolver must reject placeholder YOUR_PC_IP strings");
assert.ok(apiService.includes("expo-secure-store"), "Mobile auth token persistence must use expo-secure-store on native");
assert.ok(apiService.includes("15000"), "API requests must enforce 15s timeout (S0-04)");
assert.ok(apiService.includes("!IS_DEV"), "Release builds must reject localhost/empty EXPO_PUBLIC_API_URL (S0-04)");
assert.ok(apiService.includes("isAllowedReleaseApiUrl"), "Release builds must enforce HTTPS and reject RFC1918 LAN IPs");
assert.ok(apiService.includes("isPrivateOrLocalNetworkHost"), "API host guard must block private LAN ranges in release");

assert.ok(!appScreen.includes("IRON-VIP01"), "Sample gym code IRON-VIP01 must not appear in mobile UI");
assert.ok(!appScreen.includes("sandbox_sig"), "Sandbox payment signature must not appear in mobile UI");
assert.ok(appScreen.includes("paymentsEnabled"), "Mobile paywall must check server payments_enabled flag");

assert.ok(appScreen.includes("SocialAuthButtons"), "FitHubApp must render SocialAuthButtons on Sign-In");
assert.ok(appScreen.includes("WeightTrainingSettingsModal"), "FitHubApp must render WeightTrainingSettingsModal inside Train tab");
assert.ok(trainTabScreen.includes("Equipment, Schedule & Safety"), "TrainingTab must provide direct access to Equipment, Schedule & Safety");
assert.ok(trainTabScreen.includes("Weight Training"), "TrainingTab must clearly identify Weight Training active state");
assert.ok(trainTabScreen.includes("SESSION ADAPTATION"), "TrainingTab must render segmented session adaptation controls");
assert.ok(trainTabScreen.includes("Log Workout & Feedback"), "TrainingTab must prominently include Log Workout & Feedback action");
const todayTabScreen = fs.readFileSync(path.join(root, "src", "components", "TodayTab.tsx"), "utf8");
assert.ok(appScreen.includes("TodayTab"), "FitHubApp must render TodayTab");
assert.ok(todayTabScreen.includes("WeeklyCalendarStrip"), "TodayTab must render WeeklyCalendarStrip (S1-02)");
assert.ok(todayTabScreen.includes("CalorieMacroRingSvg"), "TodayTab must render CalorieMacroRingSvg");
assert.ok(todayTabScreen.includes("MuscleRecoverySvg"), "TodayTab must render MuscleRecoverySvg");
assert.ok(todayTabScreen.includes("RadialGradient"), "TodayTab hero must render ambient radial gradient glow");
assert.ok(appScreen.includes("ActiveWorkoutModal"), "FitHubApp must render 3-phase ActiveWorkoutModal (S1-02)");
assert.ok(appScreen.includes("/api/v1/diet/eating-out"), "FitHubApp Diet tab must query Eating Out swaps (S2-03)");
assert.ok(appScreen.includes("/api/v1/account/export"), "FitHubApp Profile must support DPDP JSON export (S2-04)");
assert.ok(appScreen.includes("translateText"), "FitHubApp must wire EN/HI translations (S2-04)");
assert.ok(profileTabScreen.includes("AthleteScoreCard"), "ProfileTab must render AthleteScoreCard (S3-01)");
const dietTabScreen = fs.readFileSync(path.join(root, "src", "components", "DietTab.tsx"), "utf8");
assert.ok(appScreen.includes("DietTab") && dietTabScreen.includes("CalorieMacroRingSvg"), "DietTab must render CalorieMacroRingSvg");
const coachTabScreen = fs.readFileSync(path.join(root, "src", "components", "CoachTab.tsx"), "utf8");
assert.ok(appScreen.includes("CoachTab") && coachTabScreen.includes("FitHub AI Coach"), "CoachTab must render FitHub AI Coach");

const fasCard = fs.readFileSync(path.join(root, "src", "components", "AthleteScoreCard.tsx"), "utf8");
assert.ok(fasCard.includes("FitHub Athlete Score"), "AthleteScoreCard must render FitHub Athlete Score heading");
assert.ok(fasCard.includes("Weekly Training Digest"), "AthleteScoreCard must render Weekly Training Digest");

const calStrip = fs.readFileSync(path.join(root, "src", "components", "WeeklyCalendarStrip.tsx"), "utf8");
assert.ok(calStrip.includes("PERFECT WEEK"), "WeeklyCalendarStrip must surface Perfect Week indicator");

const activeModal = fs.readFileSync(path.join(root, "src", "components", "ActiveWorkoutModal.tsx"), "utf8");
assert.ok(activeModal.includes("DYNAMIC WARMUP"), "ActiveWorkoutModal must render Dynamic Warmup phase");
assert.ok(activeModal.includes("ACTIVE COOLDOWN"), "ActiveWorkoutModal must render Active Cooldown phase");
assert.ok(activeModal.includes("Too Heavy? Lighten"), "ActiveWorkoutModal must allow intra-set safe load reduction");

const wtModal = fs.readFileSync(path.join(root, "src", "components", "WeightTrainingSettingsModal.tsx"), "utf8");
assert.ok(wtModal.includes("Weight Training Settings"), "WeightTrainingSettingsModal must have Weight Training Settings title");
assert.ok(wtModal.includes("Equipment, Schedule & Safety"), "WeightTrainingSettingsModal must show Equipment, Schedule & Safety subsection");
assert.ok(wtModal.includes("Save Settings"), "WeightTrainingSettingsModal must provide Save Settings button");

const onboarding = fs.readFileSync(path.join(root, "src", "screens", "OnboardingFlow.tsx"), "utf8");
assert.ok(onboarding.includes("const totalSteps = 11;"), "OnboardingFlow must now use 11 steps (Slide 11 relocated)");
assert.ok(!onboarding.includes("Equipment, Schedule & Safety"), "Old Slide 11 must be removed from general onboarding");
assert.ok(!onboarding.includes("step === 12"), "No step === 12 must remain in onboarding");
assert.ok(onboarding.includes("step === 11") && onboarding.includes("Your training style & nutrition"), "Former Slide 12 must become Slide 11");
assert.ok(onboarding.includes("What is your body type?"), "Body type onboarding step must exist");
assert.ok(onboarding.includes("What is your date of birth?"), "DOB onboarding step must exist");
assert.ok(onboarding.includes("SearchableSelectModal"), "OnboardingFlow must use SearchableSelectModal for Region & Diet");
assert.ok(onboarding.includes("TrainingCategoryCard"), "OnboardingFlow must render TrainingCategoryCard");
assert.ok(onboarding.includes("SocialAuthButtons"), "OnboardingFlow must render SocialAuthButtons on Account Creation");
assert.ok(!onboarding.includes("Google Sign-In · Coming Soon"), "Static Coming Soon Google button must be replaced");
assert.ok(onboarding.includes("mlTrainingConsent"), "OnboardingFlow must include explicit opt-in ML consent toggle");
assert.ok(!onboarding.includes("\u{1F512}"), "OnboardingFlow must not render padlock emojis");
assert.ok(onboarding.includes("inviteCode"), "OnboardingFlow signup must support private beta invitation code input");

const appModalShell = fs.readFileSync(path.join(root, "src", "components", "AppModalShell.tsx"), "utf8");
assert.ok(appModalShell.includes("export const AppModalShell"), "AppModalShell shared modal wrapper must exist");
assert.ok(appModalShell.includes("export const ToggleSwitch"), "ToggleSwitch native animated control must exist");
assert.ok(fs.existsSync(path.join(root, "src", "components", "ExerciseVisualSvg.tsx")), "ExerciseVisualSvg must exist");
assert.ok(fs.existsSync(path.join(root, "src", "components", "ExerciseDetailModal.tsx")), "ExerciseDetailModal must exist");
assert.ok(fs.existsSync(path.join(root, "src", "components", "WorkoutHistoryModal.tsx")), "WorkoutHistoryModal must exist");
assert.ok(fs.existsSync(path.join(root, "src", "components", "FoodDetailModal.tsx")), "FoodDetailModal must exist");
assert.ok(appScreen.includes("AppModalShell") && appScreen.includes("ToggleSwitch"), "FitHubApp must use shared AppModalShell and ToggleSwitch primitives");
assert.ok(onboarding.includes("AppModalShell"), "OnboardingFlow DOB modal must use AppModalShell");
assert.ok(trainTabScreen.includes("ExerciseDetailModal") && trainTabScreen.includes("WorkoutHistoryModal"), "TrainingTab must wire ExerciseDetailModal and WorkoutHistoryModal");
assert.ok(activeModal.includes("ExerciseVisualSvg"), "ActiveWorkoutModal must render ExerciseVisualSvg");
assert.ok(dietTabScreen.includes("FoodDetailModal"), "DietTab must wire FoodDetailModal");
assert.ok(coachTabScreen.includes("renderFormattedMessage") && coachTabScreen.includes("THINKING"), "CoachTab must format responses and show thinking indicator");
assert.ok(profileTabScreen.includes("ToggleSwitch"), "ProfileTab must use ToggleSwitch controls");
assert.ok(wtModal.includes("ExerciseVisualSvg"), "WeightTrainingSettingsModal must display equipment visual icons");

const designSystem = fs.readFileSync(path.join(root, "src", "components", "DesignSystem.tsx"), "utf8");
const motionPrimitives = fs.readFileSync(path.join(root, "src", "components", "MotionPrimitives.tsx"), "utf8");
const themeTokens = fs.readFileSync(path.join(root, "src", "theme", "tokens.ts"), "utf8");
assert.ok(designSystem.includes("export const AnimatedProgressBar"), "DesignSystem must provide native-driver AnimatedProgressBar");
assert.ok(designSystem.includes("importantForAccessibility"), "LoadingSkeleton must hide decorative pulse from TalkBack");
assert.ok(motionPrimitives.includes("useAppActive"), "MotionPrimitives must pause background animations when app is inactive");
assert.ok(themeTokens.includes("a11yHitSlop"), "Tokens must define accessible touch hitSlop");
assert.ok(appModalShell.includes("accessibilityViewIsModal"), "AppModalShell must scope TalkBack focus to active modals");
assert.ok(activeModal.includes('accessibilityLiveRegion="polite"'), "ActiveWorkoutModal must announce rest countdown changes politely");
assert.ok(coachTabScreen.includes('accessibilityLiveRegion="polite"'), "CoachTab must announce thinking state politely");

console.log("FitHub iOS/Android & SQL config checks passed!");
