export type BookingStatus = 'confirmed' | 'tentative';

export type Booking = {
  id: string;
  /** First day, YYYY-MM-DD */
  date: string;
  /** Last day (inclusive), YYYY-MM-DD. Same as `date` for a one-day booking. */
  endDate: string;
  customerName: string;
  phone: string;
  event: string;
  status: BookingStatus;
  /** Agreed total price */
  totalAmount: number;
  notes: string;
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
  /** Expense created from a scanned bill */
  billId?: string;
};

export type BillItem = { description: string; quantity: number | null; amount: number | null };

export type Bill = {
  id: string;
  imageUri: string;
  vendor: string;
  billNumber: string;
  /** YYYY-MM-DD */
  date: string;
  items: BillItem[];
  total: number;
  notes: string;
  createdAt: string;
};

export type Settings = {
  businessName: string;
  currency: string;
};

export type AppData = {
  bookings: Booking[];
  transactions: Transaction[];
  bills: Bill[];
  settings: Settings;
};

export const INCOME_CATEGORIES = ['Booking payment', 'Other income'];
export const EXPENSE_CATEGORIES = [
  'Supplies',
  'Food & catering',
  'Decoration',
  'Electricity',
  'Staff wages',
  'Rent',
  'Maintenance',
  'Transport',
  'Other',
];
