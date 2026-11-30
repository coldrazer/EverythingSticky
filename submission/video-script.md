# Everything Sticky — 3-Minute Demo Video Script

**Total: ~2:50 · YouTube, English · screen recordings + short talking-head intro optional**

> Rule of thumb per beat: show the action, show the badge. The route badge (on-device / cloud / queued) is the visual proof of the hybrid thesis — it must be legible on screen at every step.

---

### 0:00–0:20 — Hook
**Visual:** open on the sticky wall (demo board, VPS URL visible in the address bar), camera slowly zooms on the colorful board.
**VO:**
> "You capture things all day — a page of a book, a whiteboard, a thought at 2am. Everything Sticky turns any of it into a sticky note. And here's the twist: it decides whether the AI thinks *on your device* or *in the cloud* — you can see it on every note."

### 0:20–0:40 — Sign-in + demo wall
**Visual:** log out → the login card appears → click **"Explore the demo wall"** → the pre-seeded board fills in.
**VO:**
> "Sign in with Google, email, or jump straight into the demo wall — fully seeded, synced from Firestore."

*(If recording the seeding live, it takes a beat to appear — cut to it already filled.)*

### 0:40–1:15 — The money shot: offline capture
**Visual:** Chrome DevTools → set **Offline**. Type a quote into the capture box → press **Stick it**.
- If on-device Gemini Nano is available: note appears instantly, badge reads **on-device** — VO emphasizes: *"zero network, zero cost, nothing left the device."*
- If offline without a local model: the note shows a **queued** badge —
**VO:**
> "Airplane mode. No signal. The capture is queued *on the device* — Firebase AI Logic runs Gemini Nano locally when it can, and Firestore's persistent cache keeps every write safe."

**Visual:** re-enable network → the queued note processes and flips to its route badge; the toast reads *"Back online — queued notes stuck to the wall."*
**VO:** "The moment I'm back, it sticks."

### 1:15–1:50 — Photo capture: the hybrid split
**Visual:** snap a photo of a physical book page (or use an existing photo via drag-and-drop). Watch the route badge land: **on-device** (multimodal Gemini Nano reads the image locally) or **cloud** for a long dense page.
**VO:**
> "A photo of a book page — the on-device model reads it and keeps the exact quote. Photos with heavy detail hand off to the cloud model. Same app, same SDK, one line of mode selection: `prefer_on_device`."

**Visual (2s):** quick code flash of `getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE })` — one shot, no scrolling.

### 1:50–2:20 — Two platforms, one wall
**Visual:** split screen (or quick switch): the **iOS app** on the left, **web dashboard** on the right, same account. Pin a note on iOS → it pins live on the web. Stick a note on web → it lands on the iOS board.
**VO:**
> "This is why hybrid inference shines across platforms: one Firebase AI Logic SDK, Gemini Nano on Chrome, Apple Foundation Models on iOS, cloud everywhere else — and one Firestore wall under everything, live on both."

### 2:20–2:50 — Close: privacy + architecture
**Visual:** zoom on a note's **on-device** badge; quick cut of the header chip; end card with the repo URL.
**VO:**
> "Sensitive captures stay on the device — processed privately, free, in milliseconds. The cloud only steps in when it adds value. Everything Sticky: capture anything, stick it anywhere, trust where it's computed."

**End card (hold 5s):** `Everything Sticky · #BuildHybridAI · Firebase AI Logic hybrid inference · repo URL · live demo URL (162.35.22.145)`

---

## Shot list / production notes

1. **Record at 1440p+, browser zoomed to 110–125%** — badges and chips must be readable after YouTube compression.
2. **Pre-conditions to verify before recording:**
   - Chrome 139+, `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` enabled
   - `await LanguageModel.availability()` → `available` (pre-download with `LanguageModel.create()` if needed)
   - App Check debug token safelisted; demo user exists; demo wall seeded once (log in once as demo before recording)
3. **The offline beat is scripted, not improvised:** rehearse the DevTools offline toggle so the queued→stuck transition happens in one clean cut.
4. **Route badges are the protagonist:** if a capture routes unexpectedly (e.g. cloud when you expected on-device), that's fine — narrate it as the SDK's intelligence, not a mistake.
5. Keep the whole cut **under 3:00** — judges evaluate only the first 3 minutes.
