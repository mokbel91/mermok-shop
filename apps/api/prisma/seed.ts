/* eslint-disable no-console */
/**
 * Seeds the sample catalog shown in the designs, staff users, legal/content pages,
 * FAQ and settings. Idempotent: safe to run repeatedly.
 */
import { PrismaClient, type ProductBadge } from '@prisma/client';
import * as argon2 from 'argon2';
import sharp from 'sharp';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const prisma = new PrismaClient();
type L = 'de' | 'en' | 'ar';
type T3 = Record<L, string>;

const ASSETS = join(__dirname, 'seed-assets');
const UPLOADS = join(__dirname, '..', 'uploads');

async function media(file: string, alt: T3) {
  const key = `seed/${file}`;
  const dest = join(UPLOADS, key);
  mkdirSync(join(UPLOADS, 'seed'), { recursive: true });
  if (!existsSync(dest)) copyFileSync(join(ASSETS, file), dest);
  const meta = await sharp(join(ASSETS, file)).metadata();
  const m = await prisma.media.upsert({
    where: { key },
    update: {},
    create: { key, mime: 'image/jpeg', width: meta.width ?? 0, height: meta.height ?? 0 },
  });
  for (const locale of ['de', 'en', 'ar'] as L[]) {
    await prisma.mediaTranslation.upsert({
      where: { mediaId_locale: { mediaId: m.id, locale } },
      update: { alt: alt[locale] },
      create: { mediaId: m.id, locale, alt: alt[locale] },
    });
  }
  return m;
}

// ───────────────────────── staff ─────────────────────────
async function seedStaff() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@mermok.de').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'Mermok!2026';
  const hash = await argon2.hash(password, { type: argon2.argon2id });
  const users = [
    { email, name: 'Admin', role: 'ADMIN' as const },
    { email: 'editor@mermok.de', name: 'Editor', role: 'EDITOR' as const },
    { email: 'orders@mermok.de', name: 'Order desk', role: 'ORDER_DESK' as const },
  ];
  for (const u of users) {
    await prisma.staffUser.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, passwordHash: hash },
    });
  }
}

// ───────────────────────── catalog ─────────────────────────
const CATEGORIES: Array<{ key: string; sort: number; image: string; name: T3; slug: T3 }> = [
  {
    key: 'candleholders',
    sort: 1,
    image: 'candelabra.jpg',
    name: { de: 'Kerzenhalter', en: 'Candleholders', ar: 'حوامل الشموع' },
    slug: { de: 'kerzenhalter', en: 'candleholders', ar: 'candleholders' },
  },
  {
    key: 'table-kitchen',
    sort: 2,
    image: 'napkin.jpg',
    name: { de: 'Tisch & Küche', en: 'Table & kitchen', ar: 'المائدة والمطبخ' },
    slug: { de: 'tisch-und-kueche', en: 'table-and-kitchen', ar: 'table-and-kitchen' },
  },
  {
    key: 'decor-vases',
    sort: 3,
    image: 'vase.jpg',
    name: { de: 'Deko & Vasen', en: 'Decor & vases', ar: 'الديكور والمزهريات' },
    slug: { de: 'deko-und-vasen', en: 'decor-and-vases', ar: 'decor-and-vases' },
  },
];

const MATERIAL: T3 = { de: 'Reines Kupfer (99,9 %)', en: 'Pure copper (99.9%)', ar: 'نحاس خالص (99.9%)' };
const MANUFACTURING: T3 = { de: 'Handgehämmert', en: 'Hand-hammered', ar: 'مطروق يدويًا' };
const FINISH_LABEL: Record<string, T3> = {
  natural: { de: 'Natürlicher Kupferton', en: 'Natural copper tone', ar: 'لون النحاس الطبيعي' },
  lacquered: { de: 'Lackiert (anlaufgeschützt)', en: 'Lacquered (tarnish-free)', ar: 'مطلي (مقاوم للتأكسد)' },
  antique: { de: 'Antike Patina', en: 'Antique patina', ar: 'باتينا عتيقة' },
};
const CARE: T3 = {
  de: 'Mit einem weichen, trockenen Tuch abwischen. Natürliches Kupfer entwickelt mit der Zeit eine Patina; für Glanz mit etwas Zitronensaft und Salz polieren, abspülen und sofort trocknen. Nicht in die Spülmaschine geben.',
  en: 'Wipe with a soft, dry cloth. Natural copper develops a patina over time; to restore the shine, polish with a little lemon juice and salt, rinse and dry immediately. Not dishwasher safe.',
  ar: 'امسحها بقطعة قماش ناعمة وجافة. يكتسب النحاس الطبيعي طبقة باتينا مع الوقت؛ لاستعادة اللمعان، ألمّعه بقليل من عصير الليمون والملح ثم اشطفه وجففه فورًا. لا يوضع في غسالة الصحون.',
};
const SAFETY: T3 = {
  de: 'Hersteller: Mermok Werkstatt, [ADRESSE], Kairo, Ägypten, vertrieb@mermok.de. EU-Verantwortlicher: [NAME, ADRESSE IN DER EU]. Brennende Kerzen nie unbeaufsichtigt lassen. Von Kindern fernhalten. Kerzenhalter auf eine hitzebeständige, ebene Fläche stellen.',
  en: 'Manufacturer: Mermok workshop, [ADDRESS], Cairo, Egypt, vertrieb@mermok.de. EU responsible person: [NAME, ADDRESS IN THE EU]. Never leave burning candles unattended. Keep away from children. Place on a heat-resistant, level surface.',
  ar: 'المُصنّع: ورشة مرموك، [العنوان]، القاهرة، مصر، vertrieb@mermok.de. الشخص المسؤول في الاتحاد الأوروبي: [الاسم والعنوان في الاتحاد الأوروبي]. لا تترك الشموع المشتعلة دون رقابة. يُحفظ بعيدًا عن متناول الأطفال. يوضع على سطح مستوٍ مقاوم للحرارة.',
};
const NOT_FOOD: T3 = {
  de: ' Nur zur Dekoration – nicht für den direkten Kontakt mit Lebensmitteln geeignet.',
  en: ' Decorative only – not suitable for direct contact with food.',
  ar: ' للزينة فقط – غير مناسب للتلامس المباشر مع الطعام.',
};

interface SeedProduct {
  sku: string;
  category: string;
  priceCents: number;
  compareAtCents?: number;
  stock: number;
  badge?: ProductBadge;
  featured?: boolean;
  sort: number;
  finish: 'natural' | 'lacquered' | 'antique';
  heightCm: number;
  widthCm: number;
  depthCm?: number;
  weightG: number;
  foodSafe?: boolean;
  images: string[];
  name: T3;
  slug: T3;
  subtitle: T3;
  description: T3;
  variants?: Array<{ sku: string; option: 'finish' | 'size'; delta: number; stock: number; label: T3 }>;
  daysAgo: number;
}

const PRODUCTS: SeedProduct[] = [
  {
    sku: 'MRK-CDL-001',
    category: 'candleholders',
    priceCents: 7900,
    stock: 14,
    badge: 'BESTSELLER',
    featured: true,
    sort: 1,
    finish: 'natural',
    heightCm: 35,
    widthCm: 20,
    weightG: 1450,
    images: ['candelabra.jpg', 'hero.jpg', 'p2.jpg', 'p4.jpg'],
    name: { de: 'Luxus-Kupferkandelaber', en: 'Luxury Copper Candelabra', ar: 'شمعدان نحاسي فاخر' },
    slug: { de: 'kupfer-kandelaber', en: 'copper-candelabra', ar: 'copper-candelabra' },
    subtitle: {
      de: 'Ein eleganter Blickfang für Ihren Raum',
      en: 'A statement of elegance for your space',
      ar: 'لمسة أناقة لافتة لمساحتك',
    },
    description: {
      de: 'Aus hochwertigem Kupfer von Hand gefertigt, verbindet dieser fünfarmige Kandelaber traditionelles Handwerk mit zeitlosem Design. Jeder Arm wird von Hand geformt und gelötet, daher gleicht kein Stück dem anderen. Fünf Kerzentüllen für Stabkerzen mit 2,2 cm Durchmesser, beschwerter Fuß für sicheren Stand.',
      en: 'Handcrafted from premium copper, this five-arm candelabra blends traditional craftsmanship with timeless design. Each arm is shaped and soldered by hand, so no two pieces are exactly alike. Five candle cups for standard 2.2 cm dinner candles. Weighted base for stability.',
      ar: 'صُنع يدويًا من النحاس الفاخر، ويجمع هذا الشمعدان ذو الأذرع الخمسة بين الحرفية التقليدية والتصميم الخالد. يُشكَّل كل ذراع ويُلحَم يدويًا، لذا لا تتطابق قطعتان. خمسة حوامل لشموع العشاء القياسية بقطر 2.2 سم، وقاعدة مثقلة للثبات.',
    },
    variants: [
      { sku: 'MRK-CDL-001-NAT', option: 'finish', delta: 0, stock: 8, label: { de: 'Natur', en: 'Natural', ar: 'طبيعي' } },
      { sku: 'MRK-CDL-001-LAC', option: 'finish', delta: 0, stock: 4, label: { de: 'Lackiert', en: 'Lacquered', ar: 'مطلي' } },
      { sku: 'MRK-CDL-001-ANT', option: 'finish', delta: 0, stock: 2, label: { de: 'Antik', en: 'Antique', ar: 'عتيق' } },
      { sku: 'MRK-CDL-001-35', option: 'size', delta: 0, stock: 10, label: { de: 'Klassik · 35 cm', en: 'Classic · 35 cm', ar: 'كلاسيكي · 35 سم' } },
      { sku: 'MRK-CDL-001-48', option: 'size', delta: 3000, stock: 4, label: { de: 'Grand · 48 cm', en: 'Grand · 48 cm', ar: 'كبير · 48 سم' } },
    ],
    daysAgo: 120,
  },
  {
    sku: 'MRK-CDL-002',
    category: 'candleholders',
    priceCents: 6400,
    stock: 9,
    featured: true,
    sort: 5,
    finish: 'natural',
    heightCm: 24,
    widthCm: 16,
    weightG: 980,
    images: ['candelabra.jpg', 'p3.jpg'],
    name: { de: 'Kleiner Kupferkandelaber', en: 'Petite Copper Candelabra', ar: 'شمعدان نحاسي صغير' },
    slug: { de: 'kleiner-kupfer-kandelaber', en: 'petite-copper-candelabra', ar: 'petite-copper-candelabra' },
    subtitle: { de: 'Drei Arme, gleiche Handschrift', en: 'Three arms, the same hand', ar: 'ثلاثة أذرع، بنفس اللمسة اليدوية' },
    description: {
      de: 'Die kompakte Version unseres Bestsellers mit drei Armen – ideal für kleinere Tische und Fensterbänke.',
      en: 'The compact three-arm version of our bestseller – ideal for smaller tables and window sills.',
      ar: 'النسخة المدمجة ذات الأذرع الثلاثة من الأكثر مبيعًا لدينا – مثالية للطاولات الصغيرة وحواف النوافذ.',
    },
    daysAgo: 90,
  },
  {
    sku: 'MRK-CDL-003',
    category: 'candleholders',
    priceCents: 5900,
    stock: 11,
    badge: 'HANDMADE',
    featured: true,
    sort: 2,
    finish: 'natural',
    heightCm: 28,
    widthCm: 18,
    weightG: 760,
    images: ['trio.jpg', 'p2.jpg'],
    name: { de: 'Kupfer-Kerzenleuchter Trio', en: 'Trio Copper Candlestick', ar: 'ثلاثي شمعدانات نحاسية' },
    slug: { de: 'kupfer-kerzenleuchter-trio', en: 'trio-copper-candlestick', ar: 'trio-copper-candlestick' },
    subtitle: { de: 'Drei Höhen, ein Ensemble', en: 'Three heights, one ensemble', ar: 'ثلاثة ارتفاعات، مجموعة واحدة' },
    description: {
      de: 'Drei handgehämmerte Kerzenleuchter in abgestuften Höhen, die zusammen oder einzeln wirken.',
      en: 'Three hand-hammered candlesticks in graduated heights that work together or on their own.',
      ar: 'ثلاثة شمعدانات مطروقة يدويًا بارتفاعات متدرجة، تبدو رائعة معًا أو منفردة.',
    },
    daysAgo: 100,
  },
  {
    sku: 'MRK-CDL-004',
    category: 'candleholders',
    priceCents: 4900,
    stock: 3,
    sort: 6,
    finish: 'natural',
    heightCm: 22,
    widthCm: 12,
    weightG: 520,
    images: ['trio.jpg'],
    name: { de: 'Kupfer-Kerzenleuchter Duo', en: 'Twin Copper Candlestick', ar: 'زوج شمعدانات نحاسية' },
    slug: { de: 'kupfer-kerzenleuchter-duo', en: 'twin-copper-candlestick', ar: 'twin-copper-candlestick' },
    subtitle: { de: 'Ein Paar für den gedeckten Tisch', en: 'A pair for the set table', ar: 'زوج للمائدة المُعدّة' },
    description: {
      de: 'Zwei schlanke Kerzenleuchter aus massivem Kupfer, von Hand gehämmert und poliert.',
      en: 'Two slender candlesticks in solid copper, hand-hammered and polished.',
      ar: 'شمعدانان رشيقان من النحاس الصلب، مطروقان ومصقولان يدويًا.',
    },
    daysAgo: 60,
  },
  {
    sku: 'MRK-TBL-001',
    category: 'table-kitchen',
    priceCents: 2400,
    stock: 25,
    featured: true,
    sort: 3,
    finish: 'natural',
    heightCm: 12,
    widthCm: 16,
    weightG: 310,
    images: ['napkin.jpg', 'hero.jpg'],
    name: { de: 'Kupfer-Serviettenhalter', en: 'Copper Napkin Holder', ar: 'حامل مناديل نحاسي' },
    slug: { de: 'kupfer-serviettenhalter', en: 'copper-napkin-holder', ar: 'copper-napkin-holder' },
    subtitle: { de: 'Kleines Stück, große Wirkung', en: 'A small piece with presence', ar: 'قطعة صغيرة بحضور كبير' },
    description: {
      de: 'Ein handgehämmerter Serviettenhalter, der jeden Tisch aufwertet – vom Frühstück bis zum Festessen.',
      en: 'A hand-hammered napkin holder that lifts every table – from breakfast to festive dinners.',
      ar: 'حامل مناديل مطروق يدويًا يرتقي بكل مائدة – من الفطور إلى الولائم.',
    },
    daysAgo: 110,
  },
  {
    sku: 'MRK-TBL-002',
    category: 'table-kitchen',
    priceCents: 2900,
    stock: 12,
    sort: 9,
    finish: 'lacquered',
    heightCm: 11,
    widthCm: 22,
    weightG: 380,
    images: ['napkin.jpg'],
    name: { de: 'Breiter Kupfer-Serviettenhalter', en: 'Wide Copper Napkin Holder', ar: 'حامل مناديل نحاسي عريض' },
    slug: { de: 'breiter-kupfer-serviettenhalter', en: 'wide-copper-napkin-holder', ar: 'wide-copper-napkin-holder' },
    subtitle: { de: 'Für Stoffservietten', en: 'Made for linen napkins', ar: 'مصمم للمناديل القماشية' },
    description: {
      de: 'Die breite Variante für Stoffservietten, lackiert und damit anlaufgeschützt.',
      en: 'The wide version for linen napkins, lacquered to stay tarnish-free.',
      ar: 'النسخة العريضة للمناديل القماشية، مطلية لتبقى مقاومة للتأكسد.',
    },
    daysAgo: 40,
  },
  {
    sku: 'MRK-TBL-003',
    category: 'table-kitchen',
    priceCents: 5500,
    stock: 6,
    sort: 8,
    finish: 'antique',
    heightCm: 4,
    widthCm: 38,
    depthCm: 26,
    weightG: 900,
    foodSafe: false,
    images: ['hero.jpg', 'p3.jpg'],
    name: { de: 'Kupfer-Serviertablett', en: 'Copper Serving Tray', ar: 'صينية تقديم نحاسية' },
    slug: { de: 'kupfer-serviertablett', en: 'copper-serving-tray', ar: 'copper-serving-tray' },
    subtitle: { de: 'Mit antiker Patina', en: 'With an antique patina', ar: 'بلمسة باتينا عتيقة' },
    description: {
      de: 'Ein rechteckiges Tablett mit gehämmertem Rand für Gläser, Karaffen und Kerzen.',
      en: 'A rectangular tray with a hammered rim for glasses, carafes and candles.',
      ar: 'صينية مستطيلة بحافة مطروقة للأكواب والدوارق والشموع.',
    },
    daysAgo: 30,
  },
  {
    sku: 'MRK-DEC-001',
    category: 'decor-vases',
    priceCents: 4500,
    stock: 10,
    badge: 'NEW',
    featured: true,
    sort: 4,
    finish: 'natural',
    heightCm: 30,
    widthCm: 14,
    weightG: 820,
    images: ['vase.jpg', 'p4.jpg'],
    name: { de: 'Gehämmerte Kupfervase', en: 'Hammered Copper Vase', ar: 'مزهرية نحاسية مطروقة' },
    slug: { de: 'gehaemmerte-kupfervase', en: 'hammered-copper-vase', ar: 'hammered-copper-vase' },
    subtitle: { de: 'Für Olivenzweige und Trockenblumen', en: 'For olive branches and dried flowers', ar: 'لأغصان الزيتون والزهور المجففة' },
    description: {
      de: 'Eine schlanke Vase mit lebendiger Hammerschlag-Oberfläche. Innen verzinnt und wasserdicht.',
      en: 'A slender vase with a lively hammered surface. Tin-lined and watertight inside.',
      ar: 'مزهرية رشيقة بسطح مطروق نابض بالحياة. مبطنة بالقصدير ومحكمة ضد الماء من الداخل.',
    },
    daysAgo: 10,
  },
  {
    sku: 'MRK-DEC-002',
    category: 'decor-vases',
    priceCents: 6900,
    stock: 5,
    sort: 7,
    finish: 'lacquered',
    heightCm: 42,
    widthCm: 18,
    weightG: 1250,
    images: ['vase.jpg'],
    name: { de: 'Hohe Kupfervase', en: 'Tall Hammered Copper Vase', ar: 'مزهرية نحاسية طويلة' },
    slug: { de: 'hohe-kupfervase', en: 'tall-hammered-copper-vase', ar: 'tall-hammered-copper-vase' },
    subtitle: { de: 'Ein Solitär für den Boden', en: 'A floor-standing statement', ar: 'قطعة مميزة توضع على الأرض' },
    description: {
      de: 'Die große Schwester unserer Kupfervase, lackiert für dauerhaften Glanz.',
      en: 'The big sister of our copper vase, lacquered for lasting shine.',
      ar: 'الأخت الكبرى لمزهريتنا النحاسية، مطلية لتحافظ على لمعانها.',
    },
    daysAgo: 20,
  },
  {
    sku: 'MRK-CDL-005',
    category: 'candleholders',
    priceCents: 3400,
    stock: 18,
    sort: 10,
    finish: 'antique',
    heightCm: 8,
    widthCm: 8,
    weightG: 450,
    images: ['p4.jpg', 'candelabra.jpg'],
    name: { de: 'Teelichthalter-Set aus Kupfer', en: 'Copper Tealight Holder Set', ar: 'طقم حوامل شموع صغيرة نحاسية' },
    slug: { de: 'kupfer-teelichthalter-set', en: 'copper-tealight-holder-set', ar: 'copper-tealight-holder-set' },
    subtitle: { de: 'Drei Stück, warmes Licht', en: 'Set of three, warm light', ar: 'ثلاث قطع، ضوء دافئ' },
    description: {
      de: 'Drei Teelichthalter mit antiker Patina und durchbrochenem Muster.',
      en: 'Three tealight holders with an antique patina and pierced pattern.',
      ar: 'ثلاثة حوامل للشموع الصغيرة بباتينا عتيقة ونقش مُفرّغ.',
    },
    daysAgo: 50,
  },
  {
    sku: 'MRK-DEC-003',
    category: 'decor-vases',
    priceCents: 2900,
    stock: 20,
    sort: 11,
    finish: 'natural',
    heightCm: 16,
    widthCm: 8,
    weightG: 290,
    images: ['vase.jpg'],
    name: { de: 'Kleine Kupfer-Knospenvase', en: 'Copper Bud Vase', ar: 'مزهرية نحاسية صغيرة' },
    slug: { de: 'kupfer-knospenvase', en: 'copper-bud-vase', ar: 'copper-bud-vase' },
    subtitle: { de: 'Für eine einzelne Blüte', en: 'For a single stem', ar: 'لزهرة واحدة' },
    description: {
      de: 'Eine kleine Vase für eine einzelne Blüte – ein schönes Mitbringsel.',
      en: 'A small vase for a single stem – a lovely gift.',
      ar: 'مزهرية صغيرة لزهرة واحدة – هدية جميلة.',
    },
    daysAgo: 5,
  },
  {
    sku: 'MRK-CDL-006',
    category: 'candleholders',
    priceCents: 3900,
    stock: 0,
    sort: 12,
    finish: 'lacquered',
    heightCm: 4,
    widthCm: 18,
    weightG: 410,
    images: ['p3.jpg'],
    name: { de: 'Kupfer-Kerzenteller', en: 'Copper Pillar Candle Plate', ar: 'صحن شموع نحاسي' },
    slug: { de: 'kupfer-kerzenteller', en: 'copper-pillar-candle-plate', ar: 'copper-pillar-candle-plate' },
    subtitle: { de: 'Für Stumpenkerzen', en: 'For pillar candles', ar: 'للشموع العمودية' },
    description: {
      de: 'Ein runder Teller mit gehämmertem Rand für Stumpenkerzen bis 10 cm Durchmesser.',
      en: 'A round plate with a hammered rim for pillar candles up to 10 cm wide.',
      ar: 'صحن دائري بحافة مطروقة للشموع العمودية حتى قطر 10 سم.',
    },
    daysAgo: 70,
  },
];

async function seedCatalog() {
  const catIds: Record<string, string> = {};
  for (const c of CATEGORIES) {
    const img = await media(c.image, { de: c.name.de, en: c.name.en, ar: c.name.ar });
    const cat = await prisma.category.upsert({
      where: { key: c.key },
      update: { sort: c.sort, imageId: img.id },
      create: { key: c.key, sort: c.sort, imageId: img.id },
    });
    catIds[c.key] = cat.id;
    for (const locale of ['de', 'en', 'ar'] as L[]) {
      await prisma.categoryTranslation.upsert({
        where: { categoryId_locale: { categoryId: cat.id, locale } },
        update: { name: c.name[locale], slug: c.slug[locale] },
        create: { categoryId: cat.id, locale, name: c.name[locale], slug: c.slug[locale] },
      });
    }
  }

  for (const p of PRODUCTS) {
    const data = {
      priceCents: p.priceCents,
      compareAtCents: p.compareAtCents ?? null,
      stock: p.stock,
      status: 'PUBLISHED' as const,
      badge: p.badge ?? null,
      featured: !!p.featured,
      sort: p.sort,
      finish: p.finish,
      heightCm: p.heightCm,
      widthCm: p.widthCm,
      depthCm: p.depthCm ?? null,
      weightG: p.weightG,
      foodSafe: !!p.foodSafe,
      categoryId: catIds[p.category],
      publishedAt: new Date(),
      createdAt: new Date(Date.now() - p.daysAgo * 86_400_000),
    };
    const product = await prisma.product.upsert({
      where: { sku: p.sku },
      update: data,
      create: { sku: p.sku, ...data },
    });
    const isDecorOnly = p.category === 'table-kitchen' && !p.foodSafe;
    for (const locale of ['de', 'en', 'ar'] as L[]) {
      const tr = {
        name: p.name[locale],
        slug: p.slug[locale],
        subtitle: p.subtitle[locale],
        description: p.description[locale],
        material: MATERIAL[locale],
        manufacturing: MANUFACTURING[locale],
        finishLabel: FINISH_LABEL[p.finish][locale],
        care: CARE[locale],
        safetyInfo: SAFETY[locale] + (isDecorOnly ? NOT_FOOD[locale] : ''),
        seoTitle: `${p.name[locale]} | Mermok`,
        seoDescription: p.description[locale].slice(0, 155),
      };
      await prisma.productTranslation.upsert({
        where: { productId_locale: { productId: product.id, locale } },
        update: tr,
        create: { productId: product.id, locale, ...tr },
      });
    }
    for (const [i, file] of p.images.entries()) {
      const m = await media(file, p.name);
      await prisma.productImage.upsert({
        where: { productId_mediaId: { productId: product.id, mediaId: m.id } },
        update: { sort: i },
        create: { productId: product.id, mediaId: m.id, sort: i },
      });
    }
    for (const [i, v] of (p.variants ?? []).entries()) {
      const variant = await prisma.variant.upsert({
        where: { sku: v.sku },
        update: { option: v.option, priceDeltaCents: v.delta, stock: v.stock, sort: i },
        create: { productId: product.id, sku: v.sku, option: v.option, priceDeltaCents: v.delta, stock: v.stock, sort: i },
      });
      for (const locale of ['de', 'en', 'ar'] as L[]) {
        await prisma.variantTranslation.upsert({
          where: { variantId_locale: { variantId: variant.id, locale } },
          update: { label: v.label[locale] },
          create: { variantId: variant.id, locale, label: v.label[locale] },
        });
      }
    }
  }
}

// ───────────────────────── content ─────────────────────────
const LEGAL_NOTE: T3 = {
  de: '> Platzhaltertext – vor dem Livegang durch eine:n Fachanwält:in für E-Commerce oder einen Rechtstexte-Dienst prüfen und ersetzen lassen.',
  en: '> Placeholder text – to be reviewed and replaced by a German e-commerce lawyer or legal-text service before launch.',
  ar: '> نص مؤقت – يجب مراجعته واستبداله من قِبل محامٍ متخصص في التجارة الإلكترونية في ألمانيا قبل الإطلاق.',
};

const PAGES: Array<{ key: string; title: T3; slug: T3; body: T3; blocks?: Record<L, unknown> }> = [
  {
    key: 'home',
    title: { de: 'Startseite', en: 'Home', ar: 'الرئيسية' },
    slug: { de: 'start', en: 'home', ar: 'home' },
    body: { de: '', en: '', ar: '' },
    blocks: {
      de: {
        announcement: 'Kostenloser Versand in Deutschland ab 100 € · Handgefertigt in kleinen Serien',
        heroEyebrow: 'Handgefertigt in Ägypten · Seit 1987',
        heroTitle: 'Ägyptisches Handwerk trifft modernes Wohnen',
        heroTagline: 'Herkunft. Design. Eleganz.',
        heroText: 'Orientalische Deko & Handwerk aus Ägypten: Vasen, goldene Akzente, Kupfer- und Messingwaren, Kerzenständer und Teesets – direkt aus Ägypten zu Ihnen nach Hause.',
      },
      en: {
        announcement: 'Free shipping in Germany on orders over €100 · Handmade in small batches',
        heroEyebrow: 'Handmade in Egypt · Since 1987',
        heroTitle: 'Egyptian craft meets modern living',
        heroTagline: 'Heritage. Design. Elegance.',
        heroText: 'Oriental décor & handcrafts from Egypt: vases, golden accents, copper and brass ware, candle holders and tea sets — straight from Egypt to your home.',
      },
      ar: {
        announcement: 'شحن مجاني داخل ألمانيا للطلبات فوق 100 € · مصنوع يدويًا بكميات صغيرة',
        heroEyebrow: 'صُنع يدويًا في مصر · منذ 1987',
        heroTitle: 'الحِرفة المصرية تلتقي بالسكن العصري',
        heroTagline: 'تراث. تصميم. أناقة.',
        heroText: 'ديكور شرقي وحِرف يدوية من مصر: مزهريات ولمسات ذهبية وأوانٍ من النحاس الأحمر والأصفر وشمعدانات وأطقم شاي — من مصر مباشرة إلى بيتك.',
      },
    },
  },
  {
    key: 'impressum',
    title: { de: 'Impressum', en: 'Imprint', ar: 'بيانات الناشر' },
    slug: { de: 'impressum', en: 'imprint', ar: 'imprint' },
    body: {
      de: `${LEGAL_NOTE.de}\n\n## Angaben gemäß § 5 DDG\n\n[FIRMENNAME, RECHTSFORM]\n[STRASSE HAUSNUMMER]\n[PLZ ORT]\nDeutschland\n\n**Vertreten durch:** [GESCHÄFTSFÜHRER:IN]\n\n## Kontakt\n\nTelefon: +49 30 [NUMMER]\nE-Mail: vertrieb@mermok.de\n\n## Registereintrag\n\nRegistergericht: [AMTSGERICHT]\nRegisternummer: [HRB …]\n\n## Umsatzsteuer-ID\n\nUmsatzsteuer-Identifikationsnummer gemäß § 27a UStG: [DE …]\n\n## Verbraucherstreitbeilegung\n\nWir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.`,
      en: `${LEGAL_NOTE.en}\n\n## Information according to § 5 DDG\n\n[COMPANY NAME, LEGAL FORM]\n[STREET NUMBER]\n[POSTCODE CITY]\nGermany\n\n**Represented by:** [MANAGING DIRECTOR]\n\n## Contact\n\nPhone: +49 30 [NUMBER]\nEmail: vertrieb@mermok.de\n\n## Register entry\n\nRegister court: [LOCAL COURT]\nRegister number: [HRB …]\n\n## VAT ID\n\nVAT identification number according to § 27a UStG: [DE …]`,
      ar: `${LEGAL_NOTE.ar}\n\n## البيانات وفقًا للمادة 5 من DDG\n\n[اسم الشركة، الشكل القانوني]\n[الشارع ورقم المبنى]\n[الرمز البريدي والمدينة]\nألمانيا\n\n**الممثل القانوني:** [المدير التنفيذي]\n\n## التواصل\n\nالهاتف: +49 30 [الرقم]\nالبريد الإلكتروني: vertrieb@mermok.de`,
    },
  },
  {
    key: 'datenschutz',
    title: { de: 'Datenschutzerklärung', en: 'Privacy policy', ar: 'سياسة الخصوصية' },
    slug: { de: 'datenschutz', en: 'privacy', ar: 'privacy' },
    body: {
      de: `${LEGAL_NOTE.de}\n\n## 1. Verantwortlicher\n\n[FIRMENNAME], [ADRESSE], vertrieb@mermok.de\n\n## 2. Hosting\n\nDiese Website wird in der EU (Region Frankfurt) gehostet. Schriften werden lokal ausgeliefert; es werden keine Daten an Google Fonts übertragen.\n\n## 3. Bestellanfragen und Kundenkonto\n\nWir verarbeiten Ihre Angaben zur Abwicklung Ihrer Bestellanfrage (Art. 6 Abs. 1 lit. b DSGVO).\n\n## 4. Cookies und Einwilligung\n\nNicht notwendige Cookies setzen wir nur mit Ihrer Einwilligung (§ 25 TDDDG). Sie können Ihre Einwilligung jederzeit über „Cookie-Einstellungen“ widerrufen.\n\n## 5. Ihre Rechte\n\nAuskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch. Ihr Kundenkonto können Sie jederzeit selbst löschen.`,
      en: `${LEGAL_NOTE.en}\n\n## 1. Controller\n\n[COMPANY NAME], [ADDRESS], vertrieb@mermok.de\n\n## 2. Hosting\n\nThis website is hosted in the EU (Frankfurt region). Fonts are served locally; no data is sent to Google Fonts.\n\n## 3. Order requests and customer account\n\nWe process your details to handle your order request (Art. 6(1)(b) GDPR).\n\n## 4. Cookies and consent\n\nWe only set non-essential cookies with your consent (§ 25 TDDDG). You can withdraw consent at any time via “Cookie settings”.\n\n## 5. Your rights\n\nAccess, rectification, erasure, restriction, portability and objection. You can delete your customer account yourself at any time.`,
      ar: `${LEGAL_NOTE.ar}\n\n## 1. الجهة المسؤولة\n\n[اسم الشركة]، [العنوان]، vertrieb@mermok.de\n\n## 2. الاستضافة\n\nيُستضاف هذا الموقع داخل الاتحاد الأوروبي (منطقة فرانكفورت). تُقدَّم الخطوط محليًا ولا تُرسل أي بيانات إلى Google Fonts.\n\n## 3. ملفات تعريف الارتباط والموافقة\n\nلا نستخدم ملفات تعريف الارتباط غير الضرورية إلا بموافقتك، ويمكنك سحب موافقتك في أي وقت عبر «إعدادات ملفات تعريف الارتباط».\n\n## 4. حقوقك\n\nالاطلاع والتصحيح والحذف والتقييد ونقل البيانات والاعتراض. يمكنك حذف حسابك بنفسك في أي وقت.`,
    },
  },
  {
    key: 'agb',
    title: { de: 'Allgemeine Geschäftsbedingungen', en: 'Terms and conditions', ar: 'الشروط والأحكام' },
    slug: { de: 'agb', en: 'terms', ar: 'terms' },
    body: {
      de: `${LEGAL_NOTE.de}\n\n## § 1 Geltungsbereich\n\nDiese AGB gelten für alle Bestellungen über mermok.de.\n\n## § 2 Vertragsschluss\n\nDie Darstellung der Produkte stellt kein verbindliches Angebot dar. Mit dem Button „Bestellanfrage senden“ geben Sie eine unverbindliche Anfrage ab. Ein Vertrag kommt erst zustande, wenn wir Ihre Anfrage per E-Mail bestätigen und Sie die Zahlung leisten.\n\n## § 3 Preise und Versand\n\nAlle Preise enthalten die gesetzliche Mehrwertsteuer, zzgl. Versandkosten.\n\n## § 4 Zahlung\n\nVorkasse per Banküberweisung.\n\n## § 5 Widerrufsrecht\n\nVerbraucher:innen steht ein Widerrufsrecht nach Maßgabe der Widerrufsbelehrung zu.`,
      en: `${LEGAL_NOTE.en}\n\n## § 1 Scope\n\nThese terms apply to all orders placed via mermok.de.\n\n## § 2 Conclusion of contract\n\nProducts shown do not constitute a binding offer. By clicking “Send order request” you submit a non-binding request. A contract is concluded only when we confirm your request by email and you complete payment.\n\n## § 3 Prices and shipping\n\nAll prices include statutory VAT, plus shipping.\n\n## § 4 Payment\n\nPrepayment by bank transfer.\n\n## § 5 Right of withdrawal\n\nConsumers have a right of withdrawal as set out in the cancellation policy.`,
      ar: `${LEGAL_NOTE.ar}\n\n## § 1 النطاق\n\nتسري هذه الشروط على جميع الطلبات عبر mermok.de.\n\n## § 2 إبرام العقد\n\nعرض المنتجات لا يُعد عرضًا ملزمًا. بالضغط على «إرسال طلب الشراء» تقدّم طلبًا غير ملزم، ولا يُبرم العقد إلا بعد تأكيدنا عبر البريد الإلكتروني وإتمامك للدفع.\n\n## § 3 الأسعار والشحن\n\nجميع الأسعار شاملة ضريبة القيمة المضافة، غير شاملة الشحن.`,
    },
  },
  {
    key: 'widerrufsbelehrung',
    title: { de: 'Widerrufsbelehrung', en: 'Cancellation policy', ar: 'سياسة الإلغاء' },
    slug: { de: 'widerrufsbelehrung', en: 'cancellation-policy', ar: 'cancellation-policy' },
    body: {
      de: `${LEGAL_NOTE.de}\n\n## Widerrufsrecht\n\nSie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag, an dem Sie die Waren in Besitz genommen haben.\n\nUm Ihr Widerrufsrecht auszuüben, nutzen Sie die Schaltfläche **„Vertrag widerrufen“** auf unserer Website oder informieren Sie uns mittels einer eindeutigen Erklärung (z. B. E-Mail an vertrieb@mermok.de).\n\n## Folgen des Widerrufs\n\nWenn Sie diesen Vertrag widerrufen, zahlen wir Ihnen alle Zahlungen unverzüglich und spätestens binnen vierzehn Tagen zurück.\n\n## Muster-Widerrufsformular\n\nAn [FIRMENNAME, ADRESSE, E-MAIL]: Hiermit widerrufe(n) ich/wir den von mir/uns abgeschlossenen Vertrag über den Kauf der folgenden Waren: … Bestellt am … / erhalten am … Name, Anschrift, Datum.`,
      en: `${LEGAL_NOTE.en}\n\n## Right of withdrawal\n\nYou have the right to withdraw from this contract within fourteen days without giving any reason. The withdrawal period is fourteen days from the day you take possession of the goods.\n\nTo exercise your right of withdrawal, use the **“Withdraw from contract”** button on our website or inform us by a clear statement (e.g. email to vertrieb@mermok.de).\n\n## Effects of withdrawal\n\nIf you withdraw from this contract, we will reimburse all payments without undue delay and no later than fourteen days.`,
      ar: `${LEGAL_NOTE.ar}\n\n## حق الإلغاء\n\nيحق لك إلغاء هذا العقد خلال أربعة عشر يومًا دون إبداء أسباب، تبدأ من يوم استلامك للبضاعة.\n\nلممارسة حق الإلغاء استخدم زر **«إلغاء العقد»** على موقعنا أو أبلغنا ببيان واضح (مثل بريد إلكتروني إلى vertrieb@mermok.de).\n\n## آثار الإلغاء\n\nفي حال الإلغاء نرد إليك جميع المدفوعات دون تأخير وفي موعد أقصاه أربعة عشر يومًا.`,
    },
  },
  {
    key: 'versand',
    title: { de: 'Versand & Zahlung', en: 'Shipping & payment', ar: 'الشحن والدفع' },
    slug: { de: 'versand', en: 'shipping', ar: 'shipping' },
    body: {
      de: `## Versand innerhalb Deutschlands\n\n| Versandart | Preis | Lieferzeit |\n| --- | --- | --- |\n| DHL Standard | 4,90 € (ab 100 € kostenlos) | 2–4 Werktage |\n| DHL Express | 12,90 € | 1–2 Werktage |\n\nDie Lieferzeit beginnt mit dem Zahlungseingang. Alle Sendungen sind versichert und plastikfrei verpackt.\n\n## Zahlung per Banküberweisung (Vorkasse)\n\n1. Sie senden Ihre Bestellung über den Shop ab.\n2. Sie erhalten eine E-Mail mit dem Betrag, unserer Bankverbindung und Ihrer Bestellnummer.\n3. Sie überweisen den Betrag und geben Ihre Bestellnummer als Verwendungszweck an.\n4. Sobald die Zahlung eingegangen ist, versenden wir Ihre Bestellung.\n\nZahlungen per Karte, PayPal oder Apple Pay bieten wir derzeit nicht an.\n\n## Rückgabe\n\nSie können den Kauf innerhalb von 14 Tagen nach Erhalt widerrufen. Die Rücksendung ist für Sie kostenlos – wir senden Ihnen dafür ein Rücksendeetikett.`,
      en: `## Shipping within Germany\n\n| Method | Price | Delivery time |\n| --- | --- | --- |\n| DHL Standard | €4.90 (free from €100) | 2–4 business days |\n| DHL Express | €12.90 | 1–2 business days |\n\nThe delivery time starts once your payment has arrived. All parcels are insured and packed plastic-free.\n\n## Payment by bank transfer (prepayment)\n\n1. You place your order in the shop.\n2. You receive an email with the amount, our bank details and your order number.\n3. You transfer the amount using your order number as the payment reference.\n4. As soon as the payment has arrived, we ship your order.\n\nWe do not currently accept card, PayPal or Apple Pay payments.\n\n## Returns\n\nYou can withdraw from your purchase within 14 days of receipt. Return shipping is free for you – we send you a return label.`,
      ar: `## الشحن داخل ألمانيا\n\n| طريقة الشحن | السعر | مدة التوصيل |\n| --- | --- | --- |\n| DHL قياسي | 4,90 € (مجاني من 100 €) | 2–4 أيام عمل |\n| DHL سريع | 12,90 € | 1–2 يوم عمل |\n\nتبدأ مدة التوصيل من وصول المبلغ. جميع الشحنات مؤمّنة ومغلّفة دون بلاستيك.\n\n## الدفع بالتحويل البنكي (دفع مسبق)\n\n1. ترسل طلبك من المتجر.\n2. تصلك رسالة بها المبلغ وبيانات حسابنا البنكي ورقم طلبك.\n3. تحوّل المبلغ وتكتب رقم الطلب في خانة سبب التحويل.\n4. بمجرد وصول المبلغ نشحن طلبك.\n\nلا نقبل حاليًا الدفع بالبطاقة أو PayPal أو Apple Pay.\n\n## الإرجاع\n\nيمكنك إلغاء الشراء خلال 14 يومًا من الاستلام. الإرجاع مجاني لك، وسنرسل لك ملصق الإرجاع.`,
    },
  },
  {
    key: 'barrierefreiheit',
    title: { de: 'Erklärung zur Barrierefreiheit', en: 'Accessibility statement', ar: 'بيان إمكانية الوصول' },
    slug: { de: 'barrierefreiheit', en: 'accessibility', ar: 'accessibility' },
    body: {
      de: 'Wir gestalten mermok.de nach WCAG 2.2 AA (BFSG). Wenn Sie auf Barrieren stoßen, schreiben Sie uns an vertrieb@mermok.de – wir antworten innerhalb eines Werktags.',
      en: 'We build mermok.de to WCAG 2.2 AA (BFSG). If you encounter a barrier, write to vertrieb@mermok.de – we reply within one business day.',
      ar: 'نبني موقع mermok.de وفق معيار WCAG 2.2 AA. إذا واجهت أي عائق، راسلنا على vertrieb@mermok.de وسنرد خلال يوم عمل واحد.',
    },
  },
  {
    key: 'pflege',
    title: { de: 'Kupfer-Pflegeanleitung', en: 'Copper care guide', ar: 'دليل العناية بالنحاس' },
    slug: { de: 'kupfer-pflege', en: 'copper-care', ar: 'copper-care' },
    body: { de: CARE.de, en: CARE.en, ar: CARE.ar },
  },
];

const FAQ: Array<{ category: string; q: T3; a: T3 }> = [
  {
    category: 'shipping',
    q: { de: 'Wie lange dauert der Versand?', en: 'How long does delivery take?', ar: 'كم يستغرق التوصيل؟' },
    a: {
      de: 'Mit DHL Standard 2–4 Werktage, mit DHL Express 1–2 Werktage innerhalb Deutschlands.',
      en: 'DHL Standard takes 2–4 business days, DHL Express 1–2 business days within Germany.',
      ar: 'يستغرق DHL القياسي من 3 إلى 5 أيام عمل، و DHL السريع من 1 إلى 2 يوم عمل داخل ألمانيا.',
    },
  },
  {
    category: 'shipping',
    q: { de: 'Ab wann ist der Versand kostenlos?', en: 'When is shipping free?', ar: 'متى يكون الشحن مجانيًا؟' },
    a: { de: 'Ab einem Bestellwert von 100 €.', en: 'From an order value of €100.', ar: 'عند تجاوز قيمة الطلب 100 €.' },
  },
  {
    category: 'returns',
    q: { de: 'Wie kann ich einen Vertrag widerrufen?', en: 'How do I withdraw from a contract?', ar: 'كيف يمكنني إلغاء العقد؟' },
    a: {
      de: 'Über „Vertrag widerrufen“ im Footer oder in Ihrem Konto. Sie erhalten sofort eine Eingangsbestätigung per E-Mail.',
      en: 'Via “Withdraw from contract” in the footer or in your account. You receive an instant confirmation by email.',
      ar: 'عبر «إلغاء العقد» في أسفل الصفحة أو في حسابك، وستصلك فورًا رسالة تأكيد بالبريد الإلكتروني.',
    },
  },
  {
    category: 'care',
    q: { de: 'Läuft Kupfer an?', en: 'Does copper tarnish?', ar: 'هل يتأكسد النحاس؟' },
    a: {
      de: 'Natürliches Kupfer entwickelt eine Patina. Wer dauerhaften Glanz möchte, wählt die lackierte Ausführung.',
      en: 'Natural copper develops a patina. For lasting shine choose the lacquered finish.',
      ar: 'يكتسب النحاس الطبيعي طبقة باتينا. لمن يرغب في لمعان دائم، يمكنه اختيار التشطيب المطلي.',
    },
  },
  {
    category: 'care',
    q: { de: 'Darf Kupfer mit Lebensmitteln in Kontakt kommen?', en: 'Can copper touch food?', ar: 'هل يمكن أن يلامس النحاس الطعام؟' },
    a: {
      de: 'Nur Artikel mit dem Hinweis „lebensmittelecht“. Alle anderen Stücke sind dekorativ.',
      en: 'Only items marked “food-safe”. All other pieces are decorative.',
      ar: 'فقط المنتجات المعلّمة بأنها «آمنة للطعام». جميع القطع الأخرى للزينة.',
    },
  },
  {
    category: 'custom',
    q: { de: 'Fertigen Sie Sondergrößen oder Gravuren?', en: 'Do you make custom sizes or engravings?', ar: 'هل تصنعون مقاسات خاصة أو نقوشًا؟' },
    a: {
      de: 'Ja, in 3–4 Wochen. Senden Sie uns eine Anfrage über das Kontaktformular.',
      en: 'Yes, within 3–4 weeks. Send us a request via the contact form.',
      ar: 'نعم، خلال 3 إلى 4 أسابيع. أرسل إلينا طلبًا عبر نموذج التواصل.',
    },
  },
  {
    category: 'custom',
    q: { de: 'Beliefern Sie Hotels und Restaurants?', en: 'Do you supply hotels and restaurants?', ar: 'هل تورّدون للفنادق والمطاعم؟' },
    a: {
      de: 'Ja. Wählen Sie im Kontaktformular das Thema „B2B“ – wir erstellen ein individuelles Angebot.',
      en: 'Yes. Choose the topic “B2B” in the contact form and we will prepare a quote.',
      ar: 'نعم. اختر موضوع «B2B» في نموذج التواصل وسنعدّ لك عرض سعر.',
    },
  },
];

async function seedContent() {
  for (const p of PAGES) {
    const page = await prisma.page.upsert({ where: { key: p.key }, update: {}, create: { key: p.key } });
    for (const locale of ['de', 'en', 'ar'] as L[]) {
      const tr = {
        title: p.title[locale],
        slug: p.slug[locale],
        body: p.body[locale],
        blocks: (p.blocks?.[locale] as object | undefined) ?? undefined,
        seoTitle: `${p.title[locale]} | Mermok`,
      };
      await prisma.pageTranslation.upsert({
        where: { pageId_locale: { pageId: page.id, locale } },
        update: tr,
        create: { pageId: page.id, locale, ...tr },
      });
    }
  }

  if ((await prisma.faqItem.count()) === 0) {
    for (const [i, f] of FAQ.entries()) {
      await prisma.faqItem.create({
        data: {
          category: f.category,
          sort: i,
          translations: {
            create: (['de', 'en', 'ar'] as L[]).map((locale) => ({
              locale,
              question: f.q[locale],
              answer: f.a[locale],
            })),
          },
        },
      });
    }
  }

  const settings: Record<string, unknown> = {
    freeShippingThresholdCents: 10000,
    shippingStandardCents: 490,
    shippingExpressCents: 1290,
    giftWrapCents: 490,
    vatRate: 0.19,
    contactEmail: 'vertrieb@mermok.de',
    contactPhone: '+49 30 [YOUR NUMBER]',
    workshopAddress: 'Cairo, Egypt',
    legalEntity: '[COMPANY NAME, LEGAL FORM]',
    bankDetails: 'Kontoinhaber: [NAME]\nIBAN: [DE00 0000 0000 0000 0000 00]\nBIC: [BIC]',
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value: value as object } });
  }
}

async function main() {
  await seedStaff();
  await seedCatalog();
  await seedContent();
  const [products, categories, pages] = await Promise.all([
    prisma.product.count(),
    prisma.category.count(),
    prisma.page.count(),
  ]);
  console.log(`Seeded ${products} products, ${categories} categories, ${pages} pages.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
