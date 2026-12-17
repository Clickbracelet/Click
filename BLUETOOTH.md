# Bluetooth bracelet: proof of concept

Click finds a nearby "bracelet" over Bluetooth LE, connects, reads its ID number and shows it on the **You** screen under **Your bracelet → Read bracelet ID**. Until the real bracelet exists, a second iPhone running **nRF Connect for Mobile** stands in for it.

The ID is only displayed for now. It isn't linked to clicks or accounts yet.

---

## What's needed

| | |
| --- | --- |
| **Phone A (Click)** | A **development build** or Release build of Click. **Expo Go can't use Bluetooth**: it doesn't include the native Bluetooth module, so the button shows "Bluetooth needs the Click development build". The website can't either. |
| **Phone B (the "bracelet")** | nRF Connect for Mobile (free, App Store), kept **open in the foreground**. |
| Both | Real iPhones. The iOS Simulator has no Bluetooth. |

---

## The Bluetooth contract

Click looks for this service. Anything that serves it works as a bracelet: nRF Connect today, the real hardware later. The UUIDs are defined in `mobile-app/src/bracelet.ts`.

| Item | Value |
| --- | --- |
| Service UUID | `C11C0001-6B1A-4D2B-9C3E-0A1B2C3D4E5F` |
| ID characteristic UUID | `C11C0002-6B1A-4D2B-9C3E-0A1B2C3D4E5F`, property **Read** |
| Value | The ID as UTF-8 text, for example `12345` |
| Advertised name | `Click Bracelet` (case and spaces don't matter). Needed only if the service UUID isn't in the advertisement |

### Why it works this way (iOS limits)
- An iPhone advertising as a peripheral can only include a **name and service UUIDs**, with no manufacturer or service data. So the ID can't be broadcast. Click **connects and reads** the characteristic instead.
- iPhones use random Bluetooth addresses that change, so Click never finds the bracelet by address. It takes the first device that **advertises the service UUID** or, failing that, **advertises the name `Click Bracelet`**. Some stand-ins (LightBlue virtual devices) host the service but don't put its UUID in the advertisement, which is why the name also counts. Either way, Click then reads the ID characteristic, so a device that only has the right name fails with a clear message.
- When nRF Connect goes to the background, iOS stops advertising the name and hides the service UUID, so Click can't find it. Keep nRF Connect open with the screen on.

---

## 1. Set up phone B (nRF Connect)

In nRF Connect, open the **Advertiser** / peripheral section:
1. **GATT server:** add a service with UUID `C11C0001-6B1A-4D2B-9C3E-0A1B2C3D4E5F`. Inside it, add a characteristic with UUID `C11C0002-6B1A-4D2B-9C3E-0A1B2C3D4E5F`, the **Read** property, and the value set as **UTF-8 text** to the ID, for example `12345`.
2. **Advertising packet:** create one with the local name `Click Bracelet` and the service UUID `C11C0001-…`.
3. Turn advertising **on**, and leave the app open.

Menu names vary between nRF Connect versions. If your version can't host a readable characteristic (some iOS versions only advertise), use **LightBlue** (free, App Store) instead. Create a **virtual device**, then give it the service and characteristic above with the same UTF-8 value. Nothing changes on the Click side.

**Check it before using Click:** on another phone, scan with nRF Connect. "Click Bracelet" should appear, and after connecting, reading the `C11C0002-…` characteristic should show `12345`.

---

## 2. Build Click for phone A

Bluetooth needs a native build. Follow [IOSPLAN.md](IOSPLAN.md) Parts 1 and 2 to set up the Mac and signing. A free Apple ID is enough. In `mobile-app/`:

```sh
npm install
npx expo prebuild --platform ios --clean   # after any change to app.json or native packages
# then set the signing team again (IOSPLAN.md 2.2)
npx expo run:ios --device                  # development build: loads code from your Mac
```

After the first install, start later sessions with `npx expo start --dev-client` and open Click on the phone. For a demo that runs without the Mac, build Release instead: `npx expo run:ios --device --configuration Release`.

---

## 3. Read the ID

1. On phone B, keep nRF Connect advertising in the foreground.
2. On phone A, open Click → **You** → **Your bracelet** → **Read bracelet ID**.
3. The first time, iOS asks to allow Bluetooth: tap **Allow**.
4. The row shows "Searching for your bracelet…", then **Bracelet ID: 12345**.

Change the value in nRF Connect and tap again to read the new one.

---

## Troubleshooting

| Message or problem | Fix |
| --- | --- |
| "Bluetooth needs the Click development build" | You're in Expo Go. Build and run the development build (step 2). |
| "Bluetooth bracelets work in the Click phone app" | You're on the website. Use the phone app. |
| "Turn on Bluetooth" | Turn on Bluetooth in Control Center or Settings on phone A. |
| "Allow Bluetooth for Click in Settings" | Settings → Click → turn on Bluetooth. |
| "No bracelet found nearby" (after about 15 s) | The stand-in isn't advertising, is in the background, or advertises neither the service UUID nor the name `Click Bracelet`. In a scanner, check its advertisement shows one of them. LightBlue leaves the service UUID out, so give its virtual device the name `Click Bracelet`. |
| "Found …, but it doesn't have the bracelet's ID characteristic" | A device with the bracelet's name was found, but its service or characteristic UUID doesn't match. Fix the UUIDs on phone B. |
| "The bracelet didn't send an ID" | The characteristic has no value. Set a UTF-8 value in nRF Connect. |
| An old ID still shows after changing it | iOS caches the services it found. Turn Bluetooth off and on on phone A, then try again. |
| Connection times out | Move the phones closer, and stop advertising and start it again on phone B. |

## How it's built

- `mobile-app/src/bracelet.ts`: `readBraceletId()` waits for Bluetooth to be on, scans for a device advertising the service UUID or the name `Click Bracelet`, connects, reads the characteristic and disconnects. It uses `react-native-ble-plx`.
- `mobile-app/src/bracelet.web.ts`: the website's version, which only explains that the phone app is needed.
- `App.tsx`: handles the page's `read-bracelet` message and sets `bleStatus` (`scanning`, `found` or `error`) and `bleId` in the page.
- `Frontend.html`: the **Read bracelet ID** row in Your bracelet.
- `app.json`: the `react-native-ble-plx` plugin adds the iOS Bluetooth permission text and the Android permissions.
