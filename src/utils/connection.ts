interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
}

const SLOW_TYPES = ['slow-2g', '2g', '3g'];
const SLOW_DOWNLINK_MBPS = 1.5;

/** True on data-saver mode or a slow connection, where downloading generated speech would take longer than the answer is worth. */
export function isSlowConnection(): boolean {
  const c = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  if (!c) return false;
  return Boolean(c.saveData) || SLOW_TYPES.includes(c.effectiveType ?? '') || (c.downlink != null && c.downlink > 0 && c.downlink < SLOW_DOWNLINK_MBPS);
}