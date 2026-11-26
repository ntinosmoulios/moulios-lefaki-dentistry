// ─────────────────────────────────────────────────────────────────────────────
//  Ο ΚΑΤΑΛΟΓΟΣ ΤΟΥ TOD'S
//  Εδώ αλλάζετε προϊόντα και τιμές. Κάθε γραμμή: [όνομα, σημείωση, τιμή].
//  ΠΡΟΣΟΧΗ: οι τιμές και τα περισσότερα προϊόντα είναι ΕΝΔΕΙΚΤΙΚΑ (παράδειγμα).
//  Βάλτε τις πραγματικές τιμές του καταστήματος πριν ανεβεί η σελίδα.
// ─────────────────────────────────────────────────────────────────────────────

export const CATEGORIES = [
  {
    id: 'kafes',
    name: 'Καφές',
    photo: { src: './images/terrace.webp', alt: 'Ο πάγκος του Tod’s στο βάθος της αυλής', w: 1179, h: 1200, pos: '62% 42%' },
    items: [
      ['Espresso', 'μονός ή διπλός', '2,00 / 2,50'],
      ['Espresso macchiato', 'με λίγο αφρόγαλα', '2,50'],
      ['Cappuccino', 'διπλό espresso, αφρόγαλα', '3,00'],
      ['Latte', 'διπλό espresso, ζεστό γάλα', '3,20'],
      ['Flat white', 'διπλό ristretto, βελούδινο γάλα', '3,30'],
      ['Americano', '', '2,50'],
      ['Ελληνικός', 'μονός ή διπλός', '2,00 / 2,50'],
      ['Nescafé ζεστό', '', '2,50']
    ]
  },
  {
    id: 'kryos',
    name: 'Κρύος καφές',
    photo: { src: './images/freddo-sticker.webp', alt: 'Freddo cappuccino για πακέτο με το αυτοκόλλητο Tod’s Coffee Spot', w: 800, h: 1077, pos: '40% 50%' },
    items: [
      ['Freddo espresso', 'διπλό espresso χτυπημένο με πάγο', '2,80'],
      ['Freddo cappuccino', 'με κρύο αφρόγαλα από πάνω', '3,20'],
      ['Frappé', 'με ή χωρίς γάλα', '2,70'],
      ['Iced latte', '', '3,50'],
      ['Iced latte με σιρόπι', 'βανίλια, καραμέλα ή φουντούκι', '3,90'],
      ['Γάλα βρώμης ή αμυγδάλου', 'σε όποιον καφέ θέλεις', '+0,40']
    ]
  },
  {
    id: 'bubble',
    name: 'Bubble tea',
    photo: { src: './images/bubble-tea.webp', alt: 'Τέσσερα bubble tea στο τραπέζι της αυλής', w: 1150, h: 1179, pos: '50% 70%' },
    items: [
      ['Peach red tea', 'με popping pearls, 275 ml', '3,50'],
      ['Papaya red tea', 'με popping pearls, 275 ml', '3,50'],
      ['Lemon black tea', 'με popping pearls, 275 ml', '3,50'],
      ['Passion fruit green tea', 'με popping pearls, 275 ml', '3,50']
    ]
  },
  {
    id: 'rofimata',
    name: 'Σοκολάτες & χυμοί',
    photo: { src: './images/freddo-cups.webp', alt: 'Ποτήρια στον πάγκο του Tod’s', w: 1100, h: 1095, pos: '78% 45%' },
    items: [
      ['Σοκολάτα', 'ζεστή ή κρύα, γάλακτος ή λευκή', '3,50'],
      ['Σοκολάτα με γεύση', 'φουντούκι, καραμέλα ή φράουλα', '3,90'],
      ['Τσάι', 'ζεστό, διάφορες ποικιλίες', '2,50'],
      ['Φρέσκος χυμός πορτοκάλι', '', '3,50'],
      ['Ανάμεικτος χυμός', 'φρούτα εποχής', '4,00'],
      ['Milkshake', 'βανίλια, σοκολάτα ή φράουλα', '4,50']
    ]
  },
  {
    id: 'cookies',
    name: 'Cookie Club',
    photo: { src: './images/cookies.webp', alt: 'Η βιτρίνα με cookies, brookies, cake bombs και cinnamon rolls', w: 1179, h: 600, pos: '45% 70%' },
    items: [
      ['Cookie', 'σοκολάτα & φουντούκι, κρέμα & μαρμελάδα, σοκολατένιο αυγό', '3,00'],
      ['Brookie', 'μισό brownie, μισό cookie', '3,20'],
      ['Cake bomb', '', '3,50'],
      ['Cinnamon roll', 'με γλάσο', '3,50'],
      ['Cupcake', '', '3,00'],
      ['Cookie box', 'έξι cookies σε κουτί δώρου', '16,00']
    ]
  },
  {
    id: 'almyra',
    name: 'Τοστ & αλμυρά',
    photo: { src: './images/terrace.webp', alt: 'Τραπέζια στην αυλή του Tod’s', w: 1179, h: 1200, pos: '20% 75%' },
    items: [
      ['Τοστ', 'ζαμπόν και τυρί', '2,50'],
      ['Τοστ γαλοπούλα', 'γαλοπούλα, τυρί, ντομάτα', '3,00'],
      ['Τοστ μπέικον', 'μπέικον, τυρί', '3,50'],
      ['Κρουασάν βουτύρου', '', '2,20'],
      ['Κρουασάν γεμιστό', 'πραλίνα ή κρέμα', '2,80']
    ]
  }
];

// ─────────────────────────────────────────────────────────────────────────────
//  «ΦΤΙΑΞΕ ΤΟΝ FREDDO ΣΟΥ»: τα ροφήματα του 3D ποτηριού και οι τιμές τους
// ─────────────────────────────────────────────────────────────────────────────

export const DRINKS = {
  'freddo-espresso': { name: 'Freddo espresso', price: 2.8, cold: true, gender: 'm', milkDefault: 'none' },
  'freddo-cappuccino': { name: 'Freddo cappuccino', price: 3.2, cold: true, gender: 'm', milkDefault: 'fresh' },
  espresso: { name: 'Espresso', price: 2.5, cold: false, gender: 'm', milkDefault: 'none' },
  cappuccino: { name: 'Cappuccino', price: 3.0, cold: false, gender: 'm', milkDefault: 'fresh' },
  sokolata: { name: 'Σοκολάτα', price: 3.5, cold: false, gender: 'f', milkDefault: 'fresh' }
};

export const SUGAR = {
  sketo: { m: 'σκέτος', f: 'σκέτη', label: { m: 'Σκέτος', f: 'Σκέτη' }, cubes: 0 },
  metrio: { m: 'μέτριος', f: 'μέτρια', label: { m: 'Μέτριος', f: 'Μέτρια' }, cubes: 1 },
  glyko: { m: 'γλυκός', f: 'γλυκιά', label: { m: 'Γλυκός', f: 'Γλυκιά' }, cubes: 2 }
};

export const MILK = {
  none: { name: 'Χωρίς γάλα', phrase: '', extra: 0 },
  fresh: { name: 'Φρέσκο', phrase: 'με φρέσκο γάλα', extra: 0 },
  oat: { name: 'Βρώμης', phrase: 'με γάλα βρώμης', extra: 0.4 },
  almond: { name: 'Αμυγδάλου', phrase: 'με γάλα αμυγδάλου', extra: 0.4 }
};

export const COOKIE = { name: 'Cookie σοκολάτα & φουντούκι', price: 3.0 };

export const euro = (n) => n.toFixed(2).replace('.', ',') + ' €';
