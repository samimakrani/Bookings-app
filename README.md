# Bookings – booking, bills & money manager

A mobile app (Android & iPhone, built with Expo / React Native) for a small business that takes bookings.

## Features

**Calendar (home tab)**
- Month calendar where every day is coloured: **green = available**, **red = booked**, **orange = tentative**.
- Tap any date to see a big **AVAILABLE / BOOKED** banner with the customer, phone, event and amount still due.
- Book a date in one tap. Bookings can cover several days, and the app warns you about double bookings.
- Lists upcoming bookings.

**Bill reader**
- Take a photo of a handwritten bill (or pick one from the gallery).
- The handwriting is read by Claude (an AI model), which fills in the shop name, date, items and total.
- You check and correct the details, then save. The bill is stored with its photo and added to Money as an expense.
- Warns you when the item amounts don't add up to the total.
- Without an API key you can still type bills in by hand.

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
src/app/(tabs)/bills.tsx      Bill list + scan buttons
src/app/(tabs)/money.tsx      Money summary
src/app/(tabs)/settings.tsx   Settings
src/app/booking/[id].tsx      Add / edit booking, record payments
src/app/bill/scan.tsx         Read & review a bill
src/app/bill/[id].tsx         View / edit a saved bill
src/app/transaction/[id].tsx  Add / edit money entry
src/lib/billReader.ts         Claude API call for reading bills
src/lib/store.tsx             Data storage (on-device)
```
