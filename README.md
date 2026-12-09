# OdoCheck

A free mobile app (iPhone + Android) that helps used-car buyers detect odometer rollback.
It works with **any OBD-II car** (petrol 2001+, diesel 2004+ in most markets) through an ELM327 adapter over **WiFi** or **Bluetooth LE**.
Languages: English, العربية, اردو (right-to-left layout for Arabic and Urdu).

## How detection works
The dashboard (instrument cluster) is what usually gets rolled back. Other computers in the car keep their own counters.
OdoCheck reads those counters and compares them with the reading the buyer types in.

| Check | Source | Strength |
|---|---|---|
| Engine-computer odometer | Mode 01 PID A6 (mostly 2019+) | Strong: higher than the dashboard means rollback |
| Distance since codes cleared | PID 31 | Strong: it cannot exceed the real total |
| Distance with MIL on | PID 21 | Strong (same logic) |
| Freeze-frame copies | Mode 02 PID 31 / 21 / A6 | Strong |
| Ignition cycles | Mode 09 InfoType 08 / 0B (IUPR) | Indicator: typical range is 8–20 km per trip |
| Engine run time | PID 7F | Indicator: typical average is 20–45 km/h |
| Service records | User input | Strong when a record is higher than the dashboard |
| Age of the car | VIN model year | Weak indicator |
| Physical wear | Guided checklist | Indicator |

The verdict is **High** if any strong check contradicts the dashboard, **Medium** if the indicators add up,
**Low** if the data agrees, and **Not enough data** when the car exposes nothing useful. Every finding is shown with its numbers.
The app only sends read-only OBD requests (Modes 01, 02, 09).

## Build without a Mac
- **iPhone**: Actions → *Build iOS (unsigned IPA)* → install the IPA with Sideloadly.
- **Android**: Actions → *Build Android (APK)* → copy `OdoCheck.apk` to the phone and install it.
- Store release: `npx eas-cli build` with Apple / Google developer accounts.

## Code
```
src/core   ELM327 driver (queue, safety whitelist), ISO-TP, OBD helpers
src/odo    collect.ts (evidence), analyze.ts (scoring), pdf.ts (report)
src/state  WiFi TCP + BLE transports, settings, saved reports
src/i18n   en / ar / ur
src/screens  Home, Connect, Scan, Claim, Report, History, Settings
```
