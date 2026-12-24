type TimeValues = [
  hours: number,
  minutes: number,
  seconds: number,
  milliseconds: number,
];

// parseInt would read "1x" as 1
const DATE_PATTERN = /^\d+-\d{1,2}-\d{1,2}$/;

const TIME_PATTERN =
  /^\s*(\d{1,2})(?::(\d{1,2})(?::(\d{1,2})(?:\.(\d+))?)?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

function toUTCTime(
  year: number,
  month: number,
  day: number,
  timeValues: TimeValues = [0, 0, 0, 0],
): number {
  const date = new Date(0);
  // Date.UTC reads the years 0 to 99 as 1900 to 1999
  date.setUTCFullYear(year, month, day);
  return date.setUTCHours(...timeValues);
}

function isTimeOfDay([hours, minutes, seconds, milliseconds]: TimeValues) {
  if (hours === 24) {
    // The end of the day
    return minutes + seconds + milliseconds === 0;
  }
  return hours < 24 && minutes < 60 && seconds < 60;
}

// Local time, set in one step: a time that does not exist (clocks going forward,
// day skipped by a time zone) moves forward once, like the native Date
function toLocalTime(
  year: number,
  month: number,
  day: number,
  [hours, minutes, seconds, milliseconds]: TimeValues,
): number {
  // 24:00:00 is the next midnight
  const nextDay = Math.floor(hours / 24);
  const date = new Date(
    2000,
    0,
    1,
    hours % 24,
    minutes,
    seconds,
    milliseconds,
  );
  // The Date constructor reads the years 0 to 99 as 1900 to 1999
  return date.setFullYear(year, month, day + nextDay);
}

// Milliseconds ahead of UTC for "Z", "+2", "+02", "+0200" or "+02:00", NaN when
// there is no such offset
function parseOffset(offset: string): number {
  if (offset.toUpperCase() === 'Z') {
    return 0;
  }
  const parts = offset.match(
    /^[+-](\d+?)(?::(\d+)|(\d\d))?$/,
  ) as RegExpMatchArray;
  const hours = Number(parts[1]);
  const minutes = Number(parts[2] || parts[3] || 0);
  if (hours > 23 || minutes > 59) {
    return NaN;
  }
  return (offset[0] === '-' ? -1 : 1) * (hours * 60 + minutes) * 60000;
}

// Parses the other formats with the native Date, without two mistakes of V8
function parseNative(text: string): number {
  // It accepts offsets that do not exist, such as +24:0 or GMT+24:00. An offset
  // comes after a time, and before an optional "(Central European Time)"
  const main = text.split('(')[0].trim();
  const offset = main
    .slice(main.indexOf(':'))
    .match(/^:[^+-]*([+-]\d+(?::\d+)?)$/);
  if (offset && isNaN(parseOffset(offset[1]))) {
    return NaN;
  }

  // It reads the years 0000 to 0099 as 1950 to 2049, or as a day or a month. The
  // calendar repeats every 400 years: read the same date in the years 400 to 499
  if (/^00\d\d[-/]/.test(text)) {
    const date = new Date(text.replace('00', '04'));
    return date.setUTCFullYear(date.getUTCFullYear() - 400);
  }
  return new Date(text).getTime();
}

function formatDate(year: number, month: number, day: number): string {
  const sign = year < 0 ? '-' : '';
  const digits = [
    String(Math.abs(year)).padStart(4, '0'),
    String(month + 1).padStart(2, '0'),
    String(day).padStart(2, '0'),
  ];
  return sign + digits.join('-');
}

/**
 * RnDate - A Date class extension that fixes Android date parsing issues in React Native.
 *
 * This class addresses the date parsing inconsistencies that occur specifically on
 * Android devices in React Native applications. It provides reliable parsing for:
 * - Date-only format: YYYY-MM-DD
 * - DateTime format: YYYY-MM-DD HH:MM:SS
 * - ISO 8601 format: YYYY-MM-DDTHH:MM:SS.sssZ
 *
 * @example
 * ```ts
 * import { RnDate } from 'rn-date';
 *
 * const date = new RnDate('2022-01-01');
 * const dateTime = new RnDate('2022-01-01 17:04:03');
 * const isoDate = new RnDate('2022-01-01T00:00:00.000Z');
 * ```
 *
 * @class RnDate
 * @extends {Date}
 */
export class RnDate extends Date {
  /**
   * Creates a new RnDate instance.
   *
   * @param {string | null | undefined} dateString - The date string to parse. Supports formats:
   *   - YYYY-MM-DD (date only)
   *   - YYYY-MM-DD HH:MM:SS (date and time separated by space, local time
   *     unless it ends with Z or an offset such as +02:00)
   *   - YYYY-MM-DDTHH:MM:SS.sssZ (ISO 8601 format)
   *   - If undefined or null, creates a date with the current date and time
   *     (an empty string gives an Invalid Date)
   * @throws {TypeError} If dateString is not a string, undefined or null
   *
   * @example
   * ```ts
   * new RnDate() // Current date
   * new RnDate('2022-01-01') // Date only
   * new RnDate('2022-01-01 17:04:03') // DateTime with space
   * new RnDate('2022-01-01T00:00:00.000Z') // ISO format
   * ```
   */
  constructor(dateString?: string | null) {
    // Initialize with NaN, will be set below
    super(NaN);

    // Handle undefined and null
    if (dateString === undefined || dateString === null) {
      this.setTime(Date.now());
      return;
    }

    // Validate input type
    if (typeof dateString !== 'string') {
      throw new TypeError(
        `RnDate expects a string argument, received ${typeof dateString}`
      );
    }

    // Handle empty string - should return Invalid Date like native Date
    if (dateString === '') {
      // Leave as NaN (Invalid Date)
      return;
    }

    // Trim whitespace
    const trimmedDate = dateString.trim();

    // Check for ISO format (contains 'T')
    if (trimmedDate.includes('T')) {
      // ISO format - let native Date handle it
      this.setTime(parseNative(trimmedDate));
      return;
    }

    // Check for space-separated datetime format (YYYY-MM-DD HH:MM:SS)
    const spaceIndex = trimmedDate.indexOf(' ');

    if (spaceIndex !== -1) {
      // Split into date and time parts
      const datePart = trimmedDate.substring(0, spaceIndex);
      const timePart = trimmedDate.substring(spaceIndex + 1);

      // Parse date components (YYYY-MM-DD)
      const dateComponents = datePart.split('-');
      if (!DATE_PATTERN.test(datePart)) {
        // Invalid format, fall back to native parsing
        this.setTime(parseNative(trimmedDate));
        return;
      }

      const [yearStr, monthStr, dayStr] = dateComponents;
      const year = parseInt(yearStr, 10);
      const monthValue = parseInt(monthStr, 10); // 1-based month
      const day = parseInt(dayStr, 10);

      // Validate date components (month 1-12, day 1-31)
      if (
        isNaN(year) ||
        isNaN(monthValue) ||
        isNaN(day) ||
        monthValue < 1 ||
        monthValue > 12 ||
        day < 1 ||
        day > 31
      ) {
        // Invalid date, fall back to native parsing
        this.setTime(parseNative(trimmedDate));
        return;
      }

      const month = monthValue - 1; // Convert to 0-based month

      // Parse time components (HH[:MM[:SS[.fff]]]), with an optional UTC offset
      const time = timePart.match(TIME_PATTERN);
      if (!time) {
        // Another time format (e.g. "5:04 PM"), fall back to native parsing
        this.setTime(parseNative(trimmedDate));
        return;
      }
      const [, hours, minutes = '0', seconds = '0', fraction = '', offset] =
        time;
      const timeValues: TimeValues = [
        Number(hours),
        Number(minutes),
        Number(seconds),
        // Pad or truncate milliseconds to 3 digits
        Number(fraction.padEnd(3, '0').substring(0, 3)),
      ];

      // Like the native Date, no 25:00 and no 12:60: leave as Invalid Date
      if (!isTimeOfDay(timeValues)) {
        return;
      }

      if (offset) {
        this.setTime(
          toUTCTime(year, month, day, timeValues) - parseOffset(offset),
        );
        return;
      }

      // Use local time for space-separated datetime (matching native behavior)
      this.setTime(toLocalTime(year, month, day, timeValues));
      return;
    }

    // Check for date-only format (YYYY-MM-DD)
    const dateComponents = trimmedDate.split('-');
    if (DATE_PATTERN.test(trimmedDate)) {
      const [yearStr, monthStr, dayStr] = dateComponents;
      const year = parseInt(yearStr, 10);
      const monthValue = parseInt(monthStr, 10); // 1-based month
      const day = parseInt(dayStr, 10);

      // Validate date components format and values
      // Month should be 1-12, day should be 1-31 (basic validation)
      if (
        !isNaN(year) &&
        !isNaN(monthValue) &&
        !isNaN(day) &&
        yearStr.length === 4 &&
        monthStr.length >= 1 &&
        monthStr.length <= 2 &&
        dayStr.length >= 1 &&
        dayStr.length <= 2 &&
        monthValue >= 1 &&
        monthValue <= 12 &&
        day >= 1 &&
        day <= 31
      ) {
        const month = monthValue - 1; // Convert to 0-based month
        // Use Date.UTC to create UTC timestamp (matching native behavior)
        this.setTime(toUTCTime(year, month, day));
        return;
      }
    }

    // Fallback: try native parsing for any other format
    this.setTime(parseNative(trimmedDate));
  }

  /**
   * Creates a RnDate from a native Date or a timestamp.
   *
   * @param {Date | number} value - The Date or the milliseconds since the Unix epoch
   * @returns {RnDate} A new RnDate for the same instant
   * @throws {TypeError} If value is neither a Date nor a number
   *
   * @example
   * ```ts
   * RnDate.from(new Date());
   * RnDate.from(1641053043000);
   * ```
   */
  static from(value: Date | number): RnDate {
    if (!(value instanceof Date) && typeof value !== 'number') {
      throw new TypeError(
        `RnDate.from expects a Date or a number, received ${typeof value}`,
      );
    }
    const date = new RnDate();
    date.setTime(Number(value));
    return date;
  }

  /**
   * Checks if this RnDate represents a valid date.
   *
   * @returns {boolean} True if the date is valid, false otherwise
   *
   * @example
   * ```ts
   * const validDate = new RnDate('2022-01-01');
   * validDate.isValid(); // true
   *
   * const invalidDate = new RnDate('invalid');
   * invalidDate.isValid(); // false
   * ```
   */
  isValid(): boolean {
    return !isNaN(this.getTime());
  }

  /**
   * Formats the date as a string in the format YYYY-MM-DD (UTC).
   *
   * @returns {string} The formatted date string
   *
   * @example
   * ```ts
   * // In Paris (UTC+1), where it is 16:04:03 in UTC
   * const date = new RnDate('2022-01-01 17:04:03');
   * date.toDateFormat(); // "2022-01-01"
   * ```
   */
  toDateFormat(): string {
    return formatDate(
      this.getUTCFullYear(),
      this.getUTCMonth(),
      this.getUTCDate(),
    );
  }

  /**
   * Formats the date as a string in the format YYYY-MM-DD (local time).
   *
   * @returns {string} The formatted date string
   *
   * @example
   * ```ts
   * // In Paris (UTC+1), where it is still 2021-12-31 in UTC
   * const date = new RnDate('2022-01-01 00:30:00');
   * date.toLocalDateFormat(); // "2022-01-01"
   * date.toDateFormat(); // "2021-12-31"
   * ```
   */
  toLocalDateFormat(): string {
    return formatDate(this.getFullYear(), this.getMonth(), this.getDate());
  }

  /**
   * Formats the date and time as a string in the format YYYY-MM-DD HH:MM:SS (local time).
   *
   * @returns {string} The formatted datetime string
   *
   * @example
   * ```ts
   * const date = new RnDate('2022-01-01 17:04:03');
   * date.toDateTimeFormat(); // "2022-01-01 17:04:03"
   * ```
   */
  toDateTimeFormat(): string {
    const date = this.toLocalDateFormat();
    const hours = String(this.getHours()).padStart(2, '0');
    const minutes = String(this.getMinutes()).padStart(2, '0');
    const seconds = String(this.getSeconds()).padStart(2, '0');
    return `${date} ${hours}:${minutes}:${seconds}`;
  }
}
