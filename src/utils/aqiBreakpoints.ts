
export interface Breakpoint {
  bLo: number;
  bHi: number;
  iLo: number;
  iHi: number;
}

/** CPCB 24-hour Breakpoints for primary criteria pollutants (ug/m3, except CO which is mg/m3) */
export const CPCB_BREAKPOINTS: Record<string, Breakpoint[]> = {
  pm25: [
    { bLo: 0, bHi: 30, iLo: 0, iHi: 50 },
    { bLo: 31, bHi: 60, iLo: 51, iHi: 100 },
    { bLo: 61, bHi: 90, iLo: 101, iHi: 200 },
    { bLo: 91, bHi: 120, iLo: 201, iHi: 300 },
    { bLo: 121, bHi: 250, iLo: 301, iHi: 400 },
    { bLo: 251, bHi: 380, iLo: 401, iHi: 500 },
  ],
  pm10: [
    { bLo: 0, bHi: 50, iLo: 0, iHi: 50 },
    { bLo: 51, bHi: 100, iLo: 51, iHi: 100 },
    { bLo: 101, bHi: 250, iLo: 101, iHi: 200 },
    { bLo: 251, bHi: 350, iLo: 201, iHi: 300 },
    { bLo: 351, bHi: 430, iLo: 301, iHi: 400 },
    { bLo: 431, bHi: 550, iLo: 401, iHi: 500 },
  ],
  no2: [
    { bLo: 0, bHi: 40, iLo: 0, iHi: 50 },
    { bLo: 41, bHi: 80, iLo: 51, iHi: 100 },
    { bLo: 81, bHi: 180, iLo: 101, iHi: 200 },
    { bLo: 181, bHi: 280, iLo: 201, iHi: 300 },
    { bLo: 281, bHi: 400, iLo: 301, iHi: 400 },
    { bLo: 401, bHi: 550, iLo: 401, iHi: 500 },
  ],
  co: [
    { bLo: 0, bHi: 1.0, iLo: 0, iHi: 50 },
    { bLo: 1.1, bHi: 2.0, iLo: 51, iHi: 100 },
    { bLo: 2.1, bHi: 10.0, iLo: 101, iHi: 200 },
    { bLo: 10.1, bHi: 17.0, iLo: 201, iHi: 300 },
    { bLo: 17.1, bHi: 34.0, iLo: 301, iHi: 400 },
    { bLo: 34.1, bHi: 50.0, iLo: 401, iHi: 500 },
  ],
};

// US EPA Breakpoints for PM2.5 (ug/m3)
export const US_EPA_PM25_BREAKPOINTS: Breakpoint[] = [
  { bLo: 0.0, bHi: 12.0, iLo: 0, iHi: 50 },
  { bLo: 12.1, bHi: 35.4, iLo: 51, iHi: 100 },
  { bLo: 35.5, bHi: 55.4, iLo: 101, iHi: 150 },
  { bLo: 55.5, bHi: 150.4, iLo: 151, iHi: 200 },
  { bLo: 150.5, bHi: 250.4, iLo: 201, iHi: 300 },
  { bLo: 250.5, bHi: 500.4, iLo: 301, iHi: 500 },
];
