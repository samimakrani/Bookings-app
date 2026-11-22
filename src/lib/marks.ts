import { DayMark } from '@/components/MonthCalendar';

import { addDays } from './date';
import { Booking } from './types';

/** Colour for every day covered by a booking. Confirmed wins over tentative. */
export function bookingMarks(bookings: Booking[], ignoreId?: string) {
  const marks: Record<string, DayMark> = {};
  const labels: Record<string, string> = {};
  for (const b of bookings) {
    if (b.id === ignoreId) continue;
    let k = b.date;
    for (let i = 0; i < 366 && k <= b.endDate; i++, k = addDays(k, 1)) {
      if (marks[k] !== 'booked') marks[k] = b.status === 'confirmed' ? 'booked' : 'tentative';
      labels[k] = labels[k] ? '+2' : b.customerName.split(' ')[0];
    }
  }
  return { marks, labels };
}
