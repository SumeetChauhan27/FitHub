export type DietCategoryGroup = "common" | "structured" | "cultural_exclusion" | "other";

export interface DietOption {
  id: string;
  label: string;
  group: DietCategoryGroup;
  groupLabel: string;
  description: string;
  templateFiltered: boolean;
  aliases?: string[];
}

export const DIET_OPTIONS: DietOption[] = [
  // Common Dietary Patterns
  {
    id: "non_veg",
    label: "Omnivore / Non-Vegetarian",
    group: "common",
    groupLabel: "Common Patterns",
    description: "Includes plant foods, dairy, eggs, poultry, fish, and meats.",
    templateFiltered: true,
    aliases: ["omnivore", "non vegetarian", "non-veg"],
  },
  {
    id: "veg",
    label: "Vegetarian",
    group: "common",
    groupLabel: "Common Patterns",
    description: "Plant foods and dairy without meat, poultry, fish, or eggs.",
    templateFiltered: true,
    aliases: ["vegetarian", "lacto-vegetarian"],
  },
  {
    id: "eggetarian",
    label: "Eggetarian (Lacto-Ovo)",
    group: "common",
    groupLabel: "Common Patterns",
    description: "Vegetarian diet that includes eggs.",
    templateFiltered: true,
    aliases: ["lacto-ovo vegetarian", "ovo vegetarian"],
  },
  {
    id: "vegan",
    label: "Vegan",
    group: "common",
    groupLabel: "Common Patterns",
    description: "Excludes all animal-derived products including meat, dairy, and eggs.",
    templateFiltered: true,
  },
  {
    id: "pescatarian",
    label: "Pescatarian",
    group: "common",
    groupLabel: "Common Patterns",
    description: "Vegetarian foods and eggs plus fish and seafood.",
    templateFiltered: true,
  },
  {
    id: "flexitarian",
    label: "Flexitarian",
    group: "common",
    groupLabel: "Common Patterns",
    description: "Mostly plant-forward eating with occasional meat or seafood.",
    templateFiltered: true,
  },
  {
    id: "plant_based",
    label: "Plant-Based / Whole-Food",
    group: "common",
    groupLabel: "Common Patterns",
    description: "Focuses on minimally processed legumes, grains, vegetables, and fruits.",
    templateFiltered: true,
    aliases: ["whole-food"],
  },

  // Structured Eating Patterns
  {
    id: "high_protein",
    label: "High-Protein",
    group: "structured",
    groupLabel: "Structured Approaches",
    description: "Prioritizes higher protein density per meal (uses compatible base options).",
    templateFiltered: false,
  },
  {
    id: "mediterranean",
    label: "Mediterranean",
    group: "structured",
    groupLabel: "Structured Approaches",
    description: "Olive oil, vegetables, legumes, whole grains, and fish.",
    templateFiltered: false,
  },
  {
    id: "keto",
    label: "Keto / Ketogenic",
    group: "structured",
    groupLabel: "Structured Approaches",
    description: "Very low carbohydrate, high fat pattern (uses standard balanced catalog).",
    templateFiltered: false,
    aliases: ["ketogenic"],
  },
  {
    id: "low_carb",
    label: "Low-Carb",
    group: "structured",
    groupLabel: "Structured Approaches",
    description: "Moderates starches and sugars while prioritizing protein and fiber.",
    templateFiltered: false,
  },
  {
    id: "low_fat",
    label: "Low-Fat",
    group: "structured",
    groupLabel: "Structured Approaches",
    description: "Reduces added oils and high-fat cuts.",
    templateFiltered: false,
  },
  {
    id: "paleo",
    label: "Paleo",
    group: "structured",
    groupLabel: "Structured Approaches",
    description: "Focuses on whole meats, fish, produce, nuts, and seeds.",
    templateFiltered: false,
  },
  {
    id: "dash",
    label: "DASH",
    group: "structured",
    groupLabel: "Structured Approaches",
    description: "Produce-rich, whole-grain eating pattern with lower sodium emphasis.",
    templateFiltered: false,
  },

  // Cultural, Religious & Exclusion Preferences
  {
    id: "halal",
    label: "Halal",
    group: "cultural_exclusion",
    groupLabel: "Cultural & Exclusions",
    description: "Halal-tagged and plant-based meals only.",
    templateFiltered: true,
  },
  {
    id: "kosher",
    label: "Kosher",
    group: "cultural_exclusion",
    groupLabel: "Cultural & Exclusions",
    description: "Saved as your preference (automated kosher certification filter not yet active).",
    templateFiltered: false,
  },
  {
    id: "jain_vegetarian",
    label: "Jain Vegetarian",
    group: "cultural_exclusion",
    groupLabel: "Cultural & Exclusions",
    description: "Strict vegetarian avoiding root vegetables (verified Jain filter pending).",
    templateFiltered: false,
  },
  {
    id: "dairy_free",
    label: "Dairy-Free Preference",
    group: "cultural_exclusion",
    groupLabel: "Cultural & Exclusions",
    description: "Filters out tagged dairy items; keep clinical allergies in your Profile allergy list.",
    templateFiltered: true,
  },
  {
    id: "gluten_free",
    label: "Gluten-Free Preference",
    group: "cultural_exclusion",
    groupLabel: "Cultural & Exclusions",
    description: "Filters out tagged gluten items; keep clinical allergies in your Profile allergy list.",
    templateFiltered: true,
  },

  // Other / Unspecified
  {
    id: "other",
    label: "Other / Custom",
    group: "other",
    groupLabel: "Other",
    description: "Specify your own eating pattern (saved to profile; custom recipe filtering pending).",
    templateFiltered: false,
  },
  {
    id: "prefer_not_to_say",
    label: "Prefer not to say",
    group: "other",
    groupLabel: "Other",
    description: "Keeps your eating pattern unspecified without assuming vegetarian or omnivore.",
    templateFiltered: false,
  },
];

export const DIET_SAFETY_DISCLAIMER =
  "Dietary preference guides meal suggestions and is not medical or allergen advice. Manage clinical allergies separately in Profile.";

export function isCustomDietValue(raw?: string | null): boolean {
  const val = (raw || "").trim().toLowerCase();
  return val === "other" || val.startsWith("other:");
}

export function extractCustomDietText(raw?: string | null): string {
  const val = (raw || "").trim();
  if (val.toLowerCase().startsWith("other:")) {
    return val.slice(6).trim();
  }
  return "";
}

export function buildDietStoredValue(selectedId: string, customText?: string): string {
  if (selectedId === "other") {
    const sanitized = (customText || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, 56);
    return sanitized ? `other:${sanitized}` : "other";
  }
  return selectedId;
}

export function getDietOptionById(raw?: string | null): DietOption | undefined {
  const clean = (raw || "").trim().toLowerCase();
  if (!clean) return undefined;
  if (isCustomDietValue(clean)) {
    return DIET_OPTIONS.find((d) => d.id === "other");
  }
  if (clean === "omnivore") {
    return DIET_OPTIONS.find((d) => d.id === "non_veg");
  }
  if (clean === "vegetarian" || clean === "lacto_vegetarian") {
    return DIET_OPTIONS.find((d) => d.id === "veg");
  }
  if (clean === "lacto_ovo_vegetarian") {
    return DIET_OPTIONS.find((d) => d.id === "eggetarian");
  }
  return DIET_OPTIONS.find((d) => d.id === clean);
}

export function formatDietDisplay(raw?: string | null): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "Select diet type";
  if (isCustomDietValue(trimmed)) {
    const custom = extractCustomDietText(trimmed);
    return custom ? `Other: ${custom}` : "Other / Custom";
  }
  const opt = getDietOptionById(trimmed);
  if (opt) return opt.label;
  return `Legacy diet: ${trimmed}`;
}

export function searchDietOptions(query: string, list: DietOption[] = DIET_OPTIONS): DietOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((d) => {
    if (d.label.toLowerCase().includes(q)) return true;
    if (d.groupLabel.toLowerCase().includes(q)) return true;
    if (d.description.toLowerCase().includes(q)) return true;
    return (d.aliases || []).some((a) => a.toLowerCase().includes(q));
  });
}
