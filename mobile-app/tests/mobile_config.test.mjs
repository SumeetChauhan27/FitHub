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

console.log("FitHub iOS/Android & SQL config checks passed!");
