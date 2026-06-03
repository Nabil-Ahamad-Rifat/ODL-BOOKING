import { DateTime } from 'luxon';

export function isValidZone(zone: string): boolean {
  return DateTime.now().setZone(zone).isValid;
}

export function parseDateTime(value: string, timezone: string): DateTime {
  const dateTime = DateTime.fromISO(value, { zone: timezone });
  if (!dateTime.isValid) {
    throw new Error(`Invalid date-time value: ${value}`);
  }
  return dateTime;
}

export function toUtcDate(value: string, timezone: string): Date {
  return parseDateTime(value, timezone).toUTC().toJSDate();
}

export function toUtcDateTime(date: Date): DateTime {
  return DateTime.fromJSDate(date, { zone: 'utc' });
}

export function toZoneIsoString(date: Date, timezone: string): string {
  return DateTime.fromJSDate(date, { zone: 'utc' }).setZone(timezone).toISO() ?? '';
}

export function differenceInMinutes(start: Date, end: Date): number {
  return Math.round((end.getTime() - start.getTime()) / 60000);
}

export function isOverlapping(
  startA: Date,
  endA: Date,
  startB: Date,
  endB: Date,
): boolean {
  return startA < endB && startB < endA;
}
