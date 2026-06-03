import { DateTime, Interval } from 'luxon';
import type { BookingPolicy } from '../organization/organization.model';

interface AvailabilityRequest {
  timezone: string;
  policy: BookingPolicy;
  windowStart: Date;
  windowEnd: Date;
  durationMinutes: number;
  existingBookings: Array<{ startUtc: Date; endUtc: Date }>;
}

export interface AvailabilitySlot {
  startUtc: Date;
  endUtc: Date;
  localStart: string;
  localEnd: string;
}

function alignToSlot(start: DateTime, workStart: DateTime, intervalMinutes: number): DateTime {
  if (start.toMillis() <= workStart.toMillis()) {
    return workStart;
  }

  const minutesSinceStart = Math.round(start.diff(workStart, 'minutes').minutes);
  const remainder = minutesSinceStart % intervalMinutes;
  if (remainder === 0) {
    return start;
  }

  return start.plus({ minutes: intervalMinutes - remainder });
}

export function computeAvailability(request: AvailabilityRequest): AvailabilitySlot[] {
  const windowStartLocal = DateTime.fromJSDate(request.windowStart, { zone: request.timezone });
  const windowEndLocal = DateTime.fromJSDate(request.windowEnd, { zone: request.timezone });
  const duration = request.durationMinutes;
  const intervalMinutes = request.policy.slotIntervalMinutes;

  if (windowEndLocal.toMillis() <= windowStartLocal.toMillis()) {
    return [];
  }

  const bookingIntervals = request.existingBookings.map((booking) =>
    Interval.fromDateTimes(DateTime.fromJSDate(booking.startUtc, { zone: 'utc' }), DateTime.fromJSDate(booking.endUtc, { zone: 'utc' })),
  );

  const slots: AvailabilitySlot[] = [];
  let cursor = windowStartLocal.startOf('day');

  while (cursor.toMillis() < windowEndLocal.toMillis()) {
    if (request.policy.workingDays.includes(cursor.weekday)) {
      const workStart = parseTimeForDate(cursor, request.policy.workingHours.start, request.timezone);
      const workEnd = parseTimeForDate(cursor, request.policy.workingHours.end, request.timezone);

      const searchStart = DateTime.max(workStart, windowStartLocal);
      const searchEnd = DateTime.min(workEnd, windowEndLocal);

      let candidate = alignToSlot(searchStart, workStart, intervalMinutes);

      while (candidate.plus({ minutes: duration }).toMillis() <= searchEnd.toMillis()) {
        const candidateInterval = Interval.fromDateTimes(candidate.toUTC(), candidate.plus({ minutes: duration }).toUTC());
        const hasConflict = bookingIntervals.some((bookingInterval) => bookingInterval.overlaps(candidateInterval));
        if (!hasConflict) {
          slots.push({
            startUtc: candidate.toUTC().toJSDate(),
            endUtc: candidate.plus({ minutes: duration }).toUTC().toJSDate(),
            localStart: candidate.toISO() ?? candidate.toFormat('yyyy-MM-dd\'T\'HH:mm:ss'),
            localEnd: candidate.plus({ minutes: duration }).toISO() ?? candidate.plus({ minutes: duration }).toFormat('yyyy-MM-dd\'T\'HH:mm:ss'),
          });
        }
        candidate = candidate.plus({ minutes: intervalMinutes });
      }
    }

    cursor = cursor.plus({ days: 1 }).startOf('day');
  }

  return slots;
}

function parseTimeForDate(date: DateTime, time: string, timezone: string): DateTime {
  const [hours, minutes] = time.split(':').map(Number);
  return DateTime.fromObject(
    {
      year: date.year,
      month: date.month,
      day: date.day,
      hour: hours,
      minute: minutes,
    },
    { zone: timezone },
  );
}
