import { FIREBASE, EMULATOR } from './config.js';

// Where the orders go.
//  · firebase: Cloud Firestore on Firebase's free Spark plan. Customers' phones write the order,
//    the shop's tablet sees it the same second. Only the shop's login can read the list.
//  · demo: no Firebase yet. Orders stay in this browser (localStorage) and travel between its tabs
//    (BroadcastChannel), so the site and the tablet screen can be tried side by side.
//
// Same small interface either way:
//   submitOrder(order) → { id }        watchOrder(id, cb)        watchShop(cb)
//   signIn(email, pw)  onAuth(cb)       signOut()
//   watchToday(cb)     setStatus(id, s) setShopOpen(open)
//   listRange(from, to) → the orders made between two moments (ms), for «Τα νούμερα»

export const STATUSES = ['new', 'preparing', 'ready', 'done', 'cancelled'];
const millis = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : typeof t === 'number' ? t : Date.now());
export const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

let cached = null;
export function getBackend({ staff = false } = {}) {
  if (!cached) cached = (FIREBASE || EMULATOR) ? firebaseBackend(staff) : Promise.resolve(demoBackend());
  return cached;
}

// ── Firebase ──
async function firebaseBackend(staff) {
  const [{ initializeApp }, fs] = await Promise.all([import('firebase/app'), import('firebase/firestore')]);
  const app = initializeApp(EMULATOR ? EMULATOR.config : FIREBASE);
  // the tablet keeps a copy on the device, so a moment without wifi does not empty the screen
  const db = staff
    ? fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) })
    : fs.getFirestore(app);
  if (EMULATOR) fs.connectFirestoreEmulator(db, ...EMULATOR.firestore);
  const orders = fs.collection(db, 'orders');
  const shopDoc = fs.doc(db, 'shop', 'status');
  let auth = null, authLib = null;
  const needAuth = async () => {
    if (auth) return;
    authLib = await import('firebase/auth');
    auth = authLib.getAuth(app);
    if (EMULATOR) authLib.connectAuthEmulator(auth, EMULATOR.auth, { disableWarnings: true });
  };
  const fromDoc = (d) => ({ id: d.id, ...d.data(), createdAt: millis(d.data({ serverTimestamps: 'estimate' }).createdAt) });
  return {
    mode: EMULATOR ? 'emulator' : 'firebase',
    async submitOrder(order) {
      const ref = await fs.addDoc(orders, { ...order, status: 'new', createdAt: fs.serverTimestamp() });
      return { id: ref.id };
    },
    watchOrder(id, cb) {
      return fs.onSnapshot(fs.doc(db, 'orders', id), (d) => cb(d.exists() ? fromDoc(d) : null), () => cb(null));
    },
    watchShop(cb) {
      return fs.onSnapshot(shopDoc, (d) => cb(d.exists() ? { open: d.data().open !== false } : { open: true }), () => cb({ open: true }));
    },
    async signIn(email, password) { await needAuth(); return authLib.signInWithEmailAndPassword(auth, email, password); },
    async signOut() { await needAuth(); return authLib.signOut(auth); },
    async onAuth(cb) { await needAuth(); return authLib.onAuthStateChanged(auth, (u) => cb(u ? { email: u.email } : null)); },
    watchToday(cb, onError) {
      const q = fs.query(orders, fs.where('createdAt', '>=', fs.Timestamp.fromDate(startOfToday())), fs.orderBy('createdAt', 'desc'));
      return fs.onSnapshot(q, { includeMetadataChanges: false }, (snap) => cb(snap.docs.map(fromDoc), snap), onError);
    },
    setStatus(id, status) { return fs.updateDoc(fs.doc(db, 'orders', id), { status, updatedAt: fs.serverTimestamp() }); },
    async listRange(from, to) {
      const q = fs.query(orders, fs.where('createdAt', '>=', fs.Timestamp.fromMillis(from)), fs.where('createdAt', '<', fs.Timestamp.fromMillis(to)), fs.orderBy('createdAt'));
      return (await fs.getDocs(q)).docs.map(fromDoc);
    },
    setShopOpen(open) { return fs.setDoc(shopDoc, { open, updatedAt: fs.serverTimestamp() }, { merge: true }); }
  };
}

// ── demo: this browser only ──
function demoBackend() {
  const KEY = 'tods-demo-orders', SHOP = 'tods-demo-shop', SAMPLE = 'tods-demo-sample';
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('tods-orders') : null;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
  const write = (list) => { try { localStorage.setItem(KEY, JSON.stringify(list.slice(-200))); } catch { /* full or private */ } };
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => fn());
  channel?.addEventListener('message', notify);
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === SHOP) notify(); });
  // a phone puts a tab it is not showing to sleep and may drop what was sent meanwhile: read the
  // orders again whenever this tab comes back
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') notify(); });
  addEventListener('pageshow', notify);
  addEventListener('focus', notify);
  const changed = () => { notify(); channel?.postMessage('changed'); };
  const listen = (fn) => { listeners.add(fn); fn(); return () => listeners.delete(fn); };
  const shopOpen = () => { try { return localStorage.getItem(SHOP) !== 'closed'; } catch { return true; } };
  return {
    mode: 'demo',
    async submitOrder(order) {
      const id = 'demo-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      write([...read(), { ...order, id, status: 'new', createdAt: Date.now() }]);
      changed();
      return { id };
    },
    watchOrder(id, cb) { return listen(() => cb(read().find((o) => o.id === id) || null)); },
    watchShop(cb) { return listen(() => cb({ open: shopOpen() })); },
    async signIn() { return { email: 'demo' }; },
    async signOut() {},
    async onAuth(cb) { cb({ email: 'demo' }); return () => {}; },
    watchToday(cb) {
      const since = startOfToday().getTime();
      return listen(() => cb(read().filter((o) => o.createdAt >= since).sort((a, b) => b.createdAt - a.createdAt)));
    },
    async setStatus(id, status) { write(read().map((o) => (o.id === id ? { ...o, status, updatedAt: Date.now() } : o))); changed(); },
    async setShopOpen(open) { try { localStorage.setItem(SHOP, open ? 'open' : 'closed'); } catch { /* private */ } changed(); },
    // «Τα νούμερα»: the test orders of this browser, and (only if asked for) a made-up month of
    // sample orders to see what the page looks like; the sample never reaches the tablet
    async listRange(from, to) {
      let sample = [];
      try { sample = JSON.parse(localStorage.getItem(SAMPLE) || '[]'); } catch { /* none */ }
      return [...read(), ...sample].filter((o) => o.createdAt >= from && o.createdAt < to).sort((a, b) => a.createdAt - b.createdAt);
    },
    hasSample() { try { return !!localStorage.getItem(SAMPLE); } catch { return false; } },
    setSample(list) { try { if (list) localStorage.setItem(SAMPLE, JSON.stringify(list)); else localStorage.removeItem(SAMPLE); } catch { /* full or private */ } }
  };
}

// a short code the shop can call out: two letters (no look-alikes) and two digits
export function orderCode() {
  const L = 'ABCDEFGHKMNPRSTXZ';
  const r = (n) => Math.floor(Math.random() * n);
  return L[r(L.length)] + L[r(L.length)] + String(10 + r(90));
}
