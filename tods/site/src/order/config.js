// ─────────────────────────────────────────────────────────────────────────────
//  ΠΑΡΑΓΓΕΛΙΕΣ ONLINE: ΡΥΘΜΙΣΕΙΣ
//
//  Βάλτε εδώ το firebaseConfig της web εφαρμογής σας στο Firebase (δωρεάν πακέτο Spark).
//  Βήματα: δείτε το tods/ORDERS.md.
//
//  Όσο είναι null, οι παραγγελίες δουλεύουν σε δοκιμαστική λειτουργία: φτάνουν μόνο σε tablet
//  ανοιχτό στον ΙΔΙΟ browser (για να το δοκιμάσετε), όχι από τα κινητά των πελατών.
// ─────────────────────────────────────────────────────────────────────────────

export const FIREBASE = null;
// Παράδειγμα (αντικαταστήστε με τα δικά σας):
// export const FIREBASE = {
//   apiKey: 'AIza...',
//   authDomain: 'tods-orders.firebaseapp.com',
//   projectId: 'tods-orders',
//   storageBucket: 'tods-orders.firebasestorage.app',
//   messagingSenderId: '1234567890',
//   appId: '1:1234567890:web:abcdef'
// };

// Ώρα που κλείνει η κουζίνα για online παραγγελίες (για τις ώρες παραλαβής που προτείνονται).
export const LAST_ORDER = '23:30';

// Για δοκιμές με τους τοπικούς Firebase emulators (μόνο για προγραμματιστές): ανοίξτε τη σελίδα με ?emu
export const EMULATOR = new URLSearchParams(location.search).has('emu')
  ? { config: { apiKey: 'demo-key', authDomain: 'demo-tods.firebaseapp.com', projectId: 'demo-tods', appId: 'demo-app' }, firestore: ['127.0.0.1', 8080], auth: 'http://127.0.0.1:9099' }
  : null;
