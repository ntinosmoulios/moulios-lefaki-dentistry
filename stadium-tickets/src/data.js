// Stadium definitions. Units are metres. The bowl is a rounded rectangle around
// the pitch: hx/hz are the half-sizes of the front row line, r the corner radius.
// Sides: S = main stand (z+), N = opposite (z-), E / W = the two ends.

export const STADIUMS = [
  {
    // Built from aerial reference: gold metal facade, white cushion membrane roof,
    // four slender pylons at the middle of each side carrying the roof on stays.
    // Building about 180 x 133 m, 27 m to the top of the stands, 30 m with the roof.
    id: 'aek',
    club: 'ΑΕΚ',
    clubFull: 'ΑΕΚ',
    venue: 'ALLWYN ARENA',
    venueGreek: 'Αγιά Σοφιά',
    venueDative: 'ΣΤΗΝ ΑΓΙΑ ΣΟΦΙΑ',
    area: 'Νέα Φιλαδέλφεια, Αθήνα',
    capacity: 32500,
    accent: '#f6c400',
    accent2: '#141414',
    match: {
      home: 'ΑΕΚ', away: 'ΠΑΟΚ', homeColor: '#f6c400', awayColor: '#f4f4f4',
      date: 'Κυριακή 20 Δεκεμβρίου 2026', time: '21:00', round: 15, kickoff: '2026-12-20T21:00:00+02:00',
    },
    bowl: { hx: 58.5, hz: 39, r: 19, corners: true },
    arcSections: 2,
    sectionWidth: 15,
    tiers: [
      { d0: 0, y0: 1.0, rows: 24, depth: 0.78, riser: 0.4, name: 'Κάτω διάζωμα' },
      { d0: 15.5, y0: 14.8, rows: 15, depth: 0.82, riser: 0.6, name: 'Άνω διάζωμα' },
    ],
    // Orientation from published sources: main stand with boxes (VIP) on the
    // east side, toward the Alsos; Gate 21 behind the goal on the Alsos side;
    // gate numbering starts on the Kappadokias Street side; away fans in the
    // north-west corner. Model axes: S = east stand, N = west stand,
    // W = south end (Gate 21), E = north end.
    sides: {
      S: 'Ανατολική κερκίδα · VIP', N: 'Δυτική κερκίδα · οδός Καππαδοκίας', W: 'Νότιο πέταλο · Άλσος', E: 'Βόρειο πέταλο',
    },
    corners: { SE: 'Γωνία ΒΑ', NE: 'Γωνία ΒΔ', NW: 'Γωνία ΝΔ', SW: 'Γωνία ΝΑ' },
    sectionWord: 'Θύρα',
    ultrasLabel: 'Θύρα 21',
    // 48 gates over two tiers. Lower tier = odd numbers, upper = even
    // (e.g. 19, 21, 23, 25 lower and 20, 22, 28 upper per the EPO decision);
    // there are no gates 4, 7 and 13. 24 positions per tier, numbered round
    // the ground starting on the Kappadokias (west) side.
    gates: {
      startSeg: 4,
      perSeg: { N: 5, NW: 2, W: 3, SW: 2, S: 5, SE: 2, E: 3, NE: 2 },
      tiers: [
        [1, 3, 5, 9, 11, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37, 39, 41, 43, 45, 47, 49, 51],
        [2, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50],
      ],
      names: { 1: 'Χαλκηδόνα', 3: 'Ηράκλεια', 5: 'Αργυρούπολις', 8: 'Κερασούντα', 9: 'Σπάρτη Πισιδίας', 10: 'Αϊβαλί', 11: 'Καρβάλη', 12: 'Νίκαια', 14: 'Αμάσεια', 15: 'Καισαρεία' },
      away: [46, 47, 48],
    },
    ultras: 'W',
    seat: { base: '#f2bd00', vary: 0.05, blackFront: 2 },
    lettering: [
      { side: 'N', tier: 0, text: 'ΑΕΚ', color: '#141414', scale: 0.82, spacing: 0.22 },
      { side: 'W', tier: 0, shape: 'eagle', color: '#141414', scale: 0.9 },
    ],
    roof: { inner: 8, height: 26.6, rise: 3.0, overhang: 1.2, style: 'membrane', color: '#8f8a80', dome: 1.1, across: 3, over: 0.55, ribOver: 0.6 },
    // Two LED boards (LG). Match photos show them hung under the roof near the
    // corners; mounted as high as the roof allows so they clear the sightlines.
    screens: 'corners-high',
    suites: ['S'],
    tunnel: true,
    emblem: true,
    vip: { gates: [31, 33, 35], tier: 0, rowsFrom: 8 },
    requirement: 'Για την αγορά εισιτηρίου η ΑΕΚ ζητά ενεργή Κάρτα Φίλου της σεζόν. Τα εισιτήρια είναι ονομαστικά.',
    pylons: { height: 41 },
    cores: { every: 40 },
    facade: { style: 'gold', color: '#c9a352' },
    env: { type: 'park', plaza: 14, ring: 0, gridAngle: 0.21, parking: false, seed: 11, terracotta: 0.5, mountains: true, plazaTrees: false },
    prices: { base: [30, 45], side: { S: 1.7, N: 1.3, E: 0.8, W: 0.7 }, corner: 0.9 },
  },
  {
    // Red triangular trusses standing on a white roof, pale facade with red
    // banners, the Peace & Friendship Stadium and Faliro bay next door.
    id: 'oly',
    club: 'ΟΛΥΜΠΙΑΚΟΣ',
    clubFull: 'Ολυμπιακός',
    venue: 'ΓΕΩΡΓΙΟΣ ΚΑΡΑΪΣΚΑΚΗΣ',
    venueGreek: 'Καραϊσκάκη',
    venueDative: 'ΣΤΟ ΚΑΡΑΪΣΚΑΚΗ',
    area: 'Νέο Φάληρο, Πειραιάς',
    capacity: 33334,
    accent: '#e3192b',
    accent2: '#ffffff',
    match: {
      home: 'ΟΛΥΜΠΙΑΚΟΣ', away: 'ΠΑΝΑΘΗΝΑΪΚΟΣ', homeColor: '#e3192b', awayColor: '#0c8f3a',
      date: 'Σάββατο 9 Ιανουαρίου 2027', time: '20:30', round: 17, kickoff: '2027-01-09T20:30:00+02:00',
    },
    bowl: { hx: 59, hz: 39.5, r: 13, corners: true },
    arcSections: 1,
    sectionWidth: 14,
    tiers: [
      { d0: 0, y0: 1.4, rows: 23, depth: 0.82, riser: 0.42, name: 'Κάτω διάζωμα' },
      { d0: 15.6, y0: 15.2, rows: 17, depth: 0.85, riser: 0.6, name: 'Άνω διάζωμα' },
    ],
    sides: {
      S: 'Κεντρική Κερκίδα', N: 'Απέναντι Κερκίδα', E: 'Θύρα 7', W: 'Δυτικό Πέταλο',
    },
    ultras: 'E',
    seat: { base: '#a8121e', vary: 0.06 },
    lettering: [
      { side: 'E', tier: 0, text: '7', color: '#101010', scale: 0.92 },
    ],
    roof: { inner: 2.5, height: 28.5, rise: 2.5, style: 'truss', color: '#e4e4e2', truss: '#f4f4f2', over: 0.4, ribOver: 0.7 },
    aframes: true,
    facade: { style: 'oly', color: '#c9cbcf' },
    env: { type: 'sea', plaza: 26, ring: 18, gridAngle: -0.12, parking: true, seed: 7, sef: true, terracotta: 0.15, mountains: true },
    prices: { base: [35, 50], side: { S: 1.6, N: 1.3, E: 0.7, W: 0.85 }, corner: 0.9 },
  },
  {
    // Open bowl with rounded ends, white shell canopy over the main stand only,
    // four corner floodlight masts, striped black/white seating.
    id: 'paok',
    club: 'ΠΑΟΚ',
    clubFull: 'ΠΑΟΚ',
    venue: 'ΤΟΥΜΠΑ',
    venueGreek: 'Τούμπα',
    venueDative: 'ΣΤΗΝ ΤΟΥΜΠΑ',
    area: 'Θεσσαλονίκη',
    capacity: 28701,
    accent: '#ffffff',
    accent2: '#111111',
    match: {
      home: 'ΠΑΟΚ', away: 'ΑΕΚ', homeColor: '#f4f4f4', awayColor: '#f6c400',
      date: 'Κυριακή 17 Ιανουαρίου 2027', time: '19:30', round: 18, kickoff: '2027-01-17T19:30:00+02:00',
    },
    bowl: { hx: 58, hz: 38, r: 24, corners: true },
    arcSections: 2,
    sectionWidth: 14,
    tiers: [
      { d0: 0, y0: 1.5, rows: 33, depth: 0.8, riser: 0.52, name: 'Κερκίδα' },
      { d0: 23.5, y0: 21.2, rows: 9, depth: 0.85, riser: 0.6, name: 'Άνω διάζωμα', sides: ['S'] },
    ],
    sides: {
      S: 'Κεντρική Κερκίδα', N: 'Απέναντι Κερκίδα', E: 'Νότιο Πέταλο', W: 'Θύρα 4',
    },
    ultras: 'W',
    seat: { base: '#1b1b1d', vary: 0.08, stripes: ['#d9d9d6', '#19191b'] },
    lettering: [],
    roof: { inner: 1, height: 28.5, rise: 4, style: 'shell', color: '#eceae6', sides: ['S'], strip: false, over: 0.62 },
    floodMasts: { height: 46 },
    facade: { style: 'concrete', color: '#8d8a84' },
    env: { type: 'dense', plaza: 16, ring: 13, gridAngle: 0.52, parking: false, seed: 23, terracotta: 0.1 },
    prices: { base: [30, 45], side: { S: 1.6, N: 1.25, E: 0.85, W: 0.7 }, corner: 0.9 },
  },
  {
    // Panathinaikos currently plays at the Olympic Stadium (OAKA):
    // Calatrava's twin arches, roof over both long sides, athletics track.
    id: 'pao',
    club: 'ΠΑΝΑΘΗΝΑΪΚΟΣ',
    clubFull: 'Παναθηναϊκός',
    venue: 'ΟΑΚΑ «ΣΠΥΡΟΣ ΛΟΥΗΣ»',
    venueGreek: 'Ολυμπιακό Στάδιο',
    venueDative: 'ΣΤΟ ΟΑΚΑ',
    area: 'Μαρούσι, Αθήνα',
    capacity: 69618,
    accent: '#14a14a',
    accent2: '#ffffff',
    match: {
      home: 'ΠΑΝΑΘΗΝΑΪΚΟΣ', away: 'ΟΛΥΜΠΙΑΚΟΣ', homeColor: '#14a14a', awayColor: '#e3192b',
      date: 'Κυριακή 31 Ιανουαρίου 2027', time: '20:00', round: 20, kickoff: '2027-01-31T20:00:00+02:00',
    },
    track: true,
    bowl: { hx: 91.7, hz: 49.5, r: 43.5, corners: true },
    arcSections: 6,
    sectionWidth: 14,
    tiers: [
      { d0: 0, y0: 1.4, rows: 30, depth: 0.8, riser: 0.38, name: 'Κάτω διάζωμα' },
      { d0: 21.5, y0: 16.5, rows: 28, depth: 0.85, riser: 0.62, name: 'Άνω διάζωμα' },
    ],
    sides: {
      S: 'Κεντρική Κερκίδα', N: 'Απέναντι Κερκίδα', E: 'Νότιο Πέταλο', W: 'Θύρα 13',
    },
    ultras: 'W',
    seat: { base: '#c2c6cc', vary: 0.07 },
    lettering: [],
    roof: {
      inner: 12, height: 40, rise: 3, overhang: 1, style: 'glass', color: '#cfdae4', over: 0.28, ribOver: 0.8, truss: '#eef0f2',
      parts: [
        { seg: 0, fa: 0, fb: 1 }, { seg: 1, fa: 0, fb: 0.55 }, { seg: 7, fa: 0.45, fb: 1 },
        { seg: 4, fa: 0, fb: 1 }, { seg: 3, fa: 0.45, fb: 1 }, { seg: 5, fa: 0, fb: 0.55 },
      ],
    },
    arches: { span: 304, height: 78 },
    facade: { style: 'concrete', color: '#b9b8b3' },
    env: { type: 'open', plaza: 55, ring: 22, gridAngle: 0.35, parking: true, seed: 41, terracotta: 0.3, mountains: true },
    prices: { base: [20, 30], side: { S: 1.7, N: 1.3, E: 0.9, W: 0.7 }, corner: 1 },
  },
];

export const CORNER_NAMES = { SE: 'Γωνία ΝΑ', NE: 'Γωνία ΒΑ', NW: 'Γωνία ΒΔ', SW: 'Γωνία ΝΔ' };
