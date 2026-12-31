// Bikram Sambat (BS) conversion helper for Nepal Rastra Bank (NRB) context

const NEPALI_MONTH_NAMES = [
  "Baisakh",
  "Jestha",
  "Ashadh",
  "Shrawan",
  "Bhadra",
  "Ashwin",
  "Kartik",
  "Mangsir",
  "Poush",
  "Magh",
  "Falgun",
  "Chaitra",
];

/**
 * Converts a Gregorian (AD) YYYY-MM-DD date string into an approximate Bikram Sambat (BS) date representation.
 */
export function adToBs(adDateStr: string): { year: number; month: number; day: number; formatted: string } | null {
  if (!adDateStr) return null;
  const date = new Date(adDateStr);
  if (isNaN(date.getTime())) return null;

  const year = date.getFullYear();
  const month = date.getMonth(); // 0-11
  const day = date.getDate();

  // Nepali New Year (Baisakh 1) typically falls on April 13 or April 14 (day of year ~103-104)
  // Approximate BS year calculation:
  // After mid-April: BS year = AD year + 57
  // Before mid-April: BS year = AD year + 56
  let bsYear = year + 57;
  let bsMonthIndex = 0;
  let bsDay = day;

  // Approximate month mappings based on Gregorian dates
  if (month === 0) { // Jan -> Poush / Magh (Magh starts around Jan 15)
    if (day < 15) {
      bsYear = year + 56;
      bsMonthIndex = 8; // Poush
      bsDay = day + 16;
    } else {
      bsYear = year + 56;
      bsMonthIndex = 9; // Magh
      bsDay = day - 14;
    }
  } else if (month === 1) { // Feb -> Magh / Falgun (Falgun starts around Feb 13)
    bsYear = year + 56;
    if (day < 13) {
      bsMonthIndex = 9; // Magh
      bsDay = day + 17;
    } else {
      bsMonthIndex = 10; // Falgun
      bsDay = day - 12;
    }
  } else if (month === 2) { // Mar -> Falgun / Chaitra (Chaitra starts around Mar 15)
    bsYear = year + 56;
    if (day < 15) {
      bsMonthIndex = 10; // Falgun
      bsDay = day + 16;
    } else {
      bsMonthIndex = 11; // Chaitra
      bsDay = day - 14;
    }
  } else if (month === 3) { // Apr -> Chaitra / Baisakh (Baisakh 1 ~ Apr 14)
    if (day < 14) {
      bsYear = year + 56;
      bsMonthIndex = 11; // Chaitra
      bsDay = day + 17;
    } else {
      bsYear = year + 57;
      bsMonthIndex = 0; // Baisakh
      bsDay = day - 13;
    }
  } else if (month === 4) { // May -> Baisakh / Jestha (~May 15)
    if (day < 15) {
      bsMonthIndex = 0; // Baisakh
      bsDay = day + 17;
    } else {
      bsMonthIndex = 1; // Jestha
      bsDay = day - 14;
    }
  } else if (month === 5) { // Jun -> Jestha / Ashadh (~Jun 15)
    if (day < 15) {
      bsMonthIndex = 1; // Jestha
      bsDay = day + 17;
    } else {
      bsMonthIndex = 2; // Ashadh
      bsDay = day - 14;
    }
  } else if (month === 6) { // Jul -> Ashadh / Shrawan (~Jul 16)
    if (day < 16) {
      bsMonthIndex = 2; // Ashadh
      bsDay = day + 15;
    } else {
      bsMonthIndex = 3; // Shrawan
      bsDay = day - 15;
    }
  } else if (month === 7) { // Aug -> Shrawan / Bhadra (~Aug 17)
    if (day < 17) {
      bsMonthIndex = 3; // Shrawan
      bsDay = day + 15;
    } else {
      bsMonthIndex = 4; // Bhadra
      bsDay = day - 16;
    }
  } else if (month === 8) { // Sep -> Bhadra / Ashwin (~Sep 17)
    if (day < 17) {
      bsMonthIndex = 4; // Bhadra
      bsDay = day + 15;
    } else {
      bsMonthIndex = 5; // Ashwin
      bsDay = day - 16;
    }
  } else if (month === 9) { // Oct -> Ashwin / Kartik (~Oct 17)
    if (day < 17) {
      bsMonthIndex = 5; // Ashwin
      bsDay = day + 14;
    } else {
      bsMonthIndex = 6; // Kartik
      bsDay = day - 16;
    }
  } else if (month === 10) { // Nov -> Kartik / Mangsir (~Nov 16)
    if (day < 16) {
      bsMonthIndex = 6; // Kartik
      bsDay = day + 15;
    } else {
      bsMonthIndex = 7; // Mangsir
      bsDay = day - 15;
    }
  } else if (month === 11) { // Dec -> Mangsir / Poush (~Dec 16)
    if (day < 16) {
      bsMonthIndex = 7; // Mangsir
      bsDay = day + 15;
    } else {
      bsMonthIndex = 8; // Poush
      bsDay = day - 15;
    }
  }

  const monthName = NEPALI_MONTH_NAMES[bsMonthIndex] || "";
  const formatted = `${bsDay} ${monthName} ${bsYear} BS`;

  return {
    year: bsYear,
    month: bsMonthIndex + 1,
    day: bsDay,
    formatted,
  };
}

/**
 * Format AD YYYY-MM-DD string into human friendly format, e.g. "Aug 11, 2026"
 */
export function formatDisplayDate(adDateStr: string): string {
  if (!adDateStr) return "";
  const date = new Date(adDateStr + "T00:00:00");
  if (isNaN(date.getTime())) return adDateStr;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
