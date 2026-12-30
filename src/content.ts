// All editable copy and images live here.
// To swap an image: put it in public/images and change `src` / `thumb`.

export interface Vision {
  id: string;
  place: string;
  title: string;
  src: string;
  thumb: string;
  text: string;
  stat: string;
  statText: string;
  source: string;
  credit: string;
  /** What must always be seen: x0, y0, x1, y1 from the top left of the image, 0 to 1. */
  subject: [number, number, number, number];
}

const AI_CREDIT = 'Speculative image generated with AI from the author’s concept.';
const img = (name: string) => `${import.meta.env.BASE_URL}images/${name}.webp`;

// Six images, in this order: the four sides of the cube, then top and bottom.
export const visions: Vision[] = [
  {
    id: 'bridge',
    place: 'Dronning Louises Bro',
    title: 'A track for every speed',
    src: img('bridge'),
    thumb: img('bridge-thumb'),
    text: 'The track was built for one kind of bike. In 2050 it has room for every speed, from a child on a small bike to a commuter on a fast e-bike, and it feels calm even at rush hour.',
    stat: '34%',
    statText: 'of surveyed riders say crowded tracks at rush hour make riding hard or unsafe today.',
    source: 'In-Motion Copenhagen survey, 2026 (n = 80)',
    credit: AI_CREDIT,
    subject: [0.45, 0.25, 0.85, 1],
  },
  {
    id: 'gothersgade',
    place: 'Gothersgade and Kronprinsessegade',
    title: 'A junction you can read',
    src: img('gothersgade'),
    thumb: img('gothersgade-thumb'),
    text: 'Most cyclist casualties registered by the police in Copenhagen happen in crossing and turning situations. Here the track runs through the junction as one continuous line, so everyone can see who goes where.',
    stat: '37%',
    statText: 'of surveyed riders say safer intersections would make them feel safer.',
    source: 'In-Motion Copenhagen survey, 2026 (n = 79)',
    credit: AI_CREDIT,
    subject: [0.25, 0.25, 0.85, 0.85],
  },
  {
    id: 'dybbolsbro',
    place: 'Dybbølsbro',
    title: 'The ground tells you where to ride',
    src: img('dybbolsbro'),
    thumb: img('dybbolsbro-thumb'),
    text: 'What if the ground itself told you where to ride? New vehicles no longer surprise anyone, because colour, width and markings show each rider their place.',
    stat: '54%',
    statText: 'of surveyed riders say other riders behaving in unexpected ways make riding hard or unsafe today.',
    source: 'In-Motion Copenhagen survey, 2026 (n = 80)',
    credit: AI_CREDIT,
    subject: [0.2, 0.15, 0.8, 0.85],
  },
  {
    id: 'street',
    place: 'A street in Copenhagen',
    title: 'Divided by speed, not by vehicle',
    src: img('street'),
    thumb: img('street-thumb'),
    text: 'This street doesn’t exist. Yet. Each lane carries a speed, so a fast e-bike, a commuter and a cargo bike with a child can ride side by side without getting in each other’s way.',
    stat: '43%',
    statText: 'of surveyed riders say better or wider tracks would make them feel safer. It was the top answer.',
    source: 'In-Motion Copenhagen survey, 2026 (n = 79)',
    credit: AI_CREDIT,
    subject: [0.25, 0.3, 0.95, 1],
  },
  {
    id: 'poster',
    place: 'A building site in the city',
    title: 'This street doesn’t exist. Yet.',
    src: img('poster'),
    thumb: img('poster-thumb'),
    text: 'The vision goes back to the street as a question: is this the city you want to ride in? Building sites are a good place to ask, because each street that is opened is a chance to rebuild its track.',
    stat: '~300',
    statText: 'cloudburst projects are planned in Copenhagen until 2035.',
    source: 'City of Copenhagen, 2026',
    credit: AI_CREDIT,
    subject: [0.25, 0, 0.85, 0.8],
  },
  {
    id: 'norreport',
    place: 'Nørreport Station, today',
    title: 'More bikes, more speeds',
    src: img('norreport'),
    thumb: img('norreport-thumb'),
    text: 'Bikes, e-bikes and shared bikes already park side by side. They also ride side by side, on tracks that were built for slower and more similar traffic.',
    stat: '100,000+',
    statText: 'e-bikes have been imported into Denmark every year since 2021.',
    source: 'Statistics Denmark, 2024',
    credit: 'Photo by the author, 2026.',
    subject: [0.1, 0.5, 0.9, 0.9],
  },
];

export interface Keyword {
  word: string;
  text: string;
  source?: string;
  /** Vision for 2050, or a measured fact about today. */
  kind: 'vision' | 'data';
  /** Position in the field, 0 to 1. */
  x: number;
  y: number;
  /** 0 is far away (small, pale), 1 is close (large, dark). */
  depth: number;
}

export const keywords: Keyword[] = [
  { word: 'safer', kind: 'vision', x: 0.47, y: 0.47, depth: 1, text: 'No one is seriously injured on the way to work or class, because the track itself takes the risk away.' },
  { word: 'for every speed', kind: 'vision', x: 0.66, y: 0.66, depth: 0.85, text: 'The street is divided by speed, not by vehicle. Slow and fast riders each have their own room.' },
  { word: 'calmer', kind: 'vision', x: 0.3, y: 0.64, depth: 0.8, text: 'Delivery and shared bikes have their own place, so the track feels calm even at rush hour.' },
  { word: 'wider', kind: 'vision', x: 0.7, y: 0.3, depth: 0.75, text: 'Better or wider tracks are what riders ask for first: 43% say they would feel safer with them.', source: 'In-Motion Copenhagen survey, 2026 (n = 79)' },
  { word: 'clearer', kind: 'vision', x: 0.27, y: 0.28, depth: 0.7, text: 'The street itself shows where to ride. Nobody has to learn unwritten rules by making mistakes.' },
  { word: 'shared', kind: 'vision', x: 0.49, y: 0.84, depth: 0.6, text: 'Bikes, e-bikes, cargo bikes and shared bikes use the same track at the same time, and it works for all of them.' },
  { word: 'easier', kind: 'vision', x: 0.87, y: 0.52, depth: 0.45, text: 'People choose a light vehicle first because it is the fastest, easiest and most pleasant way to cross the city.' },
  { word: 'greener', kind: 'vision', x: 0.12, y: 0.52, depth: 0.45, text: 'Transport causes nearly 25% of Europe’s greenhouse gas emissions. More cycling helps, but only if it is safe.', source: 'European Environment Agency, 2025' },
  { word: 'together', kind: 'vision', x: 0.22, y: 0.88, depth: 0.4, text: 'People learn to ride from each other. If some riders change how they ride, others can follow.', source: 'Based on Larsen, 2017' },

  { word: '78%', kind: 'data', x: 0.49, y: 0.17, depth: 0.7, text: 'of cyclists in Copenhagen feel safe in traffic. The city’s goal is 90%.', source: 'City of Copenhagen, 2026' },
  { word: '146 → 187', kind: 'data', x: 0.83, y: 0.8, depth: 0.55, text: 'cyclists killed or injured in Copenhagen in 2020 and in 2025, as registered by the police.', source: 'Danish Road Directorate, 2026' },
  { word: '2,725 → 3,620', kind: 'data', x: 0.86, y: 0.17, depth: 0.45, text: 'cyclists living in Copenhagen treated in hospital in 2020 and in 2025. Police and hospital data measure different things.', source: 'Danish Health Data Authority, 2026' },
  { word: '+36%', kind: 'data', x: 0.12, y: 0.73, depth: 0.55, text: 'injuries from crashes with another cyclist in Denmark between 2020 and 2025.', source: 'Danish Health Data Authority, 2026' },
  { word: '100,000+', kind: 'data', x: 0.1, y: 0.33, depth: 0.4, text: 'e-bikes imported into Denmark every year since 2021, onto tracks built for slower traffic.', source: 'Statistics Denmark, 2024' },
  { word: '54%', kind: 'data', x: 0.91, y: 0.36, depth: 0.4, text: 'of surveyed riders say other riders behaving in unexpected ways make riding hard or unsafe.', source: 'In-Motion Copenhagen survey, 2026 (n = 80)' },
  { word: '48%', kind: 'data', x: 0.24, y: 0.1, depth: 0.35, text: 'of commuting trips in Copenhagen and Frederiksberg are made by bike.', source: 'Danish Centre for Cycling Knowledge, 2025' },
  { word: '~300', kind: 'data', x: 0.67, y: 0.94, depth: 0.45, text: 'cloudburst projects in Copenhagen until 2035. Each one is a chance to rebuild a track.', source: 'City of Copenhagen, 2026' },
];
