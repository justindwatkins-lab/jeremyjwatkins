// =====================================================================
//  EVERYTHING JEREMY NEEDS TO FILL IN LIVES IN THIS ONE FILE.
//  Items marked TODO are placeholders for now.
// =====================================================================
export const site = {
  name: 'Jeremy J. Watkins',
  bookTitle: 'Proverbial Apologetics',
  bookSubtitle: 'A Martial Method for Engaging Culture',
  tagline: 'Equipping Christians and families to stand firm in biblical wisdom—without retreating from the culture.',

  // Email addresses (they start working once jeremyjwatkins.com has email set up)
  contactEmail: 'info@jeremyjwatkins.com',  // shown on the site and where contact messages are sent
  newsletterFrom: 'Jeremy J. Watkins <jeremy@jeremyjwatkins.com>', // must be on a domain verified in Resend
  replyTo: 'jeremy@jeremyjwatkins.com',

  // Amazon listing. The site sends visitors through /go/amazon so clicks can be counted in Admin.
  amazonUrl: 'https://a.co/d/07L8tCWw',

  // TODO: drop the real files into /public/downloads/ and keep these names (or change them here)
  chapterOnePdf: '/downloads/chapter-1.pdf',
  studySheetPdf: '/downloads/mat-reflections-study-sheet.pdf',

  // Required by law in every marketing email (shown at the bottom of newsletters). TODO: real mailing address
  mailingAddress: '[Mailing address to be added]',

  academyName: 'Watkins Wrecking Crew Martial Arts',
  academyUrl: 'https://WatkinsWreckingCrew.com',
  academyLocation: 'Arlington, Texas',
  year: 2026,
};

export const categories = [
  { slug: 'kihon', label: 'Kihon: Biblical Wisdom' },
  { slug: 'kata', label: 'Kata: Cultural Discernment' },
  { slug: 'kumite', label: 'Kumite: Conversations' },
  { slug: 'on-the-mat', label: 'On the Mat' },
] as const;

export const categoryShort: Record<string, string> = {
  kihon: 'Kihon',
  kata: 'Kata',
  kumite: 'Kumite',
  'on-the-mat': 'On the Mat',
};

export const nav = [
  { href: '/', label: 'Home' },
  { href: '/book', label: 'The Book' },
  { href: '/articles', label: 'Articles' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];
