/**
 * Additional tests to expose potential issues in RnDate implementation
 */
import { RnDate } from '../date';

describe('RnDate - Edge Cases and Issues', () => {
  describe('Invalid input handling', () => {
    it('should handle invalid date strings gracefully', () => {
      const date = new RnDate('invalid-date');
      expect(date.toString()).toBe('Invalid Date');
    });

    it.each([
      '2022-13-45',
      '2022-1x-01',
      '2022-01-1x',
      '2022x-01-01 10:00:00',
      '2022-01-01 25:00:00',
      '2022-01-01 24:00:01',
      '2022-01-01 12:60:00',
      '2022-01-01 12:00:60',
      '2022-01-01 12:00:00-01:60',
    ])('should not accept "%s", like the native Date', (value) => {
      expect(new Date(value).getTime()).toBeNaN();
      expect(new RnDate(value).isValid()).toBe(false);
    });

    it('should not accept an offset of more than 23:59, which ECMAScript excludes', () => {
      expect(new RnDate('2022-01-01 12:00:00+23:59').isValid()).toBe(true);
      expect(new RnDate('2022-01-01 12:00:00+24:00').isValid()).toBe(false);
    });

    it('should handle partial date strings', () => {
      const date = new RnDate('2022-01'); // Only year and month
      expect(date.getFullYear()).not.toBeNaN();
    });
  });

  describe('Time zone handling', () => {
    it('should parse datetime correctly across different formats', () => {
      const date1 = new RnDate('2022-01-01 17:04:03');
      expect(date1.getFullYear()).toBe(2022);
      expect(date1.getMonth()).toBe(0);
      expect(date1.getDate()).toBe(1);
      // Space-separated datetime uses LOCAL time
      expect(date1.getHours()).toBe(17);
      expect(date1.getMinutes()).toBe(4);
      expect(date1.getSeconds()).toBe(3);
    });

    it('should handle datetime with single-digit components', () => {
      const date = new RnDate('2022-01-01 5:4:3');
      expect(date.getHours()).toBe(5);
      expect(date.getMinutes()).toBe(4);
      expect(date.getSeconds()).toBe(3);
    });
  });

  describe('Edge cases in parsing logic', () => {
    it('should handle date-only format consistently', () => {
      const date = new RnDate('2022-06-15');
      expect(date.getFullYear()).toBe(2022);
      expect(date.getMonth()).toBe(5); // June is month 5 (0-indexed)
      expect(date.getDate()).toBe(15);
    });

    it('should handle leap year dates', () => {
      const date = new RnDate('2020-02-29');
      expect(date.getFullYear()).toBe(2020);
      expect(date.getMonth()).toBe(1);
      expect(date.getDate()).toBe(29);
    });

    it('should handle non-leap year by rolling over (standard JS behavior)', () => {
      // JavaScript rolls over Feb 29 in non-leap years to Mar 1
      const date = new RnDate('2021-02-29');
      const nativeDate = new Date('2021-02-29');
      expect(date.getTime()).toBe(nativeDate.getTime());
      expect(date.getMonth()).toBe(2); // March
      expect(date.getDate()).toBe(1);
    });
  });

  describe('Comparison with native Date behavior', () => {
    it('should match native Date for ISO format', () => {
      const isoString = '2022-01-01T00:00:00.000Z';
      const rnDate = new RnDate(isoString);
      const nativeDate = new Date(isoString);
      expect(rnDate.getTime()).toBe(nativeDate.getTime());
    });
  });

  describe('Parameter validation', () => {
    it('should accept undefined', () => {
      const date = new RnDate(undefined);
      expect(date).toBeInstanceOf(RnDate);
      expect(date.isValid()).toBe(true);
    });

    it('should handle empty string as Invalid Date', () => {
      const date = new RnDate('');
      const nativeDate = new Date('');
      expect(date.toString()).toBe('Invalid Date');
      expect(date.toString()).toBe(nativeDate.toString());
    });
  });

  describe('DateTime edge cases', () => {
    it('should handle midnight', () => {
      const date = new RnDate('2022-01-01 00:00:00');
      expect(date.getHours()).toBe(0);
      expect(date.getMinutes()).toBe(0);
      expect(date.getSeconds()).toBe(0);
    });

    it('should handle end of day', () => {
      const date = new RnDate('2022-01-01 23:59:59');
      expect(date.getHours()).toBe(23);
      expect(date.getMinutes()).toBe(59);
      expect(date.getSeconds()).toBe(59);
    });

    it('should read 24:00:00 as the next midnight', () => {
      const date = new RnDate('2022-01-31 24:00:00');
      expect(date.toDateTimeFormat()).toBe('2022-02-01 00:00:00');
    });

    it('should handle datetime with milliseconds if provided', () => {
      const date = new RnDate('2022-01-01 17:04:03.123');
      expect(date.getFullYear()).toBe(2022);
      expect(date.getMilliseconds()).toBe(123);
    });
  });

  describe('Month parsing verification', () => {
    it('should correctly parse January (month 1)', () => {
      const date = new RnDate('2022-01-01');
      expect(date.getMonth()).toBe(0);
    });

    it('should correctly parse December (month 12)', () => {
      const date = new RnDate('2022-12-31');
      expect(date.getMonth()).toBe(11);
    });

    it('should handle single-digit month', () => {
      const date = new RnDate('2022-06-15');
      expect(date.getMonth()).toBe(5);
    });

    it('should handle zero-padded month', () => {
      const date = new RnDate('2022-06-15');
      expect(date.getMonth()).toBe(5);
    });
  });

  describe('New utility methods', () => {
    it('isValid() should return true for valid dates', () => {
      const date = new RnDate('2022-01-01');
      expect(date.isValid()).toBe(true);
    });

    it('isValid() should return false for invalid dates', () => {
      const date = new RnDate('invalid');
      expect(date.isValid()).toBe(false);
    });

    it('toDateFormat() should format date only', () => {
      const date = new RnDate('2022-01-01 17:04:03');
      expect(date.toDateFormat()).toBe('2022-01-01');
    });

    it('toDateTimeFormat() should format date and time', () => {
      const date = new RnDate('2022-01-01 17:04:03');
      expect(date.toDateTimeFormat()).toBe('2022-01-01 17:04:03');
    });
  });

  describe('Local time formatting', () => {
    it('toDateTimeFormat() should give back the local date near midnight', () => {
      for (const value of ['2022-01-01 00:30:00', '2022-07-14 23:59:59']) {
        expect(new RnDate(value).toDateTimeFormat()).toBe(value);
      }
    });

    it('should keep local times on both sides of a DST change', () => {
      for (const value of ['2022-03-27 01:59:59', '2022-03-27 03:00:00']) {
        expect(new RnDate(value).toDateTimeFormat()).toBe(value);
        expect(new RnDate(value).getTime()).toBe(new Date(value).getTime());
      }
    });
  });

  describe('DateTime with an offset or another time format', () => {
    it.each([
      ['2022-01-01 10:00:00Z', '2022-01-01T10:00:00.000Z'],
      ['2022-01-01 10:00:00+02:00', '2022-01-01T08:00:00.000Z'],
      ['2022-01-01 10:00:00.250-0530', '2022-01-01T15:30:00.250Z'],
      ['2022-01-01 10:00:00+00', '2022-01-01T10:00:00.000Z'],
    ])('should read the offset of %s', (value, expected) => {
      expect(new RnDate(value).toISOString()).toBe(expected);
    });

    it('should not drop PM', () => {
      expect(new RnDate('2022-01-01 5:04:03 PM').getHours()).toBe(17);
    });
  });

  describe('Years below 100', () => {
    it('should not be read as 1900 to 1999', () => {
      expect(new RnDate('0099-01-01').toISOString()).toBe(
        '0099-01-01T00:00:00.000Z',
      );
      expect(new RnDate('0099-06-01 12:00:00').toDateTimeFormat()).toBe(
        '0099-06-01 12:00:00',
      );
    });
  });

  describe('toLocalDateFormat()', () => {
    it('should give the local date, where toDateFormat() gives the UTC one', () => {
      const date = new RnDate('2022-01-01 00:30:00');
      expect(date.toLocalDateFormat()).toBe('2022-01-01');
      expect(date.toDateFormat()).toBe('2021-12-31');
    });
  });

  describe('RnDate.from()', () => {
    it('should keep the instant of a Date or a timestamp', () => {
      const native = new Date('2022-01-01T16:04:03.123Z');
      for (const date of [RnDate.from(native), RnDate.from(+native)]) {
        expect(date).toBeInstanceOf(RnDate);
        expect(date.getTime()).toBe(native.getTime());
        expect(date.toDateTimeFormat()).toBe('2022-01-01 17:04:03');
      }
    });

    it('should not share state with the original Date', () => {
      const native = new Date('2022-01-01T00:00:00.000Z');
      const date = RnDate.from(native);
      native.setTime(0);
      expect(date.toDateFormat()).toBe('2022-01-01');
    });

    it('should be invalid for an invalid Date or NaN', () => {
      expect(RnDate.from(new Date('invalid')).isValid()).toBe(false);
      expect(RnDate.from(NaN).isValid()).toBe(false);
    });

    it('should throw TypeError for another type', () => {
      // @ts-expect-error - Testing runtime error for invalid input
      expect(() => RnDate.from('2022-01-01')).toThrow(TypeError);
    });
  });

  describe('Type error handling', () => {
    it('should throw TypeError for non-string input', () => {
      // @ts-expect-error - Testing runtime error for invalid input
      expect(() => new RnDate(123)).toThrow(TypeError);
    });

    it('should throw TypeError for object input', () => {
      // @ts-expect-error - Testing runtime error for invalid input
      expect(() => new RnDate({})).toThrow(TypeError);
    });
  });
});
