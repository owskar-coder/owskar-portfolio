// ─────────────────────────────────────────────────────────────
//  Story mode — every word on the 3D page lives here.
//  Facts come from src/lib/data.js and candles.owskar.com; edit freely.
//  Titles may contain <em>…</em> for the italic accent.
// ─────────────────────────────────────────────────────────────

import { me, experience, achievements, about } from '#lib/data.js';

/**
 * Chapter themes. `accent` drives the UI colour in that chapter, `ink` is the
 * readable text accent on that chapter's panel tone.
 */
export const chapters = [
	{ id: 'prologue', n: '00', title: 'Prologue', sub: 'Hello', place: 'Story mode', accent: '#6fc3ff', ink: '#a6daff', tone: 'dark' },
	{ id: 'candles', n: '01', title: 'The Family Flame', sub: 'Owskar Candles', place: 'Peth Vadgaon, Kolhapur', accent: '#ffb14e', ink: '#ffc477', tone: 'dark' },
	{ id: 'engineer', n: '02', title: 'The Day Job', sub: 'Software Engineer', place: 'Pune', accent: '#5b9bff', ink: '#8dbaff', tone: 'dark' },
	{ id: 'freelance', n: '03', title: 'After Hours', sub: 'Freelance builds', place: 'Anywhere', accent: '#ff62b4', ink: '#ff9bd0', tone: 'dark' },
	{ id: 'mentor', n: '04', title: 'Passing It On', sub: 'Mentoring students', place: 'Campus', accent: '#e0a400', ink: '#7a5200', tone: 'light' },
	{ id: 'arena', n: '05', title: 'The Arena', sub: 'Competitive coding', place: 'Online judges', accent: '#ff3d5e', ink: '#ff8196', tone: 'dark' },
	{ id: 'opensource', n: '06', title: 'In the Open', sub: 'Open source', place: 'GitHub', accent: '#2da44e', ink: '#1a7f37', tone: 'light' },
	{ id: 'epilogue', n: '07', title: 'The Next Chapter', sub: "Let's talk", place: 'Your inbox', accent: '#4fe0c8', ink: '#8ff0de', tone: 'dark' }
];

/**
 * One panel per stop on the journey. `side` is where the panel sits on wide screens;
 * the camera frames the scene on the other side.
 * @typedef {{
 *   id: string, chapter: string, side: 'left'|'right', kicker: string, title: string,
 *   body?: string[], stats?: {v:string, k:string}[], list?: string[], steps?: {k:string, v:string}[],
 *   chips?: string[], links?: {href:string, label:string, primary?:boolean, shelf?:boolean}[], kind?: string
 * }} Station
 */

/** @type {Station[]} */
export const stations = [
	{
		id: 'hello',
		chapter: 'prologue',
		side: 'left',
		kind: 'hero',
		kicker: 'Story mode · six chapters, one life',
		title: me.name,
		body: [
			'I study, build and ship software — most nights, right here. Around it: a family business, a full-time engineering job, freelance clients, students, contests and open source.',
			'This is all of it — scroll to step into the screen, or jump to any chapter.'
		]
	},

	// 01 — Owskar Candles
	{
		id: 'candles-intro',
		chapter: 'candles',
		side: 'right',
		kicker: 'Chapter 01 · Owskar Candles',
		title: 'Where the light <em>comes from.</em>',
		body: [
			"Owskar Candles is my family's candle workshop in Peth Vadgaon, Kolhapur — a direct manufacturer that has been making everyday candles for over twelve years.",
			"It's where I learned how a business actually runs: orders, margins, deadlines and people."
		],
		stats: [
			{ v: '12+', k: 'years making candles' },
			{ v: '~6,000', k: 'candles a day' },
			{ v: '500', k: 'dozen a day' },
			{ v: '7+', k: 'towns supplied' }
		]
	},
	{
		id: 'candles-floor',
		chapter: 'candles',
		side: 'left',
		kicker: 'On the floor',
		title: 'Melt. Mould. Count. <em>Seal.</em>',
		body: [
			'Refined paraffin is melted, coloured blue or pink, poured into moulds around a twisted thread wick, cooled, counted and sealed by the dozen — then packed into master boxes.',
			'I work the line myself, so I know what every order actually takes to make.'
		],
		steps: [
			{ k: '160 · 180 g', v: 'slim, 100–150 dozen a box' },
			{ k: '320 · 360 g', v: 'thick, 50–80 dozen a box' }
		]
	},
	{
		id: 'candles-deals',
		chapter: 'candles',
		side: 'right',
		kicker: 'At the order desk',
		title: 'Deals are made <em>by the box.</em>',
		body: [
			'I handle the business side: rates, quantities and delivery dates with wholesalers, retailers, distributors, kirana stores, churches and event suppliers.',
			'No middlemen — every deal is direct, and every box is 600 to 1,800 candles.'
		],
		list: ['Rates on enquiry — WhatsApp, phone or email', 'Minimum order: one master box', 'Dispatch confirmed with every order']
	},
	{
		id: 'candles-road',
		chapter: 'candles',
		side: 'left',
		kicker: 'On the road',
		title: 'Thousands of dozens, <em>delivered.</em>',
		body: [
			'Bulk orders leave the workshop for shops and wholesalers across Kolhapur district — Kolhapur, Ichalkaranji, Jaysingpur, Hatkanangale, Kagal, Gadhinglaj and home in Peth Vadgaon.',
			'I built the business its website too.'
		],
		links: [{ href: 'https://candles.owskar.com', label: 'Visit candles.owskar.com ↗', primary: true }]
	},

	// 02 — Day job
	{
		id: 'engineer-intro',
		chapter: 'engineer',
		side: 'left',
		kicker: `Chapter 02 · ${experience.company.replace(' Pvt. Ltd.', '')}`,
		title: 'Weekdays, I <em>engineer data.</em>',
		body: [
			`Full-time, I'm a ${experience.role} at ${experience.company} in ${me.location.split(',')[0]} (${experience.period}).`,
			'I build an education-analytics platform for schools and administrators — attendance dashboards, academic-performance analysis and drill-down reports.'
		],
		chips: experience.stack
	},
	{
		id: 'engineer-live',
		chapter: 'engineer',
		side: 'left',
		kicker: 'Live monitoring',
		title: 'From a classroom to <em>a live chart.</em>',
		body: [
			'I build the real-time side of NIPUN Live Monitoring: a teacher marks attendance, and moments later it shows up on an administrator’s dashboard.',
			'Behind it is a streaming data pipeline I built. In front of it: one clear screen that people can act on.'
		]
	},
	{
		id: 'engineer-desk',
		chapter: 'engineer',
		side: 'right',
		kicker: 'Also on my desk',
		title: 'Access, reports, <em>sprints.</em>',
		list: [
			'Role-based access control across multiple user types, with JWT auth',
			'Student-level Excel reports at scale with Node.js + ExcelJS',
			'Agile sprints — design, ship, iterate'
		]
	},

	// 03 — Freelance
	{
		id: 'freelance-intro',
		chapter: 'freelance',
		side: 'left',
		kicker: 'Chapter 03 · Freelance',
		title: 'Software, <em>made to order.</em>',
		body: [
			'After hours I build and sell custom software for clients — dashboards, internal tools, MVPs, mobile apps and data pipelines.',
			'We plan the goals on one board, everyone knows their target, and you see progress on every call. I quote it clearly and deliver when I said I would.'
		]
	},
	{
		id: 'freelance-process',
		chapter: 'freelance',
		side: 'left',
		kicker: 'How a build ships',
		title: 'Scope it. Build it. <em>Ship it.</em>',
		steps: [
			{ k: '01 Discover', v: 'the problem, the people, the deadline' },
			{ k: '02 Scope', v: 'fixed scope, clear deliverables, a quote' },
			{ k: '03 Build', v: 'working code on a branch, reviewed as it grows' },
			{ k: '04 Demo', v: 'a demo on day one, then at every milestone' },
			{ k: '05 Ship', v: 'deploy, hand over, support' }
		],
		links: [
			{ href: '#shelf', label: 'Open the project shelf', shelf: true },
			{ href: `mailto:${me.email}?subject=Project%20enquiry`, label: 'Start a project ↗', primary: true }
		]
	},

	// 04 — Mentoring
	{
		id: 'mentor-intro',
		chapter: 'mentor',
		side: 'left',
		kicker: 'Chapter 04 · Mentoring',
		title: 'Passing <em>it on.</em>',
		body: [
			'Part-time, I mentor junior students: helping them choose, plan and build their final-year projects, and guiding them toward their first job.',
			'The final-year project is the bridge between a degree and a career — I help students cross it.'
		]
	},
	{
		id: 'mentor-projects',
		chapter: 'mentor',
		side: 'right',
		kicker: 'Final-year projects & careers',
		title: 'From idea <em>to viva.</em>',
		steps: [
			{ k: 'Idea', v: 'pick a real problem worth solving' },
			{ k: 'Design', v: 'architecture, stack, a plan that fits a semester' },
			{ k: 'Build', v: 'code reviews along the way' },
			{ k: 'Viva', v: 'report, demo and the questions to expect' }
		],
		list: ['Career guidance: learning roadmaps, résumés, mock interviews', achievements.wins.find((w) => /teaching/i.test(w)) ?? '']
	},

	// 05 — Competitive coding
	{
		id: 'arena-intro',
		chapter: 'arena',
		side: 'left',
		kicker: 'Chapter 05 · Competitive coding',
		title: 'Against <em>the clock.</em>',
		body: [
			'Competitive programming keeps my problem-solving sharp: data structures, algorithms, and getting to an accepted solution before the timer runs out.',
			'It is the same muscle I use at work — just with a scoreboard.'
		]
	},
	{
		id: 'arena-wins',
		chapter: 'arena',
		side: 'right',
		kicker: 'Scoreboard',
		title: 'Wins worth <em>keeping.</em>',
		list: achievements.wins.filter((w) => !/teaching/i.test(w)),
		links: [{ href: 'https://github.com/owskar/DSA', label: 'My DSA practice in C++ ↗' }]
	},

	// 06 — Open source
	{
		id: 'opensource-intro',
		chapter: 'opensource',
		side: 'left',
		kicker: 'Chapter 06 · Open source',
		title: 'Code, <em>given away.</em>',
		body: [
			`I contribute to open-source projects and publish my own work in public — ${about.facts.find((f) => f.k === 'Repositories')?.v ?? 'dozens of'} repositories so far, from web apps and ML pipelines to developer tools.`,
			'Every green square is a small promise kept.'
		]
	},
	{
		id: 'opensource-repos',
		chapter: 'opensource',
		side: 'right',
		kicker: 'Planted in public',
		title: 'A garden <em>of repos.</em>',
		list: [
			'VimMaster — a VS Code extension that teaches Vim as a game',
			'Collaborative Code Editor — Monaco + Yjs CRDTs',
			'ExamAce — offline-first study app in SvelteKit + Capacitor',
			'Voice-controlled PC assistant, deepfake-voice detection and more'
		],
		links: [
			{ href: me.github, label: `${me.githubHandle} ↗`, primary: true },
			{ href: '#shelf', label: 'Open the project shelf', shelf: true }
		]
	},

	// 07 — Contact
	{
		id: 'contact',
		chapter: 'epilogue',
		side: 'left',
		kind: 'contact',
		kicker: 'Epilogue · The next chapter',
		title: "Let's build <em>your product.</em>",
		body: [`Bring the idea; I'll bring the plan, the code and the launch. ${me.status}. I usually reply within a couple of days.`]
	}
];

export const sides = Object.fromEntries(stations.map((s) => [s.id, s.side]));
export const chapterById = Object.fromEntries(chapters.map((c) => [c.id, c]));
