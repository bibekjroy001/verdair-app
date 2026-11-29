interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
}

/** Connection types that count as slow. */
const SLOW_TYPES = ['slow-2g', '2g', '3g'];
const SLOW_DOWNLINK_MBPS = 1.5;

function isNetworkInformation(value: unknown): value is NetworkInformation {
  return typeof value === 'object' && value !== null;
}

/** True on data-saver mode or a slow connection, where downloading generated speech would take longer than the answer is worth. */
export function isSlowConnection(): boolean {
  // Not every browser has `navigator.connection`, so TypeScript does not know it.
  const connection: unknown = Reflect.get(navigator, 'connection');
  if (!isNetworkInformation(connection)) return false;
  const { saveData, effectiveType, downlink } = connection;
  return (
    Boolean(saveData) ||
    SLOW_TYPES.includes(effectiveType ?? '') ||
    (downlink != null && downlink > 0 && downlink < SLOW_DOWNLINK_MBPS)
  );
}
