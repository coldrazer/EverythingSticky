# Everything Sticky — 3-Minute Demo Video Script (final, Nov 29)

**Total: ~2:55 · YouTube, English, public · screen recordings of the live web app + the iOS app**

**Live app:** https://162.35.22.145.sslip.io · **Highlight page:** https://3.145.167.182.sslip.io/everything-sticky/ · **Repo:** https://github.com/coldrazer/EverythingSticky

> Rule of thumb per beat: show the action, show the badge. The route badge (on-device / cloud / queued) is the visual proof of the hybrid thesis — it must be legible on screen at every step.

---

### 0:00–0:18 — Hook
**Visual:** open on the sticky wall at the HTTPS address (address bar visible), slow zoom across the colorful board of 12 notes.
**VO:**
> "You capture things all day — a page of a book, a whiteboard, a thought at 2am. Everything Sticky turns any of it into a sticky note. And here's the twist: it decides whether the AI thinks *on your device* or *in the cloud* — and you can see that decision on every note."

### 0:18–0:35 — Sign-in + demo wall
**Visual:** login card → click **"Explore the demo wall"** → the seeded board fills in from Firestore.
**VO:**
> "Sign in with Google or email — or jump straight into the demo wall. Fully seeded, synced live from Firestore, no setup."

### 0:35–1:10 — The money shot: offline capture
**Visual:** Chrome DevTools → toggle **Offline**. Type a quote into the capture box → **Stick it**.
- If Gemini Nano is available locally: the note appears instantly with an **on-device** badge.
- If not: the note lands with a **queued** badge.
**VO:**
> "Airplane mode. No signal at all. Firebase AI Logic runs Gemini Nano right here on the device when it can — zero network, zero cost, nothing leaves the machine. And when there is no local model, the capture queues safely on the device instead of failing."

**Visual:** toggle network back on → the queued note processes, its badge flips, toast reads *"Back online — queued notes stuck to the wall."*
**VO:** "The moment I'm back, it sticks."

### 1:10–1:40 — Photo capture: the hybrid split
**Visual:** drag a photo of a book page onto the wall (or use the photo capture). Watch the badge land: **on-device** for the local multimodal read, or **cloud** for a long, dense page.
**VO:**
> "A photo of a book page. The on-device model reads it and keeps the quote word for word. A heavier page hands off to the cloud model. Same app, same SDK, one mode flag: prefer on-device."

**Visual (2s):** code flash — `getGenerativeModel(ai, { mode: InferenceMode.PREFER_ON_DEVICE })`. One shot, no scrolling.

### 1:40–2:05 — More than a note: due dates + checklists
**Visual:** capture exactly: *"Tomorrow morning buy oat milk, eggs and sourdough, then call the dentist."* The note appears titled **Morning Grocery and Dentist Run**, with a due chip (tomorrow 9:00 AM) and four checklist steps. Tick one checkbox — it stays ticked after a page reload.
**VO:**
> "The AI doesn't just summarize — it structures. That capture came back with a due date and a checklist, and the checklist state syncs like everything else. Due notes can fire a reminder and export straight to your calendar."

### 2:05–2:35 — The iOS app
**Visual:** cut to the iPhone: the **Everything is Sticky!** dashboard — Live Synced badge on screen — Snap a photo of something on the desk; Vision OCR extracts the text and the note sticks, color-filed. Quick scroll of the board (7 stickies), then open Settings and show **Sync Status: Live Synced**.
**VO:**
> "The same idea, native on iOS. Snap a photo and on-device OCR plus Apple Intelligence organize it into the same six color categories. It syncs to the same Firebase project, under the same account — and the iOS app is on TestFlight for the judging period."

*(Production truth note: web and iOS keep their notes in sibling collections under the same project and account; do not stage a shot claiming a note sticks on one platform and appears on the other — it won't, and the video must only show what the apps really do.)*

### 2:35–2:55 — Close: privacy + architecture
**Visual:** zoom on an **on-device** badge; quick shot of the highlight page; end card (hold the last 5s).
**VO:**
> "Sensitive captures stay on the device — processed privately, free, in milliseconds. The cloud only steps in when it adds value. Everything Sticky: capture anything, stick it anywhere, and trust where it's computed."

**End card:** `Everything Sticky · #BuildHybridAI · Firebase AI Logic hybrid inference` + `https://162.35.22.145.sslip.io` + `github.com/coldrazer/EverythingSticky`

---

## Shot list / production notes

1. **Record at 1440p or higher, browser zoom 110–125%** — badges and chips must survive YouTube compression.
2. **Verify before recording:**
   - Chrome 139+, `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` enabled; check `await LanguageModel.availability()` returns `available` (warm the model with `LanguageModel.create()` first if needed).
   - Open the live site once and sign in as the demo user so the wall of 12 is loaded; empty the trash panel so no test notes linger.
   - iPhone: open the app once so it shows **Live Synced** with 7 stickies before you record the iOS beat.
   - Rehearse the DevTools offline toggle so the queued → stuck transition is one clean cut.
3. **If a capture routes unexpectedly** (cloud when you expected on-device), narrate it as the SDK choosing — that is the thesis working, not a mistake.
4. **Keep the final cut under 3:00.** Judges evaluate only the first 3 minutes.
5. Upload to YouTube as **public**, English title and description; paste the video URL into the Devpost form along with the HTTPS live app URL.
