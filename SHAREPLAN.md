# Share my Click: plan

Let a user share a link to their account so someone else can add them as a click from another phone.

Phases 1–3 are done, and the web build is hosted on Vercel at https://click-bracelet.vercel.app, so share links are normal `https://` addresses. What's left is universal links, which need the paid Apple account (see [Phase 4](#phase-4-real-https-links)). A click only gets the socials in the sharer's **active preset** (`20261117010000_add_presets.sql`).

---

## How it works

1. You tap **Share my Click** in the app. It shows your link, a QR code and the phone's share sheet (text, AirDrop, etc.).
2. The link carries a **share code** for your account, for example `…/add/k7Qm2xPa9T`. The code isn't your user ID: it's a random code that can't be guessed and that you can reset if a link spreads too far.
3. Another phone opens the link. The app waits until that person signs in and shows a confirm card with your name, photo and interests. It never adds silently, so a stray link can't fill someone's list.
4. They tap **You clicked with <your name>**. Supabase creates a click in their account from your profile and links it to your account. The app then opens their clicks list with your card expanded and scrolled into view, the same as NFC tag links and Ask cards do now.

The same link can be written to a bracelet's NFC tag. Tapping your bracelet would then add you, which is close to the real product without new hardware.

---

## Phase 1: database (Supabase only) — done

Applied to the Supabase project in `supabase/migrations/20261116000000_add_share_links.sql` and `20261116000100_allow_profile_upsert_id.sql`. The app calls these with `supabase.rpc(...)`:

| Function | Returns |
| --- | --- |
| `get_my_share_code()` | Your share code (made on first call, then the same each time) |
| `reset_share_code()` | A new share code; the old one stops working |
| `get_share_preview(code)` | `{ name, photo_url, description, is_self }`, or no rows if the code is unknown |
| `add_click_from_share(code)` | The new (or refreshed) click's ID. Errors with "That share link is no longer valid" or "That is your own share link" |

All four need a signed-in user. Clients can no longer write `profiles.share_code` directly.

- **`profiles.share_code`:** a unique, random 10-character code, created the first time the user shares.
- **`get_share_preview(code)`:** returns only the name, photo and short description, for the confirm card.
- **`add_click_from_share(code)`:** runs inside the database with permission to read the sharer's profile, which their own access rules otherwise hide. It:
  - refuses if the caller is signed out or the code is their own;
  - builds the click's snapshot (name, interests as the description, bio, photo, and the socials and custom links in the active preset) in the database, so nobody can fake what was shared, and never includes the sharer's email;
  - inserts the click into the caller's account with `other_user_id` set to the sharer;
  - is safe to run twice: opening the same link again updates the existing click instead of making a duplicate;
  - returns the click's ID.
- **`reset_share_code()`:** makes a new code, so old links stop working.
- Existing access rules on `clicks` and `profiles` stay as they are. Nothing becomes publicly readable.

## Phase 2: app (`mobile-app/App.tsx`, no new hosting) — done

- `parseLink` reads both `click/<id>` and `add/<code>` links.
- An `add/<code>` link waits for the page and sign-in, looks up who it belongs to, and shows the page's confirm card.
- After adding, the app reloads clicks and opens the new one expanded in the clicks list.
- The page can send the plain message `share-profile` to open the share sheet (`Share.share` on phones, `navigator.share` on web, or copy the link if the browser can't share).

Link formats:

| Where | Link |
| --- | --- |
| Expo Go | `exp://<computer IP or tunnel address>/--/add/<code>` |
| App builds | `clickbracelet://add/<code>` |
| Share link and QR code (phone builds) | `https://click-bracelet.vercel.app/add/<code>` |
| Web | `http://localhost:8081/add/<code>` locally, `https://click-bracelet.vercel.app/add/<code>` hosted |

## Phase 3: page (`Frontend.html`) — done

- **Share my Click** button on the You (settings) screen opens a Share sheet: QR code, the link (selectable), the `clickbracelet://` link for NFC tags, the name of the preset being shared, **Share link**, **Reset link** (asks first) and **Done**.
- The app draws the QR code with `qrcode-generator` (pure JavaScript, works in Expo Go) and hands the page a data URL, since the page can't load scripts from the internet.
- A confirm card with their name, photo or initial and interests, and a **You clicked with <name>** button.
- Page ↔ app messages: `get-share-link`, `reset-share-link`, `share-profile`, and `{ type: 'add-share-answer', add }`. The app fills the page with `shareLink`, `shareQr` and `addPreview`.
- Signing out closes both and clears the link.

## Phase 4: real https links

- **Done:** the web build is deployed on Vercel (project `click-bracelet`, Root Directory `mobile-app`). `mobile-app/vercel.json` runs `npx expo export --platform web` and rewrites every path to the app, so `/auth/callback`, `/add/<code>` and `/click/<id>` load. Pushes to `main` deploy to production. The hosted domain must be in the Supabase redirect URLs (Authentication → URL Configuration).
- **Done:** on iPhone and iPad, the website's "Open in app" bar hands the link to the installed app through `clickbracelet://`.
- **To do, with the paid Apple account:** universal links (iOS) and App Links (Android), so an https link opens the installed app instead of the browser (see IOSPLAN.md, "Later, with the paid account").

---

## Do we need to deploy?

| Goal | Hosting needed? |
| --- | --- |
| Test with you and friends in Expo Go | **No.** Links look like `exp://<your tunnel>/--/add/<code>` and work for anyone with Expo Go while your `--tunnel` server is running. |
| A normal link anyone can open from a text, QR or NFC tag, even without the server running | **Yes:** host the web build. |
| An https link that opens the *installed phone app* instead of the browser | Hosting, plus a real app build (EAS Build and an Apple Developer account, $99/year). Expo Go can't do this. |

**Host: Vercel** (chosen over EAS Hosting, which would also have worked). The web build does everything the phone app does (sign-in, clicks, Ask AI), so someone who opens `https://click-bracelet.vercel.app/add/<code>` in a browser can sign in with Google and add you right there. See [Phase 4](#phase-4-real-https-links) for the setup.

Supabase on its own can't serve the page: Edge Functions on the default domain serve HTML as plain text.

---

## Open decisions

- **One-way or mutual?** The plan adds the sharer to the other person's list only. Mutual (they also show up in the sharer's list) needs a consent step on the sharer's side, so it's left for later.
- **What gets shared (decided):** the sharer's active preset. A click gets the name, interests, bio and photo, plus only the socials and custom links in that preset. A later preset change reaches someone only when they open the link again.
