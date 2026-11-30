import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  updateDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp
} from 'firebase/firestore';
import { db } from './firebase.js';

const COL = 'stickies';

/**
 * Subscribe to THIS user's notes only. The security rules allow each user to
 * read just their own documents, so the query must filter by uid — rules are
 * not filters, and an unfiltered query is rejected wholesale.
 * Sorted client-side (newest first) to avoid a composite index requirement.
 */
export function subscribeNotes(uid, cb, onError) {
  const q = query(collection(db, COL), where('uid', '==', uid));
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError
  );
}

export function saveNote({ uid, ...note }) {
  return addDoc(collection(db, COL), {
    uid,
    ...note,
    createdAt: serverTimestamp()
  });
}

export function removeNote(id) {
  return deleteDoc(doc(db, COL, id));
}

export function updateNote(id, data) {
  return updateDoc(doc(db, COL, id), data);
}
