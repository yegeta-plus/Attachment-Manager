export const ET_MONTHS = [
  "Meskerem", "Tikimt", "Hidar", "Tahsas", "Tir", "Yekatit",
  "Megabit", "Miazia", "Ginbot", "Sene", "Hamle", "Nehase", "Pagume",
];

export const ET_MONTHS_SHORT = [
  "Msk", "Tkt", "Hdr", "Tah", "Tir", "Ykt",
  "Mgb", "Maz", "Gnb", "Sne", "Hml", "Nhs", "Pag",
];

function gregToJDN(year: number, month: number, day: number): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) - 32045;
}

function jdnToEthiopian(jdn: number): { year: number; month: number; day: number } {
  const r = (jdn - 1723856) % 1461;
  const n = r % 365 + 365 * Math.floor(r / 1460);
  const year = 4 * Math.floor((jdn - 1723856) / 1461) + Math.floor(r / 365) - Math.floor(r / 1460);
  const month = Math.floor(n / 30) + 1;
  const day = n % 30 + 1;
  return { year, month, day };
}

function jdnToGregorian(jdn: number): { year: number; month: number; day: number } {
  const a = jdn + 32044;
  const b = Math.floor((4 * a + 3) / 146097);
  const c = a - Math.floor((146097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const day = e - Math.floor((153 * m + 2) / 5) + 1;
  const month = m + 3 - 12 * Math.floor(m / 10);
  const year = 100 * b + d - 4800 + Math.floor(m / 10);
  return { year, month, day };
}

function ethiopianToJDN(year: number, month: number, day: number): number {
  return 1723856 + 365 * (year - 1) + Math.floor((year - 1) / 4) + 30 * (month - 1) + day;
}

function parseDate(date: Date | string): { year: number; month: number; day: number } {
  const d = typeof date === "string" ? new Date(date) : date;
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function toEthiopian(date: Date | string): { year: number; month: number; day: number } {
  const { year, month, day } = parseDate(date);
  const jdn = gregToJDN(year, month, day);
  return jdnToEthiopian(jdn);
}

export function fromEthiopian(year: number, month: number, day: number): Date {
  const jdn = ethiopianToJDN(year, month, day);
  const { year: gy, month: gm, day: gd } = jdnToGregorian(jdn);
  return new Date(Date.UTC(gy, gm - 1, gd));
}

export function formatEthiopian(date: Date | string): string {
  const { year, month, day } = toEthiopian(date);
  return `${ET_MONTHS[month - 1]} ${day}, ${year}`;
}

export function formatEthiopianShort(date: Date | string): string {
  const { year, month, day } = toEthiopian(date);
  return `${ET_MONTHS_SHORT[month - 1]} ${day}, ${year}`;
}

export function formatBoth(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const etStr = formatEthiopian(d);
  const gregStr = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return `${etStr} (${gregStr})`;
}

export function etNow(): { year: number; month: number; day: number } {
  return toEthiopian(new Date());
}

export function isEthiopianLeapYear(etYear: number): boolean {
  return etYear % 4 === 3;
}

export function daysInEthiopianMonth(etYear: number, etMonth: number): number {
  if (etMonth === 13) return isEthiopianLeapYear(etYear) ? 6 : 5;
  return 30;
}

export function computeEqubEndDate(startDateISO: string, members: number, interval: string): string {
  const intervalDays =
    interval === "weekly" ? 7 :
    interval === "every_10_days" ? 10 :
    interval === "every_15_days" ? 15 : 30;
  const start = new Date(startDateISO);
  const endMs = start.getTime() + members * intervalDays * 86400000;
  return new Date(endMs).toISOString();
}
