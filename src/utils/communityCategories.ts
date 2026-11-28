export const REPORT_CATEGORIES = [
  { id: 'waste_burning', label: 'Burning waste', description: 'Leaves, plastic, garbage' },
  { id: 'diesel_genset', label: 'Diesel generator', description: 'Heavy exhaust fumes' },
  { id: 'construction_dust', label: 'Construction dust', description: 'Uncovered building sites' },
  { id: 'vehicular_idling', label: 'Idling vehicles', description: 'Buses or trucks left running' },
  { id: 'industrial_smoke', label: 'Factory smoke', description: 'Dark or chemical plume' },
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number]['id'];

export const isReportCategory = (v: unknown): v is ReportCategory => REPORT_CATEGORIES.some((c) => c.id === v);

export const categoryLabel = (id: string) => REPORT_CATEGORIES.find((c) => c.id === id)?.label ?? 'Smoke report';