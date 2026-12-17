# Click

Click is a companion app for a bracelet that saves meaningful in-person moments. When two people tap bracelets, each of them saves a "click": what the other person chose to share through their active preset (name, interests, bio, photo, socials), plus where and when it happened. Until the hardware exists, people add each other with share links, QR codes and NFC tags.

Live web app: https://click-bracelet.vercel.app

## How the project is laid out

| Path | What it is |
| --- | --- |
| `Frontend.html` | The whole UI: a single-page prototype exported from a design tool. **Edit this**, then regenerate `mobile-app/html.json` (see below). |
| `mobile-app/` | Expo (SDK 58) app. `App.tsx` hosts the page (a WebView on phones, an iframe on web) and handles sign-in, Supabase data, Ask AI and links through a message bridge. |
| `mobile-app/html.json` | `Frontend.html` as one JSON string, generated. Never edit it by hand. |
| `supabase/migrations/` | Database tables, access rules and functions, in the order they were applied. The current `seed_demo_clicks()` is the one in the newest migration that defines it. |
| `supabase/functions/ask-clicks/` | Edge Function behind the Ask tab. Needs the `ANTHROPIC_API_KEY` secret. |

After editing `Frontend.html`, run this from `mobile-app/`:

```sh
node -e "const fs=require('fs'); fs.writeFileSync('html.json', JSON.stringify(fs.readFileSync('../Frontend.html','utf8'))+'\n')"
```

## Docs

- [EXPOINSTRUCTIONS.md](EXPOINSTRUCTIONS.md): run the app on your phone with Expo Go, or in the browser.
- [IOSPLAN.md](IOSPLAN.md): build and install the real iOS app with a free Apple ID.
- [BLUETOOTH.md](BLUETOOTH.md): read a bracelet's ID over Bluetooth, with nRF Connect standing in for the bracelet (needs a native build, not Expo Go).
- [PLAN.md](PLAN.md): product vision, roadmap and the change log of decisions.
- [SHAREPLAN.md](SHAREPLAN.md): share links, QR codes and NFC tags.
- [ASKAIPLAN.md](ASKAIPLAN.md): the Ask AI assistant, its privacy design and costs.
- [ARCHITECTURE.md](ARCHITECTURE.md): options for the long-term architecture, with trade-offs, and where to learn more.

## Quick start

```sh
cd mobile-app
npm install
cp .env.example .env   # fill in the Supabase URL and publishable key
npx expo start         # or: npx expo start --web
```
