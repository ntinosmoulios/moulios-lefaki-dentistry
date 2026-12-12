// Venues on the Attica map. Coordinates from Wikipedia (el) unless marked
// approx. "model" links to a 3D stadium in data.js.
export const VENUES = [
  {
    id: 'aek', name: 'Allwyn Arena', alt: 'Αγιά Σοφιά', area: 'Νέα Φιλαδέλφεια',
    lat: 38.0371, lon: 23.7414, sport: 'football', teams: ['ΑΕΚ'], color: '#f6c400', model: 'aek', capacity: 32500,
  },
  {
    id: 'oly', name: 'Γεώργιος Καραϊσκάκης', alt: 'Καραϊσκάκη', area: 'Νέο Φάληρο',
    lat: 37.94619, lon: 23.6645, sport: 'football', teams: ['Ολυμπιακός'], color: '#e3192b', model: 'oly', capacity: 33334,
  },
  {
    id: 'oaka', name: 'ΟΑΚΑ «Σπύρος Λούης»', alt: 'Ολυμπιακό Στάδιο', area: 'Μαρούσι',
    lat: 38.0361, lon: 23.7876, sport: 'football', teams: ['Παναθηναϊκός'], color: '#14a14a', model: 'pao', capacity: 69618,
  },
  {
    id: 'leoforos', name: 'Απόστολος Νικολαΐδης', alt: 'Λεωφόρος', area: 'Αμπελόκηποι',
    lat: 37.98722, lon: 23.75417, sport: 'football', teams: ['Παναθηναϊκός · ιστορική έδρα'], color: '#14a14a', capacity: 16003,
  },
  {
    id: 'sunel', name: 'SUNEL Arena', alt: 'Ολυμπιακό Κλειστό Άνω Λιοσίων', area: 'Άνω Λιόσια',
    lat: 38.08167, lon: 23.68667, sport: 'basketball', teams: ['ΑΕΚ', 'Ολυμπιακός (προσωρινά, ώσπου να παραδοθεί το νέο ΣΕΦ)'], color: '#f6c400',
  },
  {
    id: 'sef', name: 'ΣΕΦ', alt: 'Στάδιο Ειρήνης και Φιλίας', area: 'Νέο Φάληρο',
    lat: 37.9425, lon: 23.6673, sport: 'basketball', teams: ['Ολυμπιακός'], color: '#e3192b', status: 'Υπό ανακατασκευή (νέο ΣΕΦ)',
  },
  {
    id: 'oakaIndoor', name: 'Κλειστό ΟΑΚΑ', alt: 'Ολυμπιακό Κλειστό Γυμναστήριο', area: 'Μαρούσι',
    lat: 38.0398, lon: 23.7912, approx: true, sport: 'basketball', teams: ['Παναθηναϊκός'], color: '#14a14a',
  },
  {
    id: 'kallimarmaro', name: 'Παναθηναϊκό Στάδιο', alt: 'Καλλιμάρμαρο', area: 'Παγκράτι',
    lat: 37.9683, lon: 23.7411, sport: 'events', teams: ['Συναυλίες, στίβος, τελετές'], color: '#e8e0cf',
  },
];

// Outside Attica (reachable from the list)
export const OTHER = [
  { id: 'paok', name: 'Τούμπα', area: 'Θεσσαλονίκη', sport: 'football', teams: ['ΠΑΟΚ'], color: '#ffffff', model: 'paok' },
];

// Area labels (approximate centres, for orientation only)
export const PLACES = [
  { n: 'Αθήνα', lat: 37.9755, lon: 23.7348, big: true },
  { n: 'Πειραιάς', lat: 37.9420, lon: 23.6465, big: true },
  { n: 'Μαρούσι', lat: 38.0505, lon: 23.8055 },
  { n: 'Περιστέρι', lat: 38.0150, lon: 23.6910 },
  { n: 'Κηφισιά', lat: 38.0740, lon: 23.8110 },
  { n: 'Γλυφάδα', lat: 37.8700, lon: 23.7540 },
  { n: 'Πάρνηθα', lat: 38.1450, lon: 23.7100, mountain: true },
  { n: 'Πεντέλη', lat: 38.0870, lon: 23.8800, mountain: true },
  { n: 'Υμηττός', lat: 37.9450, lon: 23.8150, mountain: true },
  { n: 'Αιγάλεω', lat: 38.0050, lon: 23.6350, mountain: true },
  { n: 'Σαρωνικός', lat: 37.8950, lon: 23.6200, sea: true },
];

// Sample fixtures for the demo (not a real schedule)
export const FIXTURES = [
  { venue: 'aek', sport: 'football', home: 'ΑΕΚ', away: 'ΠΑΟΚ', when: 'Κυρ 20/12 · 21:00', comp: 'Super League' },
  { venue: 'sunel', sport: 'basketball', home: 'ΑΕΚ', away: 'Περιστέρι', when: 'Σαβ 26/12 · 18:00', comp: 'Basket League' },
  { venue: 'oakaIndoor', sport: 'basketball', home: 'Παναθηναϊκός', away: 'Άρης', when: 'Κυρ 3/1 · 19:00', comp: 'Basket League' },
  { venue: 'oly', sport: 'football', home: 'Ολυμπιακός', away: 'Παναθηναϊκός', when: 'Σαβ 9/1 · 20:30', comp: 'Super League' },
  { venue: 'sunel', sport: 'basketball', home: 'Ολυμπιακός', away: 'ΑΕΚ', when: 'Τετ 13/1 · 20:15', comp: 'Basket League' },
  { venue: 'paok', sport: 'football', home: 'ΠΑΟΚ', away: 'ΑΕΚ', when: 'Κυρ 17/1 · 19:30', comp: 'Super League' },
  { venue: 'oaka', sport: 'football', home: 'Παναθηναϊκός', away: 'Ολυμπιακός', when: 'Κυρ 31/1 · 20:00', comp: 'Super League' },
  { venue: 'kallimarmaro', sport: 'events', home: 'Συναυλία στο Καλλιμάρμαρο', away: '', when: 'Ιούνιος', comp: 'Εκδήλωση' },
];
