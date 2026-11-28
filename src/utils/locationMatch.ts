/**
 * Coordinate matching for the offline preset fallback.
 * Names alone are unreliable: "London, Ontario" is not London, UK.
 * Require both axes to be close so a shared name can never select a distant preset.
 */
const COORD_TOLERANCE_DEG = 0.3;

export function findPresetMatch<T extends { lat: number; lon: number }>(
  presets: readonly T[],
  coords: { lat: number; lon: number }
): T | undefined {
  return presets.find(
    (preset) =>
      Math.abs(preset.lat - coords.lat) < COORD_TOLERANCE_DEG &&
      Math.abs(preset.lon - coords.lon) < COORD_TOLERANCE_DEG
  );
}
