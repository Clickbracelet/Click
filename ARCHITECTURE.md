# Click: Future Architecture Options

Options for growing Click from a prototype into software a company can run for years. Each section lists the choices with their trade-offs and a recommendation. Nothing here is decided yet; record decisions in the change log in [PLAN.md](PLAN.md) (or as ADRs, see [Learning](#learning-software-architecture)).

## Where we are today (December 2026)

- **UI:** `Frontend.html`, a ~690 KB design-tool export, shown in a WebView (phones) or an iframe (web).
- **App shell:** `mobile-app/App.tsx` (Expo SDK 58) bridges the page to sign-in, Supabase, Ask AI and links.
- **Backend:** one Supabase project (Postgres with Row Level Security, Auth, Storage) and one Edge Function, `ask-clicks`.
- **Web hosting:** Vercel project `click-bracelet`; every push to `main` deploys to production.
- **Missing:** automated tests, CI, a staging environment, error monitoring. The iOS bundle ID is under a personal name.

Supabase, Expo and Vercel are all used in production by real companies. The gaps are in structure and process, not in the technology choices.

---

## 1. App and website

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Keep the HTML in a WebView** | No rewrite; edit the design and ship | Doesn't feel native; every native feature (BLE, NFC, camera, push) goes through a fragile bridge; one huge file is hard for a team to share; Apple may reject apps that are "just a website" |
| **B. Rebuild everything in Expo / React Native** ⭐ | One TypeScript codebase for iOS, Android and web; native feel; we already use Expo; easy to hire for | The website is passable, not great: weaker SEO and a heavier first load |
| **C. Expo for the apps + Next.js for the website, in one monorepo** | Best tool for each platform; fast, search-friendly public pages (share cards, marketing, waitlist); logic, types and the Supabase client are shared | Two UI layers to maintain; more setup |
| **D. Separate native apps (Swift, Kotlin) + a web app** | Best performance and BLE control | Three codebases and three skill sets; about 2–3× the engineering cost |

**Recommendation:** B now, moving screen by screen off `Frontend.html` (native-feature screens first). Add C when public web pages start to matter. D only if BLE limits really force it.

## 2. Backend

| Option | Pros | Cons |
| --- | --- | --- |
| **A. Supabase for everything** (RLS, SQL functions, Edge Functions) | Cheap, fast, little to operate; access rules live in the database | Business logic spreads across SQL and Edge Functions; harder to test; tied to Supabase's limits |
| **B. Supabase for data and auth + our own TypeScript API** (e.g. Hono/Fastify on Vercel, Fly or AWS) | Testable business logic in normal code; easier payments, webhooks, admin tools, device APIs; can grow past Supabase | Another service to deploy and monitor; access rules need deliberate design |
| **C. Move fully to AWS or GCP** (managed Postgres, Cognito/Auth0, Lambda) | Maximum control; what large companies expect; compliance tooling | Much more DevOps work; slower to build; too early now |

Supabase runs on plain Postgres, so the data can move later. **Recommendation:** stay on A; move to B once there are payments, bracelet registration or partner integrations.

## 3. Repo and code structure

| Option | Pros | Cons |
| --- | --- | --- |
| **Monorepo** (pnpm workspaces + Turborepo): `apps/mobile`, `apps/web`, `packages/shared`, `packages/ui`, `supabase/`, later `firmware/` ⭐ | One place for changes; shared types; one pull request can change app and API together | Tooling takes some learning |
| **Separate repos per app** | Simple permissions | Shared types drift out of sync; changes need coordination |

Also generate TypeScript types from the database schema (`supabase gen types`), so database and app mismatches are caught before they ship.

## 4. Environments and releases

- **Dev, staging and production**, each with its own Supabase project, Vercel environment and EAS profile. Production data never mixes with test data. *Cost:* about 2× Supabase spend; migrations applied to each environment.
- **CI with GitHub Actions:** type check, lint and test every pull request; apply migrations to staging automatically, then to production after approval; protect `main`. Today a push to `main` goes straight to users, which is the biggest gap.
- **iOS:** EAS Build → TestFlight → App Store. EAS Update for JavaScript-only fixes without a review.
- **Universal links:** serve `apple-app-site-association` from our domain so `/add/<code>` opens the app when installed and the website otherwise.

## 5. Quality and visibility

| Add | Why | Cost |
| --- | --- | --- |
| Tests: Vitest (logic), Playwright or Maestro (whole flows), pgTAP (database rules) | Our security depends on RLS, so test it | Time |
| Sentry (crash and error tracking) | Today we won't know when the app breaks for users | Free tier, then paid |
| Product analytics (e.g. PostHog) | Learn which features people use | Free tier; needs privacy care |
| Feature flags | Gradual rollouts; turn features off without an app release | Low |

## 6. Security and privacy

Click stores **where and when two people met, plus photos and social handles**. That is sensitive personal data.

- Privacy review; GDPR/CCPA readiness: data export, retention limits, account deletion (already built).
- Regular RLS audit (Supabase security advisor).
- Document what the AI receives (start from [ASKAIPLAN.md](ASKAIPLAN.md)); written data agreement with the AI provider.
- No secrets in the repo (already followed).
- Mobile security baseline: OWASP MASVS.
- SOC 2 later, if selling to businesses.

## 7. Business accounts and ownership (do early)

- Move the Apple Developer account, bundle ID, Vercel, Supabase and the domain under one **company-owned** organization with shared admin access. Changing a bundle ID after an App Store release is painful.
- Custom domain instead of `click-bracelet.vercel.app`, so links and universal links survive a host change.

## 8. Bracelet hardware

- Choose the chip first (e.g. Nordic nRF52/nRF54 with BLE + NFC); it sets the firmware language and SDK.
- Version the tap protocol (what the bracelet sends the phone) from day one.
- Over-the-air firmware updates.
- Device registry in the backend: which bracelet belongs to whom; transfer when lost.
- Store taps offline on the device and sync later, so a tap is never lost.

## 9. Languages beyond web frameworks

| Part | Language | Notes |
| --- | --- | --- |
| Bracelet firmware | **C** (Nordic nRF Connect SDK / Zephyr), C++, or **Rust** (Embassy) | C: vendor standard, most support. C++: better structure, avoid exceptions and heap. Rust: memory safety, smaller ecosystem |
| Native app pieces | **Swift**, **Kotlin** | App Clip (tap to open a mini Click without installing), widgets, Live Activities, background BLE/NFC as custom Expo modules, Apple Watch |
| Shared tap protocol (later) | Rust or C | Write once; compile for firmware, iOS, Android and web (WebAssembly). Worth it once taps are cryptographically signed |
| Factory tools, data, ML | **Python** | Flash/test/register bracelets on the line; analytics; recommendations; BLE device simulators |
| Backend at very large scale | Go or Rust | Not needed for a long time; TypeScript + Postgres is enough |

Avoid C++ for the app UI, business logic or backend: slower to build and riskier, with no benefit here.

## Suggested order

1. **Now (cheap, high value):** company-owned accounts and bundle ID, custom domain, staging environment, CI on pull requests, branch protection, Sentry.
2. **Next:** monorepo, generated types, `eas.json`, move screens off `Frontend.html` into Expo; pick the bracelet chip and define the tap protocol.
3. **When the product needs it:** Next.js public site, our own API service, analytics, feature flags, compliance work, native modules and an App Clip.

---

## Learning software architecture

### Books

| Book | What it teaches | Most relevant to |
| --- | --- | --- |
| *Designing Data-Intensive Applications* (Kleppmann; 2nd ed. with Riccomini) | How databases, replication, partitioning, transactions, caching, queues and streams work, and their trade-offs | Backend and data: Postgres, sync, offline taps, scaling |
| *Fundamentals of Software Architecture* (Richards & Ford) | Architecture styles (monolith, layered, microservices, event-driven), how to weigh trade-offs, the architect's role | Choosing the overall shape (sections 1–3) |
| *Software Architecture: The Hard Parts* (Ford, Richards, Sadalage, Dehghani) | Splitting systems apart, data ownership, distributed transactions | When the backend outgrows Supabase |
| *A Philosophy of Software Design* (Ousterhout) | Keeping code simple: deep modules, managing complexity | Day-to-day code structure |
| *System Design Interview*, Vol. 1 & 2 (Alex Xu) | Short worked designs of real systems | Quick intuition for scaling |
| *Accelerate* (Forsgren, Humble, Kim) | Evidence for CI/CD, small releases and team practices | Section 4 |
| *Building Microservices* (Newman) | When (and when not) to split into services | Before adopting option 2B/2C |
| *Making Embedded Systems* (Elecia White) | Firmware architecture, power, debugging hardware | The bracelet |

### Online

- **Martin Fowler's site** (martinfowler.com): architecture patterns, the "monolith first" argument.
- **Thoughtworks Technology Radar**: which technologies to adopt, try or avoid, updated twice a year.
- **The Twelve-Factor App** (12factor.net): rules for deployable, configurable services.
- **AWS Well-Architected Framework**: checklists for reliability, security and cost (useful even off AWS).
- **ByteByteGo** (Alex Xu): visual system design explainers.
- **Company engineering blogs** (Discord, Figma, Stripe, Shopify): how real teams made these choices.
- **OWASP MASVS / ASVS**: mobile and web security standards.
- **Supabase, Expo and Vercel docs**: their architecture and production guides.

### Practice: Architecture Decision Records (ADRs)

For each big choice, write a short file (`docs/adr/0001-use-expo-for-mobile.md`) with the context, the options, the decision and its consequences. This builds the habit real architecture teams use, and it explains to future hires why things are the way they are.
