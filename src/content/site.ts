/**
 * The GIV Office's details, in one place so every page stays the same. Taken from the office's own website,
 * https://giv.knust.edu.gh (About, Contact and Resources pages), on 2 December 2026. Keep the wording as it is there;
 * update this file when the office's website changes. This is a COPY of pwd-frontend/src/content/site.ts (change that first).
 */
export const giv = {
  name: 'Gender Inclusion and Vulnerability Office',
  short: 'GIV Office',
  phone: '+233 24 482 2969',
  email: 'giv.knust@gmail.com',
  location: 'Library Mall, Main Campus, KNUST, Kumasi',
  hours: 'Monday to Friday, 8:00 am to 5:00 pm',
  responseTime: 'The office aims to reply within about 24 hours.',
  website: 'https://giv.knust.edu.gh',
  head: { name: 'Prof. Mrs Mercy Badu', title: 'Head of the GIV Office' },
  intro:
    'The Gender Inclusion and Vulnerability (GIV) Office provides a central point of accountability for gender equity, disability inclusion, and the protection of vulnerable groups across KNUST. It is dedicated to removing barriers and ensuring every member can participate fully in university life.',
  mission: 'Create an all-inclusive environment for quality education.',
  vision: 'Ensure gender equity, inclusivity and provide access for the vulnerable in the university, in Ghana and Africa.',
  social: [
    { label: 'Instagram', handle: '@givknust', url: 'https://www.instagram.com/givknust' },
    { label: 'X', handle: '@givknust', url: 'https://x.com/givknust' },
  ],
};

/** What the office is there to do: its four mandates, as the office states them. */
export const givServices = [
  {
    title: 'Centralise accountability and reporting',
    body: 'Ensure a coherent, transparent response on gender, disability and other vulnerability issues across the University.',
  },
  {
    title: 'Align with national policy',
    body: "Align university initiatives with Ghana's National Gender Policy and relevant legislative frameworks to ensure compliance and global best practice.",
  },
  {
    title: 'Provide a safe space and support',
    body: "Provide a safe space and support for victims of discrimination or harassment, ensuring confidential handling of cases consistent with KNUST's policies.",
  },
  {
    title: 'Coordinate interventions',
    body: 'Coordinate interventions and awareness programmes to promote equity, diversity and inclusion, and remove structural barriers that impede students and staff with disabilities.',
  },
];

/** The office's core values, as it states them. */
export const givPrinciples = [
  { title: 'Equity and inclusion', body: 'Creating an all-inclusive environment for quality education without barriers.' },
  { title: 'Respect and dignity', body: 'Treating every member with the highest regard and valuing their unique experiences.' },
  { title: 'Accountability and integrity', body: 'Maintaining transparency and upholding ethical standards in all operations.' },
  { title: 'Confidentiality and protection', body: 'Providing a safe space and ensuring secure handling of sensitive cases.' },
  { title: 'Empowerment and collaboration', body: 'Building partnerships and empowering communities through coordinated interventions.' },
];

/** Emergency numbers, as listed on the GIV Office's Resources page. */
export const emergencyContacts = [
  { name: 'National emergency', phone: '112', note: 'Free from any phone in Ghana' },
  { name: 'Police', phone: '191' },
  { name: 'KNUST Security', phone: '0322 060 331' },
  { name: 'GIV Office', phone: giv.phone, note: giv.hours },
];

export const rail = {
  name: 'Responsible AI Lab',
  short: 'RAIL',
};
