// ─────────────────────────────────────────────────────────────────────────────
//  ΠΑΡΑΓΓΕΛΙΕΣ ONLINE: ΡΥΘΜΙΣΕΙΣ
//
//  Οι ρυθμίσεις γράφονται στο αρχείο tods-config.js, δίπλα στο index.html της έτοιμης σελίδας
//  (και στα δύο zip). Έτσι αλλάζουν χωρίς να ξαναχτιστεί η σελίδα. Βήματα: tods/ORDERS.md.
//
//  Όσο δεν υπάρχει firebaseConfig:
//   · στη δική σας διεύθυνση (Cloudflare κ.λπ.) η σελίδα δεν δείχνει online παραγγελίες, γιατί δεν
//     θα έφταναν στο μαγαζί·
//   · στις διευθύνσεις δοκιμής (localhost, raw.githack.com) δουλεύουν σε δοκιμαστική λειτουργία,
//     μέσα στον ίδιο browser.
// ─────────────────────────────────────────────────────────────────────────────
const settings = (typeof window !== 'undefined' && window.TODS_CONFIG) || {};

export const FIREBASE = settings.firebase || null;

// Οι ώρες που δέχεται η σελίδα online παραγγελίες βγαίνουν από το ωράριο: src/data/hours.js.

// Για δοκιμές με τους τοπικούς Firebase emulators (μόνο για προγραμματιστές): ανοίξτε τη σελίδα με ?emu
export const EMULATOR = new URLSearchParams(location.search).has('emu')
  ? { config: { apiKey: 'demo-key', authDomain: 'demo-tods.firebaseapp.com', projectId: 'demo-tods', appId: 'demo-app' }, firestore: ['127.0.0.1', 8080], auth: 'http://127.0.0.1:9099' }
  : null;

// where test mode is allowed without Firebase: this computer, and the preview links
const TEST_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|raw\.githack\.com|rawcdn\.githack\.com)$/.test(location.hostname);

// does the site take online orders here?
export const ORDERING_ON = !!(FIREBASE || EMULATOR || TEST_HOST);
