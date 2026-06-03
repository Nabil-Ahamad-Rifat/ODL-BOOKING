import { isValidZone, parseDateTime, toZoneIsoString } from '../../src/shared/utils/time';

describe('time utilities', () => {
  it('validates IANA timezones correctly', () => {
    expect(isValidZone('UTC')).toBe(true);
    expect(isValidZone('America/New_York')).toBe(true);
    expect(isValidZone('Invalid/Zone')).toBe(false);
  });

  it('parses ISO strings in the given timezone', () => {
    const dt = parseDateTime('2026-06-04T10:00:00', 'UTC');
    expect(dt.toISO()).toContain('2026-06-04T10:00:00');
  });

  it('converts UTC dates to zone ISO strings', () => {
    const formatted = toZoneIsoString(new Date('2026-06-04T10:00:00Z'), 'America/New_York');
    expect(formatted).toContain('2026-06-04T06:00:00');
  });
});
