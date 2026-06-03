import { computeAvailability } from '../../src/modules/availability/availability.engine';

describe('computeAvailability', () => {
  const bookingPolicy = {
    workingHours: { start: '09:00', end: '17:00' },
    workingDays: [1, 2, 3, 4, 5],
    slotIntervalMinutes: 30,
    minBookingMinutes: 15,
    maxBookingMinutes: 240,
    maxAdvanceDays: 30,
  };

  it('returns available slots inside a working window and excludes conflicts', () => {
    const slots = computeAvailability({
      timezone: 'UTC',
      policy: bookingPolicy,
      windowStart: new Date('2026-06-04T08:00:00Z'),
      windowEnd: new Date('2026-06-04T12:00:00Z'),
      durationMinutes: 30,
      existingBookings: [
        {
          startUtc: new Date('2026-06-04T10:00:00Z'),
          endUtc: new Date('2026-06-04T11:00:00Z'),
        },
      ],
    });

    expect(slots).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          localStart: '2026-06-04T09:00:00.000Z',
          localEnd: '2026-06-04T09:30:00.000Z',
        }),
        expect.objectContaining({
          localStart: '2026-06-04T09:30:00.000Z',
          localEnd: '2026-06-04T10:00:00.000Z',
        }),
      ]),
    );

    expect(slots.some((slot) => slot.localStart === '2026-06-04T10:00:00.000Z')).toBe(false);
  });
});
