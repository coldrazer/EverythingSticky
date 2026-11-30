import * as FirebaseAI from 'firebase/ai';
import { app } from './firebase.js';

const { getAI, getGenerativeModel, AgentPlatformBackend, InferenceMode } = FirebaseAI;

/** Race a promise against a deadline so a capture can never hang silently. */
export function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(label || `Timed out after ${Math.round(ms / 1000)}s`)), ms)
    )
  ]);
}

// Shared schema with the iOS app — keep both sides identical.
const CATEGORIES = ['General', 'Ideas', 'Work', 'Errands', 'Places & Food', 'Memories'];
const CATEGORY_COLORS = {
  General: 'banana',
  Ideas: 'coral',
  Work: 'sky',
  Errands: 'mint',
  'Places & Food': 'peach',
  Memories: 'lilac'
};

const SYSTEM_INSTRUCTION = `You condense whatever a person captures — a typed thought, a quote, a page of a book, a photo — into a single sticky note for their wall.
Respond ONLY with JSON matching: {"title": string, "body": string, "category": string, "tags": string[], "due": string, "steps": string[]}.
Rules:
- title: at most 6 words, vivid, no surrounding quotes.
- body: the essence in at most 45 words. For quotes and book pages, keep the exact quoted words first, then add a one-line note on why it matters.
- category: the ONE best fit from exactly these options: General, Ideas, Work, Errands, "Places & Food", Memories.
- tags: 2-3 lowercase single words for topic, mood or type (e.g. "book", "idea", "todo", "recipe", "screenshot", "quote").
- due: if the capture names a deadline or a day or time to do it (including relative words like "tomorrow" or "Friday" — the prompt tells you today's date), return it as an ISO 8601 string like "2026-12-05" or "2026-12-05T15:00". Otherwise return "".
- steps: if the capture is a list, a shopping run, or a task with distinct parts, break it into at most 6 short checklist steps in order. Otherwise return [].`;

const stickySchema = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    body: { type: 'STRING' },
    category: { type: 'STRING', enum: CATEGORIES },
    tags: { type: 'ARRAY', items: { type: 'STRING' } },
    due: { type: 'STRING' },
    steps: { type: 'ARRAY', items: { type: 'STRING' } }
  },
  required: ['title', 'body', 'category', 'tags', 'due', 'steps'],
  propertyOrdering: ['title', 'body', 'category', 'tags', 'due', 'steps']
};

/** Hybrid inference state, filled once the user interacts. */
export const hybrid = { deviceReady: false, deviceError: null };

let _prepPromise = null;

/**
 * Must be called on/after a user interaction (Chrome requirement).
 * Warms the on-device model session so the first capture routes on-device
 * when possible. Single-flight: concurrent and repeat calls share one
 * attempt, and callers should race it against a timeout — warming must
 * never block a capture (a first-run model download can take minutes).
 */
export function prepareDeviceModel() {
  if (_prepPromise) return _prepPromise;
  _prepPromise = (async () => {
    try {
      // initializeDeviceModel is a method on the GenerativeModel instance
      // in this SDK — there is no top-level export of that name.
      await model().initializeDeviceModel();
    } catch (e) {
      hybrid.deviceError = e?.message || String(e);
    }
    hybrid.deviceReady = (await deviceStatus()) === 'available';
    return hybrid;
  })();
  return _prepPromise;
}

/** Chrome Prompt API availability: 'available' | 'downloadable' | 'downloading' | 'unavailable'. */
export async function deviceStatus() {
  try {
    if (globalThis.LanguageModel?.availability) {
      return await globalThis.LanguageModel.availability();
    }
  } catch {
    /* older Chrome / other browsers */
  }
  return 'unavailable';
}

/** The same schema in plain JSON Schema form, for Chrome's responseConstraint. */
const stickyJsonSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    body: { type: 'string' },
    category: { type: 'string', enum: CATEGORIES },
    tags: { type: 'array', items: { type: 'string' } },
    due: { type: 'string' },
    steps: { type: 'array', items: { type: 'string' } }
  },
  required: ['title', 'body', 'category', 'tags', 'due', 'steps']
};

let _model;
function model() {
  if (!_model) {
    // Agent Platform backend (formerly Vertex AI): bills the project's
    // Google Cloud billing account pay as you go, unlike the Gemini
    // Developer API backend, which needs AI Studio prepayment credits.
    const ai = getAI(app, { backend: new AgentPlatformBackend() });
    // Hybrid mode: the SDK IGNORES systemInstruction / generationConfig set
    // at the top level when `mode` is present (it warns and drops them).
    // Cloud config must live in inCloudParams, on-device config in
    // onDeviceParams — otherwise every request goes out with no system
    // instruction and no JSON schema, and replies come back as prose.
    _model = getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      inCloudParams: {
        // matches the SDK's DEFAULT_HYBRID_IN_CLOUD_MODEL
        model: 'gemini-3.5-flash-lite',
        systemInstruction: SYSTEM_INSTRUCTION,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: stickySchema
        }
      },
      onDeviceParams: {
        createOptions: {
          initialPrompts: [{ role: 'system', content: SYSTEM_INSTRUCTION }]
        },
        promptOptions: { responseConstraint: stickyJsonSchema }
      }
    });
  }
  return _model;
}

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function sanitize(parsed) {
  const tags = (Array.isArray(parsed?.tags) ? parsed.tags : [])
    .map((t) => String(t).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24))
    .filter(Boolean)
    .slice(0, 3);
  const title = String(parsed?.title || 'Untitled').slice(0, 80);
  const category = CATEGORIES.includes(parsed?.category) ? parsed.category : 'General';
  // due: keep only values that parse as a real date; store as ISO.
  let due = null;
  if (parsed?.due && !Number.isNaN(Date.parse(parsed.due))) {
    due = new Date(parsed.due).toISOString();
  }
  const steps = (Array.isArray(parsed?.steps) ? parsed.steps : [])
    .map((s) => String(s).trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 6)
    .map((text) => ({ text, done: false }));
  return {
    title,
    body: String(parsed?.body || '').slice(0, 600),
    category,
    tags,
    color: CATEGORY_COLORS[category] || 'banana',
    pinned: false,
    due,
    steps
  };
}

async function askSticky(prompt, image) {
  const parts = [];
  if (image) {
    parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  }
  parts.push({ text: prompt });
  // A hybrid call can stall indefinitely when the on-device route is
  // mid-download and the cloud fallback never engages. Bound it: a timeout
  // surfaces as an error the caller can act on instead of a silent hang.
  const result = await withTimeout(
    model().generateContent(parts),
    45000,
    'The AI request timed out — check your connection and try again'
  );
  const raw = result.response.text().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Model did not return structured JSON');
  }
  return sanitize(parsed);
}

/** Route is a prediction from availability + connectivity, shown as a badge on the note. */
export function predictRoute(status, online) {
  if (status === 'available' && hybrid.deviceReady) return 'on-device';
  if (online) return 'cloud';
  return 'queued';
}

const todayLine = () =>
  `Today is ${new Date().toLocaleDateString('en-CA')} (${new Date().toLocaleDateString(undefined, { weekday: 'long' })}). Resolve relative dates like "tomorrow" or "Friday" against today for the due field.`;

export async function makeStickyFromText(text, { status, online }) {
  const note = await askSticky(
    `${todayLine()}\nCapture this into one sticky note:\n\n"""${text.slice(0, 4000)}"""`,
    null
  );
  return { ...note, route: predictRoute(status, online) };
}

export async function makeStickyFromImage(image, { status, online }) {
  const note = await askSticky(
    `${todayLine()}\nThis is a photo the user just captured — a book page, a sign, a whiteboard, a scene. Read it and distill it into one sticky note. If it contains quoted text, keep the key wording.`,
    image
  );
  return { ...note, route: predictRoute(status, online) };
}
