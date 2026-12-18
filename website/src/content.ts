export type RoleKey = 'writer' | 'designer' | 'researcher' | 'assistant' | 'coach';

export type DoodleKind =
  | RoleKey
  | 'lawyer'
  | 'accountant'
  | 'support'
  | 'teacher'
  | 'coder'
  | 'marketer';

export interface Role {
  key: RoleKey;
  /** Capitalised name used in headings and the giant role word. */
  label: string;
  /** Lowercase name used in the "Make him a" bar. */
  word: string;
  /** Hero + 3D palette. */
  color: string;
  colorDark: string;
  colorLight: string;
  wordColor: string;
  tint: string;
  tintStrong: string;
  ink: string;
  kicker: string;
  title: string;
  description: string;
  tags: string[];
}

export const AUTHOR = 'Vikas Katta';
export const EMAIL = 'asdfnewbie@gmail.com';
export const PHONE = '9515621751';
export const MAILTO = `mailto:${EMAIL}?subject=Get%20Jeq`;

export const SOCIALS = [
  { id: 'linkedin', label: 'LinkedIn', handle: 'vikas-katta', href: 'https://www.linkedin.com/in/vikas-katta-a7b56b329/' },
  { id: 'x', label: 'X', handle: '@zer00iiii', href: 'https://x.com/zer00iiii' },
  { id: 'instagram', label: 'Instagram', handle: '@v1ky.pnl', href: 'https://www.instagram.com/v1ky.pnl/' },
] as const;

/** Keeps a typed role short, lowercase and safe to render. */
export function normalizeRole(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9 '-]/g, '')
    .replace(/^['-]+|['-]+$/g, '')
    .slice(0, 16)
    .trim();
}

export const ROLES: Role[] = [
  {
    key: 'writer',
    label: 'Writer',
    word: 'writer',
    color: '#ff6a5c',
    colorDark: '#b83733',
    colorLight: '#ffb39b',
    wordColor: '#fff7e2',
    tint: '#ffe7df',
    tintStrong: '#ffc9bb',
    ink: '#4a1813',
    kicker: 'As a writer',
    title: 'Sounds like you, only tidier.',
    description:
      'Hand him a pile of notes, a rough draft or a blank page. He shapes it into something clear, keeps your voice, and shows you what he changed.',
    tags: ['First drafts', 'Tight edits', 'Tone that fits'],
  },
  {
    key: 'designer',
    label: 'Designer',
    word: 'designer',
    color: '#8c6bff',
    colorDark: '#5433c4',
    colorLight: '#c2adff',
    wordColor: '#ffe8a3',
    tint: '#ece5ff',
    tintStrong: '#d5c8ff',
    ink: '#2a185e',
    kicker: 'As a designer',
    title: 'Makes it look like it belongs together.',
    description:
      'He turns a plain brief into a clean layout, picks colours that get along, and explains every choice so you can push back.',
    tags: ['Layouts', 'Colour & type', 'Honest critique'],
  },
  {
    key: 'researcher',
    label: 'Researcher',
    word: 'researcher',
    color: '#2f8fe8',
    colorDark: '#0f5fae',
    colorLight: '#8bc8ff',
    wordColor: '#fff7e2',
    tint: '#ddeeff',
    tintStrong: '#b8dcff',
    ink: '#0d2b54',
    kicker: 'As a researcher',
    title: 'Reads the long version so you don’t have to.',
    description:
      'He digs through reports, PDFs and open tabs, keeps the receipts attached, and tells you plainly when the evidence is thin.',
    tags: ['Source-backed briefs', 'Comparisons', 'Fine-print checks'],
  },
  {
    key: 'assistant',
    label: 'Assistant',
    word: 'assistant',
    color: '#16b58a',
    colorDark: '#08775d',
    colorLight: '#7fe5c8',
    wordColor: '#fff7e2',
    tint: '#d8f5ec',
    tintStrong: '#aee9d8',
    ink: '#0b382e',
    kicker: 'As an assistant',
    title: 'Keeps the day moving without taking over.',
    description:
      'He plans your morning, drafts the replies you have been avoiding, and stops to ask before anything sends, spends or deletes.',
    tags: ['Inbox drafts', 'Weekly plans', 'Gentle nudges'],
  },
  {
    key: 'coach',
    label: 'Coach',
    word: 'coach',
    color: '#ff5b98',
    colorDark: '#bd2b68',
    colorLight: '#ffa6c7',
    wordColor: '#fff7e2',
    tint: '#ffe2ee',
    tintStrong: '#ffc2d9',
    ink: '#4c1230',
    kicker: 'As a coach',
    title: 'One next step, not a whole lecture.',
    description:
      'He breaks a big goal into something you can do this week, remembers what you tried, and tells you the truth without making it heavy.',
    tags: ['Practice plans', 'Useful feedback', 'Check-ins'],
  },
];

export interface DayBlock {
  id: 'lawyer' | 'accountant' | 'support' | 'teacher';
  kind: DoodleKind;
  time: string;
  title: string;
  user: string;
  body: string;
  get: string;
  /** Which side the illustration sits on at desktop width. */
  visual: 'left' | 'right';
}

export const DAY_BLOCKS: DayBlock[] = [
  {
    id: 'lawyer',
    kind: 'lawyer',
    time: '9 am',
    title: 'He turns into a lawyer.',
    user: 'Before I sign this lease, tell me what I’m missing.',
    body: 'He reads all fourteen pages, flags the two clauses that could cost you, and rewrites them in plain English.',
    get: 'A one-page list of what to ask for, with page numbers.',
    visual: 'left',
  },
  {
    id: 'accountant',
    kind: 'accountant',
    time: '11 am',
    title: 'He turns into an accountant.',
    user: 'Did March actually make us money?',
    body: 'He tidies the receipts, checks them against the bank feed, and catches the flour supplier who billed you twice.',
    get: 'One clear number, plus the three things that moved it.',
    visual: 'right',
  },
  {
    id: 'support',
    kind: 'support',
    time: '2 pm',
    title: 'He turns into a support agent.',
    user: 'Can you clear the gluten-free questions out of this morning’s inbox?',
    body: 'He checks the bakery’s own ingredient notes and drafts warm, careful replies about cross-contact — never promising more than you can back up.',
    get: 'Ready-to-send replies, each tagged with the note he used.',
    visual: 'left',
  },
  {
    id: 'teacher',
    kind: 'teacher',
    time: '6 pm',
    title: 'He turns into a teacher.',
    user: 'Fractions still aren’t clicking for my daughter. Can you help?',
    body: 'He cuts a pretend pizza into eighths, lets her get one wrong, and asks the one question that makes it click.',
    get: 'A ten-minute practice plan and three problems she can do on her own.',
    visual: 'right',
  },
];

export const SPLIT_STEPS = [
  {
    title: 'Give him the whole job.',
    body: 'One sentence is enough. Say what done looks like and when you need it.',
  },
  {
    title: 'He splits into a team.',
    body: 'A designer, a writer, a coder and a marketer come off him, agree on the plan, and work side by side.',
  },
  {
    title: 'They melt back into one.',
    body: 'You get one tidy result — not four folders and a headache. Anything that sends or spends still waits for your yes.',
  },
];

export const SPLIT_MASCOTS: { key: DoodleKind; label: string; line: string; place: string }[] = [
  { key: 'designer', label: 'Designer', line: 'draws the pages', place: 'tl' },
  { key: 'writer', label: 'Writer', line: 'writes the words', place: 'tr' },
  { key: 'coder', label: 'Coder', line: 'builds the site', place: 'bl' },
  { key: 'marketer', label: 'Marketer', line: 'spreads the word', place: 'br' },
];

export const TRUST_CARDS = [
  {
    id: 'work',
    title: 'He shows his work.',
    body: 'Every answer keeps its sources close — file, page or link — so you can check the reasoning yourself.',
  },
  {
    id: 'own',
    title: 'He owns up.',
    body: 'If the evidence is thin, he says so plainly and tells you what he would need to be sure.',
  },
  {
    id: 'forget',
    title: 'He forgets when you ask.',
    body: 'Tell him to drop a memory and it is gone. Local-first means your files stay on your PC; when you pick a cloud model, only what you send leaves it.',
  },
];

export const FAQS = [
  {
    q: 'Can I use him today?',
    a: 'Not as a finished app. Jeq is in active development: the engine foundation and desktop shell are in place, and the Windows 11 installer is still being built. Email us to join the early list and tell us who you would want him to be.',
  },
  {
    q: 'Why is he made of jelly?',
    a: 'Because a good assistant should be one thing that changes shape, not a shelf full of separate bots. Jelly bends, splits and melts back together. So does Jeq.',
  },
  {
    q: 'Why one agent instead of sixteen?',
    a: 'Sixteen bots means sixteen places to repeat yourself, sixteen sets of instructions and sixteen bills. Jeq keeps one memory and one relationship with you. He runs on your Windows PC, connects to the models you already use — local ones like Ollama or LM Studio, or cloud ones with your own key — and picks up the right specialist skill for the job in front of him.',
  },
  {
    q: 'How many can he split into?',
    a: 'For a big job he can fan out into a small team — Designer, Writer, Coder, Marketer, Researcher, Bug Hunter and Reviewer — then bring the work back as one answer. How far he splits depends on the job and the model you connect.',
  },
  {
    q: 'What can I do with him here?',
    a: 'This page is a preview of how he will work, not the app itself. Try the roles, click through the approval demo and watch the team split. There is nothing to download yet; the early list is open by email.',
  },
  {
    q: 'How is the page made?',
    a: 'It is hand-built with React, Three.js and Motion. Jeq himself is an original procedural 3D character — no stock art, no copied assets. The site is fully static, and nothing you do here is tracked or sent anywhere.',
  },
];
