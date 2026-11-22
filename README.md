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
- The handwriting is read by Claude (an AI model). Without an API key you can still attach the photo and type the details.
- Search saved bills by name, phone or address.

**Money**
- Money in, money out and profit for each month.
- Spending broken down by category.
- **Pending from customers**: what every booking still owes. Advances and later payments are linked to their booking.
- Add income and expenses by hand.

**Settings**: business name, currency, Claude API key, and a backup you can export and restore.

Everything is stored on the phone. Nothing leaves the device except bill photos, which are sent to the Claude API when they are read.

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

1. Create an API key at https://platform.claude.com/settings/keys. Usage is billed to your Anthropic account, roughly a few cents per bill.
2. In the app, open **Settings → Bill reader**, paste the key and tap **Save key**.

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
src/lib/billReader.ts         Claude API call for reading bills
src/lib/store.tsx             Data storage (on-device)
```
