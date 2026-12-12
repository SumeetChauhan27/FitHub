export type AppLanguage = "en" | "hi";

export const APP_LANGUAGE_STORAGE_KEY = "fithub_app_language";

export const LANGUAGE_OPTIONS: { id: AppLanguage; label: string }[] = [
  { id: "en", label: "English" },
  { id: "hi", label: "हिन्दी (Hindi)" },
];

export const TRANSLATIONS = {
  en: {
    tab_today: "TODAY",
    tab_train: "TRAIN",
    tab_diet: "DIET",
    tab_coach: "COACH",
    tab_profile: "PROFILE",
    ready_to_train: "READY TO TRAIN",
    start_session: "Start Session",
    train_now: "Train Now",
    diet_builder_title: "Personalized Diet Builder",
    update_diet_plan: "Update My Diet Plan",
    food_search_title: "Indian & Global Food Search",
    food_search_hint: "Search katori, roti, idli, dosa, paneer, or protein foods with household portions.",
    eating_out_title: "Eating Out Smart Swaps",
    eating_out_hint: "Diet-safe restaurant & canteen swaps with household portion visual guides.",
    quick_meal_estimator: "Quick Meal Text Estimator",
    confirm_log_meal: "Confirm & Log Meal",
    privacy_title: "Privacy, Data & Recommendation Engine",
    app_language_label: "App Language",
    export_my_data: "Export My Data (JSON)",
    delete_account_btn: "Delete Account & Stored Data",
    sign_out: "Sign Out",
    my_diet_only: "My Diet Only",
    all_diets: "All Foods",
    athlete_score_title: "FitHub Athlete Score (90d)",
    weekly_digest_title: "Weekly Training Digest",
  },
  hi: {
    tab_today: "आज",
    tab_train: "कसरत",
    tab_diet: "आहार",
    tab_coach: "कोच",
    tab_profile: "प्रोफ़ाइल",
    ready_to_train: "ट्रेनिंग के लिए तैयार",
    start_session: "सत्र शुरू करें",
    train_now: "अभी शुरू करें",
    diet_builder_title: "व्यक्तिगत आहार योजना (Diet Builder)",
    update_diet_plan: "आहार योजना अपडेट करें",
    food_search_title: "भारतीय और वैश्विक भोजन खोज",
    food_search_hint: "कटोरी, रोटी, इडली, डोसा, पनीर आदि घरेलू मात्रा के साथ खोजें और लॉग करें।",
    eating_out_title: "बाहर खाने के स्मार्ट विकल्प (Eating Out)",
    eating_out_hint: "आपके आहार और एलर्जी के अनुसार रेस्तरां व कैंटीन के बेहतर विकल्प।",
    quick_meal_estimator: "त्वरित भोजन अनुमानक",
    confirm_log_meal: "पुष्टि करें और लॉग करें",
    privacy_title: "गोपनीयता, डेटा और भाषा सेटिंग्स",
    app_language_label: "ऐप भाषा",
    export_my_data: "मेरा डेटा डाउनलोड करें (JSON)",
    delete_account_btn: "खाता और संग्रहीत डेटा हटाएं",
    sign_out: "साइन आउट",
    my_diet_only: "केवल मेरा आहार",
    all_diets: "सभी भोजन",
    athlete_score_title: "फ़िटहब एथलीट स्कोर (90 दिन)",
    weekly_digest_title: "साप्ताहिक प्रशिक्षण सारांश",
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.en;

export function isSupportedLanguage(val: unknown): val is AppLanguage {
  return val === "en" || val === "hi";
}

export function translateText(lang: AppLanguage, key: TranslationKey): string {
  return TRANSLATIONS[lang]?.[key] ?? TRANSLATIONS.en[key];
}

export const HOUSEHOLD_PORTION_PRESETS: { label: string; multiplier: number }[] = [
  { label: "0.5×", multiplier: 0.5 },
  { label: "1×", multiplier: 1.0 },
  { label: "1.5×", multiplier: 1.5 },
  { label: "2×", multiplier: 2.0 },
];
