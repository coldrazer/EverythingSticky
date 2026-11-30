# Everything Sticky — #BuildHybridAI Submission Description

## Summary

Everything Sticky turns *anything you capture* — a typed thought, a quote, a whole book page, a photo of a sign or whiteboard — into an AI-organized sticky note on a private wall, with a native iOS companion app syncing to the same Firebase project under the same account. Capture is a single action: type, snap, paste, or drag. Firebase AI Logic does the rest, converting raw input into a structured note (`title`, `body`, `category`, `tags`) with structured JSON output — and it decides *where* to think using hybrid inference.

## How we used Firebase AI Logic (hybrid inference)

- **One SDK, two engines.** Every capture is sent with `InferenceMode.PREFER_ON_DEVICE`: the app runs on **Gemini Nano** (Chrome Prompt API) whenever a local model is available, and falls back seamlessly to the **cloud Gemini model** when it isn't. The user never configures anything; the app never breaks when a device lacks the on-device model.
- **On-device first, by design.** The on-device session is warmed on the user's first interaction with a bounded warm-up, so the first capture already routes locally — and a slow local model can never swallow a capture.
- **The route is part of the product.** Every note carries a badge — `on-device` or `cloud` — and the header chip shows the live active route. Privacy isn't a setting buried in a menu; it's visible on every note.
- **Truly offline capture.** Offline with no local model, captures queue on-device (localStorage) and process automatically on reconnect — the wall fills in the moment connectivity returns, with a `queued` badge until then.
- **Structured output, not freeform text.** A `responseSchema` forces the model to return validated JSON (`title`, `body`, `category` from a fixed enum, `tags`), so notes render as product UI, not chat bubbles.
- **Multimodal on-device.** Photo captures (book pages, receipts, whiteboards) are sent as inline image data — supported on-device with JPEG/PNG input via the Chrome multimodal Prompt API.
- **Firebase beyond AI Logic.** **App Check** (debug provider) guards the Gemini API, **Authentication** (Google / email-password / anonymous) gives every user a private wall, and **Firestore** with a persistent local cache syncs each app's wall — the web dashboard and the iOS app use the same six categories and the same note structure (title, body, category, tags, due date, checklist steps) under one Firebase project and one account.

## Features

- Capture anything: typed text, camera photo, pasted or dropped image, ⌘/Ctrl+Enter from anywhere on the page
- AI note-ification with category classification (General / Ideas / Work / Errands / Places & Food / Memories), color-coded per category, shared across both platforms
- Sticky-wall dashboard: pinnable notes, tag filtering, live Firestore sync, offline queue with automatic flush
- Sign in with Google, email, or explore instantly with a one-tap demo wall (pre-seeded board)

## Value proposition

Knowledge capture is either private-but-dumb (the phone's notes app) or smart-but-cloudy (every AI assistant shipping your words to a datacenter). Everything Sticky refuses the trade-off. Hybrid inference means sensitive captures — a photo of someone's business card, a page from an unpublished manuscript — can be processed entirely on the device, at zero cost, in milliseconds, even in airplane mode; the cloud is only invoked when it genuinely adds value. The result is a capture habit people can actually trust and afford to use at volume: anything stuck, everything remembered, nothing leaving the device that doesn't need to.

## Built during the submission period

Everything Sticky is a new project, built entirely within the #BuildHybridAI submission window (Nov 29–30, 2026). The web dashboard (this repository) and the iOS app were developed in parallel against the same Firebase project; the web app runs on Firebase JS SDK v13 with the AI Logic hybrid extension and is deployed live for judging, and the iOS app is distributed to judges through TestFlight.
