import assert from "node:assert/strict";
import {
  cmToFeetInchesDisplay,
  cmToFeetInchesExact,
  cmToTotalInches,
  feetInchesToCm,
  formatHeightImperial,
  kgToLb,
  lbToKg,
  parseFiniteNumber,
  roundTo,
  validateAge,
  validateHeightCm,
  validateWeightKg,
} from "../src/utils/units.ts";

// Required conversion test cases (Section 3.4)
// 1. 185 cm -> 72.8346 in ≈ 6 ft 0.83 in (display rounded 6 ft 1 in) — never 5 ft 8 in
assert.equal(roundTo(cmToTotalInches(185), 4), 72.8346);
assert.deepEqual(cmToFeetInchesExact(185), { feet: 6, inches: 0.83 });
assert.deepEqual(cmToFeetInchesDisplay(185), { feet: 6, inches: 1 });
assert.equal(formatHeightImperial(185), "6 ft 1 in");
assert.notEqual(formatHeightImperial(185), "5 ft 8 in");

// 2. 172.7 cm -> approx 5 ft 8 in
assert.deepEqual(cmToFeetInchesDisplay(172.7), { feet: 5, inches: 8 });
assert.equal(formatHeightImperial(172.7), "5 ft 8 in");

// 3. 180 cm -> approx 5 ft 10.87 in
assert.deepEqual(cmToFeetInchesExact(180), { feet: 5, inches: 10.87 });

// 4. 1 in -> 2.54 cm; 12 in -> 1 ft
assert.equal(feetInchesToCm(0, 1), 2.54);
assert.equal(feetInchesToCm(1, 0), 30.48);
assert.deepEqual(cmToFeetInchesDisplay(30.48), { feet: 1, inches: 0 });

// 5. 6 ft 0 in -> must NOT fall back to 6 ft 7 in
assert.equal(feetInchesToCm(6, 0), 182.88);
assert.deepEqual(cmToFeetInchesDisplay(182.88), { feet: 6, inches: 0 });

// 6. Rounding boundary: 182.87 cm -> 5 ft 11.996 in -> carries cleanly to 6 ft 0 in (not 5 ft 12 in)
assert.deepEqual(cmToFeetInchesDisplay(182.87), { feet: 6, inches: 0 });

// 7. Weight conversions: 60 kg, 100 kg, 1 lb
assert.equal(kgToLb(60), 132.28);
assert.equal(kgToLb(100), 220.46);
assert.equal(lbToKg(1), 0.453592);

// 8. Decimal values & round-trip without precision drift
assert.equal(roundTo(lbToKg(kgToLb(70.5, 6), 6), 2), 70.5);
assert.equal(roundTo(feetInchesToCm(cmToFeetInchesExact(175.5).feet, cmToFeetInchesExact(175.5).inches), 1), 175.5);
const exact185 = cmToFeetInchesExact(185);
assert.ok(Math.abs(feetInchesToCm(exact185.feet, exact185.inches) - 185) < 0.05);

// 9. Empty, invalid, negative, NaN, Infinity, and out-of-range inputs
assert.equal(parseFiniteNumber(""), null);
assert.equal(parseFiniteNumber("   "), null);
assert.equal(parseFiniteNumber("abc"), null);
assert.equal(parseFiniteNumber("Infinity"), null);
assert.equal(parseFiniteNumber("NaN"), null);

assert.ok(validateHeightCm(null) !== null);
assert.ok(validateHeightCm(0) !== null);
assert.ok(validateHeightCm(-170) !== null);
assert.ok(validateHeightCm(Number.POSITIVE_INFINITY) !== null);
assert.ok(validateHeightCm(50) !== null);
assert.ok(validateHeightCm(300) !== null);
assert.equal(validateHeightCm(185), null);

assert.ok(validateWeightKg(null) !== null);
assert.ok(validateWeightKg(0) !== null);
assert.ok(validateWeightKg(-60) !== null);
assert.ok(validateWeightKg(Number.NaN) !== null);
assert.ok(validateWeightKg(10) !== null);
assert.ok(validateWeightKg(500) !== null);
assert.equal(validateWeightKg(60), null);

assert.ok(validateAge(12) !== null);
assert.ok(validateAge(101) !== null);
assert.ok(validateAge(25.5) !== null);
assert.equal(validateAge(28), null);

console.log("FitHub unit conversion tests passed!");
