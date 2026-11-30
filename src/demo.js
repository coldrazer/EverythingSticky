import { saveNote } from './store.js';

/** Demo account shown on the login screen. Public by design. */
export const DEMO_EMAIL = 'demo@email.com';
export const DEMO_PASSWORD = 'demouser';

/**
 * Sample wall for the demo account — seeded once, only if the demo user's
 * wall is empty. Mirrors the shared schema with the iOS app:
 * {uid,title,body,category,tags,color,pinned,route,createdAt}
 */
export function seedDemoWall(uid) {
  const now = Date.now();
  const ago = (h) => new Date(now - h * 3600 * 1000);
  const notes = [
    {
      title: 'Welcome to the demo wall',
      body: 'This board is live in both apps: the iOS app and this web dashboard share one Firestore wall. Stick anything — a quote, a photo of a book page, a thought at 2am — and AI turns it into a note like these.',
      category: 'General', tags: ['welcome', 'demo'], color: 'banana',
      pinned: true, route: 'on-device', at: ago(1)
    },
    {
      title: 'Book page, snapped at lunch',
      body: '"So we beat on, boats against the current, borne back ceaselessly into the past." — snapped the last page of Gatsby; kept the exact line, and it deserves the wall.',
      category: 'General', tags: ['book', 'quote'], color: 'banana',
      pinned: false, route: 'on-device', at: ago(3)
    },
    {
      title: 'Whiteboard snap → sticky',
      body: 'Photo of a whiteboard after the standup became one clean note: ship hybrid routing, polish the offline queue, film the demo. The board was erased 10 minutes later — the sticky survives.',
      category: 'Work', tags: ['whiteboard', 'sprint'], color: 'sky',
      pinned: false, route: 'cloud', at: ago(5)
    },
    {
      title: 'Grocery run',
      body: 'Oat milk · sourdough loaf · avocados · espresso beans. Captured on-device in the checkout line with zero bars of signal.',
      category: 'Errands', tags: ['todo', 'offline'], color: 'mint',
      pinned: false, route: 'on-device', at: ago(7)
    },
    {
      title: 'Corner Café, Saturday 9am',
      body: 'Honey cinnamon latte and the cardamom bun. Card written on the counter said "cash only" — snapped it so the note remembers.',
      category: 'Places & Food', tags: ['cafe', 'saturday'], color: 'peach',
      pinned: false, route: 'cloud', at: ago(10)
    },
    {
      title: 'Weekend hike, golden hour',
      body: 'Overlook at mile 4 — snapped the ridge line and the AI kept the moment: "golden hour, the valley going blue underneath."',
      category: 'Memories', tags: ['hike', 'photo'], color: 'lilac',
      pinned: true, route: 'cloud', at: ago(20)
    },
    {
      title: '2am idea, voice note',
      body: 'What if every photo on the phone could opt into the wall? Not a gallery — a desk. Park it here before it evaporates.',
      category: 'Ideas', tags: ['idea', 'night'], color: 'coral',
      pinned: false, route: 'on-device', at: ago(26)
    },
    {
      title: 'Recipe card from grandma',
      body: 'Snapped the worn index card: "paprika, not smoked." OCR on-device, warmth intact. Sunday dinner is safe.',
      category: 'Places & Food', tags: ['recipe', 'family'], color: 'peach',
      pinned: false, route: 'on-device', at: ago(33)
    },
    {
      title: 'Flight mode test',
      body: 'Whole flight offline — seven captures queued on-device, all stuck to the wall the second the wheels touched down.',
      category: 'Ideas', tags: ['offline', 'test'], color: 'coral',
      pinned: false, route: 'on-device', at: ago(40)
    },
    {
      title: 'Sprint checklist',
      body: 'Review design mockups · finalize launch copy · test camera capture flow · record the 3-minute demo.',
      category: 'Work', tags: ['sprint', 'todo'], color: 'sky',
      pinned: false, route: 'cloud', at: ago(48)
    }
  ];

  // write sequentially; each save carries the shared schema
  return Promise.all(
    notes.map((n) =>
      saveNote({
        uid,
        title: n.title,
        body: n.body,
        category: n.category,
        tags: n.tags,
        color: n.color,
        pinned: n.pinned,
        route: n.route,
        createdAt: n.at
      })
    )
  );
}
