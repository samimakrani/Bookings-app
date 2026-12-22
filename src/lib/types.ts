export type BookingStatus = 'confirmed' | 'tentative';

export type Booking = {
  id: string;
  /** First day, YYYY-MM-DD */
  date: string;
  /** Last day (inclusive), YYYY-MM-DD. Same as `date` for a one-day booking. */
  endDate: string;
  customerName: string;
  phone: string;
  address: string;
  /** Optional note on the function, e.g. Wedding, Reception */
  event: string;
  status: BookingStatus;
  /** Agreed total price */
  totalAmount: number;
  notes: string;
  /** Cloud storage path of the handwritten booking bill photo */
  billPath?: string;
  createdAt: string;
};

export type TxType = 'income' | 'expense';

export type Transaction = {
  id: string;
  type: TxType;
  amount: number;
  category: string;
  /** YYYY-MM-DD */
  date: string;
  note: string;
  /** Payment received against a booking */
  bookingId?: string;
};

export type Settings = {
  businessName: string;
  currency: string;
  /** Light, dark, or follow the phone */
  theme?: 'auto' | 'light' | 'dark';
};

export type AppData = {
  bookings: Booking[];
  transactions: Transaction[];
  settings: Settings;
};

export const INCOME_CATEGORIES = ['Advance', 'Booking payment', 'Other income'];
export const EXPENSE_CATEGORIES = [
  'Catering',
  'Decoration',
  'Tent & furniture',
  'Lighting & sound',
  'Staff wages',
  'Electricity & generator',
  'Cleaning',
  'Rent',
  'Maintenance',
  'Other',
];
