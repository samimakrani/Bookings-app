# My Glasses

Personal Android app for AI glasses that use the AIBuds app. It connects over
Bluetooth, then imports photos and videos over Wi-Fi Direct into the Gallery.

Based on [Better Glasses](https://github.com/jzadl/freemyaibuds) (MIT, see
`LICENSE`). It is separate from the Expo app in the repository root.

Changes from the original:

- Imported files are copied to the phone's Gallery ("My Glasses" album).
- Originals stay on the glasses by default. If deletion is turned on, a file is
  deleted only after its Gallery copy succeeds.
- Incomplete downloads are rejected.

The Wi-Fi import has not been confirmed on physical glasses yet. See
`docs/status.md` and `docs/hardware-test.md`, both from the original project.

Build: `gradle :app:testDebugUnitTest :app:assembleDebug` (needs JDK 17+ and
Android SDK 35).
