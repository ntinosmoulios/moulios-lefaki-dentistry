// ─────────────────────────────────────────────────────────────────────────────
//  Ο ΚΑΤΑΛΟΓΟΣ ΤΟΥ TOD'S / THE TOD'S MENU
//  Κάθε γραμμή: [όνομα, σημείωση, τιμή, όνομα στα αγγλικά, σημείωση στα αγγλικά].
//  (Αν το αγγλικό όνομα είναι ίδιο, αφήστε το κενό: '')
//  ΠΡΟΣΟΧΗ: οι τιμές είναι ΕΝΔΕΙΚΤΙΚΕΣ. Βάλτε τις πραγματικές πριν ανεβεί η σελίδα.
// ─────────────────────────────────────────────────────────────────────────────

export const CATEGORIES = [
  {
    id: 'cookies', name: 'Cookie Club', nameEn: 'Cookie Club',
    photo: { src: './images/cookies.webp', alt: 'Η βιτρίνα με cookies, brookies, cake bombs και cinnamon rolls', altEn: 'The counter with cookies, brookies, cake bombs and cinnamon rolls', w: 1179, h: 600, pos: '45% 70%' },
    items: [
      ['Σοκολάτα & φουντούκι', 'soft cookie με λιωμένη σοκολάτα', '3,00', 'Chocolate & hazelnut', 'soft cookie with melted chocolate'],
      ['Lotus', 'κρέμα μπισκότου, τρίμμα, μπισκότο Lotus', '3,50', '', 'biscuit cream, crumble, a Lotus biscuit'],
      ['Red velvet', 'κρέμα τυριού, κόκκινο τρίμμα', '3,50', '', 'cream cheese frosting, red crumble'],
      ['Tiramisu', 'κρέμα και κακάο', '3,50', '', 'cream and cocoa'],
      ['Happy hippo', '', '3,50', '', ''],
      ['Strawberry Oreo', '', '3,50', '', ''],
      ['Salted caramel', 'με πατατάκια Lay’s', '3,50', '', 'with Lay’s crisps'],
      ['Κρέμα & μαρμελάδα', '', '3,00', 'Cream & jam', ''],
      ['Cookie με παγωτό', '', '4,50', 'Cookie with ice cream', ''],
      ['Brookie', 'μισό brownie, μισό cookie', '3,20', '', 'half brownie, half cookie'],
      ['Cake bomb', '', '3,50', '', ''],
      ['Cinnamon roll', 'με γλάσο', '3,50', '', 'with icing'],
      // χωρίς τιμή προς το παρόν: γράφει «ρώτα μας» και δεν παραγγέλνεται online (βάλτε την τιμή όταν οριστεί)
      ['Cookie box', 'τα cookies σου στο κουτί του Cookie Club', '', '', 'your cookies in a Cookie Club box']
    ]
  },
  {
    id: 'kafes', name: 'Καφές', nameEn: 'Coffee',
    photo: { src: './images/terrace.webp', alt: 'Ο πάγκος του Tod’s στο βάθος της αυλής', altEn: 'The Tod’s counter at the back of the yard', w: 1179, h: 1200, pos: '62% 42%' },
    items: [
      ['Espresso', 'μονός ή διπλός', '2,00 / 2,50', '', 'single or double'],
      ['Espresso macchiato', 'με λίγο αφρόγαλα', '2,50', '', 'with a little milk foam'],
      ['Cappuccino', 'διπλό espresso, αφρόγαλα', '3,00', '', 'double espresso, milk foam'],
      ['Latte', 'διπλό espresso, ζεστό γάλα', '3,20', '', 'double espresso, hot milk'],
      ['Flat white', 'διπλό ristretto, βελούδινο γάλα', '3,30', '', 'double ristretto, silky milk'],
      ['Americano', '', '2,50', '', ''],
      ['Ελληνικός', 'μονός ή διπλός', '2,00 / 2,50', 'Greek coffee', 'single or double'],
      ['Nescafé ζεστό', '', '2,50', 'Hot Nescafé', '']
    ]
  },
  {
    id: 'kryos', name: 'Κρύος καφές', nameEn: 'Iced coffee',
    photo: { src: './images/freddo-sticker.webp', alt: 'Freddo cappuccino για πακέτο με το αυτοκόλλητο Tod’s Coffee Spot', altEn: 'Freddo cappuccino to go with the Tod’s Coffee Spot sticker', w: 800, h: 1077, pos: '40% 50%' },
    items: [
      ['Freddo espresso', 'διπλό espresso χτυπημένο με πάγο', '2,80', '', 'double espresso shaken with ice'],
      ['Freddo cappuccino', 'με κρύο αφρόγαλα από πάνω', '3,20', '', 'topped with cold milk foam'],
      ['Frappé', 'με ή χωρίς γάλα', '2,70', '', 'with or without milk'],
      ['Iced latte', '', '3,50', '', ''],
      ['Iced latte με σιρόπι', 'βανίλια, καραμέλα ή φουντούκι', '3,90', 'Iced latte with syrup', 'vanilla, caramel or hazelnut'],
      ['Γάλα βρώμης ή αμυγδάλου', 'σε όποιον καφέ θέλεις', '+0,40', 'Oat or almond milk', 'in any coffee']
    ]
  },
  {
    id: 'bubble', name: 'Bubble tea', nameEn: 'Bubble tea',
    photo: { src: './images/bubble-tea.webp', alt: 'Τέσσερα bubble tea στο τραπέζι της αυλής', altEn: 'Four bubble teas on a table in the yard', w: 1150, h: 1179, pos: '50% 70%' },
    items: [
      ['Peach red tea', 'με popping pearls, 275 ml', '3,50', '', 'with popping pearls, 275 ml'],
      ['Papaya red tea', 'με popping pearls, 275 ml', '3,50', '', 'with popping pearls, 275 ml'],
      ['Lemon black tea', 'με popping pearls, 275 ml', '3,50', '', 'with popping pearls, 275 ml'],
      ['Passion fruit green tea', 'με popping pearls, 275 ml', '3,50', '', 'with popping pearls, 275 ml']
    ]
  },
  {
    id: 'rofimata', name: 'Σοκολάτες & χυμοί', nameEn: 'Chocolate & juices',
    photo: { src: './images/freddo-cups.webp', alt: 'Ποτήρια στον πάγκο του Tod’s', altEn: 'Cups on the Tod’s counter', w: 1100, h: 1095, pos: '78% 45%' },
    items: [
      ['Σοκολάτα', 'ζεστή ή κρύα, γάλακτος ή λευκή', '3,50', 'Chocolate', 'hot or iced, milk or white'],
      ['Σοκολάτα με γεύση', 'φουντούκι, καραμέλα ή φράουλα', '3,90', 'Flavoured chocolate', 'hazelnut, caramel or strawberry'],
      ['Τσάι', 'ζεστό, διάφορες ποικιλίες', '2,50', 'Tea', 'hot, several kinds'],
      ['Φρέσκος χυμός πορτοκάλι', '', '3,50', 'Fresh orange juice', ''],
      ['Ανάμεικτος χυμός', 'φρούτα εποχής', '4,00', 'Mixed juice', 'seasonal fruit'],
      ['Milkshake', 'βανίλια, σοκολάτα ή φράουλα', '4,50', '', 'vanilla, chocolate or strawberry']
    ]
  },
  {
    id: 'almyra', name: 'Τοστ & αλμυρά', nameEn: 'Toasties & savoury',
    photo: { src: './images/terrace.webp', alt: 'Τραπέζια στην αυλή του Tod’s', altEn: 'Tables in the Tod’s yard', w: 1179, h: 1200, pos: '20% 75%' },
    items: [
      ['Τοστ', 'ζαμπόν και τυρί', '2,50', 'Toastie', 'ham and cheese'],
      ['Τοστ γαλοπούλα', 'γαλοπούλα, τυρί, ντομάτα', '3,00', 'Turkey toastie', 'turkey, cheese, tomato'],
      ['Τοστ μπέικον', 'μπέικον, τυρί', '3,50', 'Bacon toastie', 'bacon, cheese'],
      ['Κρουασάν βουτύρου', '', '2,20', 'Butter croissant', ''],
      ['Κρουασάν γεμιστό', 'πραλίνα ή κρέμα', '2,80', 'Filled croissant', 'praline or custard']
    ]
  }
];

// ─────────────────────────────────────────────────────────────────────────────
//  «ΦΤΙΑΞΕ ΤΟΝ FREDDO ΣΟΥ»: ροφήματα και τιμές
// ─────────────────────────────────────────────────────────────────────────────

export const DRINKS = {
  'freddo-espresso': { name: 'Freddo espresso', nameEn: 'Freddo espresso', price: 2.8, cold: true, gender: 'm', milkDefault: 'none' },
  'freddo-cappuccino': { name: 'Freddo cappuccino', nameEn: 'Freddo cappuccino', price: 3.2, cold: true, gender: 'm', milkDefault: 'fresh' },
  espresso: { name: 'Espresso', nameEn: 'Espresso', price: 2.5, cold: false, gender: 'm', milkDefault: 'none' },
  cappuccino: { name: 'Cappuccino', nameEn: 'Cappuccino', price: 3.0, cold: false, gender: 'm', milkDefault: 'fresh' },
  sokolata: { name: 'Σοκολάτα', nameEn: 'Chocolate', price: 3.5, cold: false, gender: 'f', milkDefault: 'fresh' }
};

export const SUGAR = {
  sketo: { m: 'σκέτος', f: 'σκέτη', en: 'no sugar', label: { m: 'Σκέτος', f: 'Σκέτη', en: 'No sugar' }, cubes: 0 },
  metrio: { m: 'μέτριος', f: 'μέτρια', en: 'medium sweet', label: { m: 'Μέτριος', f: 'Μέτρια', en: 'Medium' }, cubes: 1 },
  glyko: { m: 'γλυκός', f: 'γλυκιά', en: 'sweet', label: { m: 'Γλυκός', f: 'Γλυκιά', en: 'Sweet' }, cubes: 2 }
};

export const MILK = {
  none: { phrase: '', phraseEn: '', extra: 0 },
  fresh: { phrase: 'με φρέσκο γάλα', phraseEn: 'with fresh milk', extra: 0 },
  oat: { phrase: 'με γάλα βρώμης', phraseEn: 'with oat milk', extra: 0.4 },
  almond: { phrase: 'με γάλα αμυγδάλου', phraseEn: 'with almond milk', extra: 0.4 }
};

export const COOKIE = { name: 'Cookie σοκολάτα & φουντούκι', nameEn: 'Chocolate & hazelnut cookie', price: 3.0 };

export const euro = (n, lang = 'el') => (lang === 'en' ? '€' + n.toFixed(2) : n.toFixed(2).replace('.', ',') + ' €');

// ─────────────────────────────────────────────────────────────────────────────
//  ΠΑΡΑΓΓΕΛΙΕΣ: τι μπαίνει στο καλάθι από τον κατάλογο
//  «2,00 / 2,50» γίνεται δύο επιλογές (μονός / διπλός), «+0,40» δεν παραγγέλνεται μόνο του.
// ─────────────────────────────────────────────────────────────────────────────

const toNumber = (t) => parseFloat(t.trim().replace(',', '.'));
export function orderOptions(item) {
  const [, note = '', price = ''] = item;
  if (!price || price.trim().startsWith('+')) return [];
  const prices = price.split('/').map(toNumber).filter((n) => Number.isFinite(n) && n > 0);
  if (prices.length < 2) return prices.map((p) => ({ label: '', labelEn: '', price: p }));
  const single = /μονός ή διπλός/.test(note);
  const names = single ? [['Μονός', 'Single'], ['Διπλός', 'Double']] : [['Μικρό', 'Small'], ['Μεγάλο', 'Large']];
  return prices.map((p, i) => ({ label: names[i]?.[0] || '', labelEn: names[i]?.[1] || '', price: p }));
}

// the line that goes on the order: «Cookie Lotus», «Espresso · Διπλός»
export function orderLine(catId, index, variant = 0) {
  const cat = CATEGORIES.find((c) => c.id === catId);
  const item = cat?.items[index];
  if (!item) return null;
  const opt = orderOptions(item)[variant];
  if (!opt) return null;
  const [name, , , nameEn] = item;
  const cookie = catId === 'cookies' && !/^(Cookie|Brookie|Cake|Cinnamon)/i.test(name);
  return {
    key: `${catId}:${index}:${variant}`,
    name: cookie ? `Cookie ${name}` : name,
    nameEn: cookie ? `${nameEn || name} cookie` : (nameEn || name),
    detail: opt.label,
    detailEn: opt.labelEn,
    price: opt.price
  };
}
