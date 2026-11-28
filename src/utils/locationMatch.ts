// Both axes must be close: a shared name ("London, Ontario") must never select a distant preset.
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
