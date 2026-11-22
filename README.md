# Bookings – wedding booking, bills & money manager

A mobile app (Android & iPhone, built with Expo / React Native) for a wedding / event booking business.

## Features

**Calendar (home tab)**
- Month calendar where every day is coloured: **green = available**, **red = booked**, **orange = tentative**.
- Tap any date to see a big **AVAILABLE / BOOKED** banner with the customer, phone, event and amount still due.
- Book a date in one tap. Bookings can cover several days, and the app warns you about double bookings.
- Lists upcoming bookings.

**Bill reader (handwritten booking bills)**
- Take a photo of the customer's handwritten booking bill (or pick it from the gallery).
- The app reads **customer name, address, phone, bill amount, advance and remaining payment** and fills in a new booking.
- Pick the booking date on the calendar (filled in automatically if a date is written on the bill), check, and save.
- The bill photo stays attached to the booking. The advance is recorded in Money and the remaining amount shows as pending.
- Warns you if advance + remaining doesn't match the bill amount.
- The handwriting is read by an AI model: **Google Gemini** (free key) or **Claude** (paid key). Without a key you can still attach the photo and type the details.
- Search saved bills by name, phone or address.

**Money**
- Money in, money out and profit for each month.
- Spending broken down by category.
- **Pending from customers**: what every booking still owes. Advances and later payments are linked to their booking.
- Add income and expenses by hand.

**Settings**: business name, currency, Claude API key, and a backup you can export and restore.

**Login & cloud backup**
- Sign in with email and password. Bookings, payments and bill photos are saved to your own Supabase cloud project.
- Delete the app or change phones, then sign in again and everything comes back.
- Several phones can use the same login and see the same bookings.
- Works without internet: changes are saved on the phone, shown as "waiting" in the header, and upload automatically when you're back online.
- Each login can only see its own data (enforced by the database, not just the app).

## One-time cloud setup (about 10 minutes, free)

1. Go to https://supabase.com, sign up, and click **New project**. Pick a region near you (e.g. Mumbai) and save the database password somewhere safe.
2. When the project is ready, open **SQL Editor → New query**, paste everything from [`supabase/setup.sql`](supabase/setup.sql) and click **Run**. You should see "Success".
3. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key.
4. In this folder, copy `.env.example` to `.env` and paste those two values in.
5. Optional, but simpler: **Authentication → Sign In / Providers → Email** → turn off **Confirm email**, so new accounts can sign in straight away without clicking an email link.

The free plan includes 500 MB of database and 1 GB of file storage (thousands of bill photos). Note: free projects are **paused after 7 days with no use at all**. Your data is kept, and you resume the project from the Supabase dashboard with one click. If you use the app every week, this never happens.

## Run it on your phone

1. Install **Node.js 20+** on your computer.
2. Install **Expo Go** on your phone (Play Store / App Store).
3. In this folder run:
   ```bash
   npm install
   npx expo start
   ```
4. Scan the QR code with Expo Go (Android) or the Camera app (iPhone).

## Turn on the bill reader

**Free option – Gemini**
1. Go to https://aistudio.google.com/apikey, sign in with a Google account and click **Create API key**. The key starts with `AIza`.
2. In the app, open **Settings → Bill reader**, paste the key and tap **Save key**.

The free tier has daily limits, which are plenty for a few bills a day. If you hit the limit, the app says so and you can type that bill in yourself. On the free tier Google may use what you send (bill photos with customer names, phones and addresses) to improve its products. Turning on billing in AI Studio stops that.

**Paid option – Claude**: create a key at https://platform.claude.com/settings/keys (starts with `sk-ant-`), roughly a few cents per bill. Paste it in the same place.

The app recognises which kind of key you pasted. The key stays on that phone only, so add it again on each new phone.

## Build an installable app (APK / App Store)

```bash
npx eas-cli@latest build --platform android   # or ios
```
See https://docs.expo.dev/build/setup/.

## Project layout

```
src/app/(tabs)/index.tsx      Calendar
src/app/(tabs)/bills.tsx      Scan a bill + saved bills
src/app/(tabs)/money.tsx      Money summary
src/app/(tabs)/settings.tsx   Settings
src/app/booking/[id].tsx      Add / edit booking, scan bill, record payments
src/app/transaction/[id].tsx  Add / edit money entry
src/lib/billReader.ts         Bill reading (picks Gemini or Claude from the key)
src/lib/geminiReader.ts       Gemini API call
src/lib/store.tsx             Data on the phone + sync queue
src/lib/sync.ts               Upload/download to Supabase
src/lib/auth.tsx              Login
supabase/setup.sql            Database tables, photo storage and security rules
```
