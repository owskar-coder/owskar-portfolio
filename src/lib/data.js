// ─────────────────────────────────────────────────────────────
//  Everything on the site comes from this file.
//  Edit text, links and projects here — no need to touch components.
// ─────────────────────────────────────────────────────────────

export const me = {
	name: 'Owskar Ganbawale', // also the site name shown in tabs, link previews and search results
	first: 'Owskar',
	site: 'https://owskar.com', // live address, no trailing slash — used for canonical links and search metadata
	role: 'Software Engineer',
	location: 'Pune, India',
	email: 'owskarganbawale@gmail.com',
	github: 'https://github.com/owskar',
	githubHandle: 'github.com/owskar',
	linkedin: 'https://linkedin.com/in/owskar',
	linkedinHandle: 'linkedin.com/in/owskar',
	resume: '/resume.pdf', // drop your resume.pdf into /static (absolute, so it works from /story/ too)
	status: 'Open to full-time roles & freelance builds',
	headline: 'I build reliable full-stack systems and the data pipelines underneath them.',
	intro:
		'Junior Software Engineer at Chanakya Software Services, working on an education-analytics platform — from database schema to the dashboard people actually use.'
};

export const about = {
	paragraphs: [
		'I like owning the whole slice: schema → API → UI → deploy. At work that means real-time analytics on top of a change-data-capture pipeline; outside work it means open-source builds across web apps, ML pipelines and developer tooling.',
		'My rule of thumb is boring tech, measurable outcomes, and a working v0.1 in front of users before a perfect v3.0 in my head. I write documentation as if the next reader is me, six months later.'
	],
	facts: [
		{ k: 'Repositories', v: '54' },
		{ k: 'At Chanakya since', v: 'Dec 2024' },
		{ k: 'Primary languages', v: 'JS · Python · Java' },
		{ k: 'Education', v: 'B.Tech CSE · 7.77' },
		{ k: 'Track', v: 'Java Full-Stack' },
		{ k: 'Currently learning', v: 'Docker, GenAI tooling' }
	],
	freelance:
		'Available for fixed-scope freelance work: dashboards, internal tools, MVPs and data pipelines. Clear deliverables, working code on a branch, a demo on day one.'
};

export const experience = {
	role: 'Junior Software Engineer',
	company: 'Chanakya Software Services Pvt. Ltd.',
	place: 'Pune, India',
	period: 'Dec 2024 — Present',
	points: [
		'Building an education-analytics platform: attendance dashboards, academic-performance analysis and drill-down reports for schools and administrators.',
		'Built a real-time CDC pipeline — PostgreSQL → Debezium → Kafka → ClickHouse — feeding live SvelteKit dashboards (NIPUN Live Monitoring).',
		'Implemented role-based access control across multiple user types, with JWT auth.',
		'Generate student-level Excel reports at scale with Node.js + ExcelJS.',
		'Work in Agile sprints — design, ship, iterate.'
	],
	stack: ['SvelteKit', 'Node.js', 'PostgreSQL', 'ClickHouse', 'Kafka', 'Debezium', 'Docker', 'Linux'],
	// the exploded diagram — the whole stack I work across, top → bottom
	layers: [
		{ name: 'Interface', tech: ['SvelteKit', 'React', 'Tailwind', 'Capacitor', 'ApexCharts'], hue: 18 },
		{ name: 'API', tech: ['Node.js', 'Fastify', 'Express', 'FastAPI', 'Java', 'PHP'], hue: 46 },
		{ name: 'Streaming', tech: ['Kafka', 'Debezium', 'CDC pipelines'], hue: 150 },
		{ name: 'Data', tech: ['PostgreSQL', 'ClickHouse', 'MongoDB', 'MySQL', 'SQLite', 'Oracle SQL'], hue: 190 },
		{ name: 'Intelligence', tech: ['scikit-learn', 'TensorFlow', 'OpenCV', 'MediaPipe', 'Pandas', 'Gemini API'], hue: 280 },
		{ name: 'Infra', tech: ['Docker', 'nginx', 'Linux', 'Git', 'GitHub'], hue: 222 }
	]
};;

/** @typedef {'web'|'ml'|'tools'} Kind */
export const projects = [
	{
		name: 'ExamAce',
		kind: 'web',
		blurb:
			'Mobile study app for MPSC, UPSC, Banking, SSC and Railway aspirants. Study planner, curated videos, offline progress tracking.',
		stack: ['SvelteKit', 'Capacitor', 'SQLite', 'Dexie'],
		link: 'https://github.com/owskar/ExamAce'
	},
	{
		name: 'Collaborative Code Editor',
		kind: 'web',
		blurb: 'Real-time multi-user editor. Monaco for the editing surface, Yjs CRDTs for conflict-free sync.',
		stack: ['React', 'Monaco', 'Yjs'],
		link: 'https://github.com/owskar/collaborative_code_editor'
	},
	{
		name: 'VimMaster',
		kind: 'tools',
		blurb: 'VS Code extension that teaches Vim as a game — lessons, mini-games, XP and badges in a native sidebar.',
		stack: ['VS Code API', 'JavaScript'],
		link: 'https://github.com/owskar/vim-master-extension'
	},
	{
		name: 'Vadgaon News',
		kind: 'web',
		blurb: 'Marathi-language news portal with a headless CMS, nginx gateway hiding the admin route, all in Docker.',
		stack: ['SvelteKit', 'Strapi', 'PostgreSQL', 'Docker'],
		link: null
	},
	{
		name: 'Voice-Controlled PC Assistant',
		kind: 'ml',
		blurb: 'Continuous speech recognition with 15+ commands, adaptive fallback, live voice-activity waveform and spoken feedback.',
		stack: ['Python', 'Streamlit', 'SpeechRecognition'],
		link: 'https://github.com/owskar/adaptive-voice-controlled-pc-assistant'
	},
	{
		name: 'Ozone Depletion Forecast',
		kind: 'ml',
		blurb: '40+ years of environmental data: scraping pipelines, EDA and cross-validated time-series forecasting.',
		stack: ['Python', 'Pandas', 'scikit-learn'],
		link: 'https://github.com/owskar/Ozone_Layer_Depletion_Analysis_and_Prediction'
	},
	{
		name: 'Next Gen Interview Portal',
		kind: 'ml',
		blurb:
			'AI recruitment platform with proctored aptitude and coding rounds, plus a Gemini-powered verbal interview round.',
		stack: ['Python', 'Streamlit', 'Gemini API'],
		link: null
	},
	{
		name: 'Deepfake Voice Detection',
		kind: 'ml',
		blurb:
			'Detects spoofed speech on ASVspoof2019 with an SVM / RF / LightGBM ensemble, a CNN and a BiLSTM with attention. GPU-ready, custom dataset builder.',
		stack: ['Python', 'TensorFlow', 'LightGBM'],
		link: null
	},
	{
		name: 'Sign Language Detection',
		kind: 'ml',
		blurb: 'Real-time camera app that reads hand signs from MediaPipe landmarks, with confidence boosting for stable predictions.',
		stack: ['OpenCV', 'MediaPipe', 'TensorFlow', 'Streamlit'],
		link: null
	},
	{
		name: 'Plant Disease Detection',
		kind: 'ml',
		blurb: 'Image classifier that identifies plant diseases from leaf photos.',
		stack: ['Python', 'Deep learning'],
		link: 'https://github.com/owskar/Plant_Disease_Detection_System'
	},
	{
		name: 'Real Estate Manager',
		kind: 'web',
		blurb: 'Property search, listing management and role-aware admin views in a React client dashboard.',
		stack: ['React', 'Tailwind'],
		link: 'https://github.com/owskar/Real_Estate_Management_System'
	},
	{
		name: 'Multi-Vendor Food Delivery',
		kind: 'web',
		blurb: 'Marketplace with multiple vendors, customer ordering and an admin console.',
		stack: ['PHP', 'MySQL'],
		link: 'https://github.com/owskar/Multi_Vendor_Food_Delivery_Platform'
	},
	{
		name: 'Placement Eligibility Predictor',
		kind: 'ml',
		blurb: 'Automated candidate filtering, ranking and placement analysis.',
		stack: ['Python', 'scikit-learn', 'Pandas'],
		link: 'https://github.com/owskar/student-eligibility-prediction-using-machine-learning'
	}
];

// smaller public repos, shown as quick links under the project grid
export const archive = [
	{ name: 'Online Bookstore', repo: 'Online_Bookstore_system' },
	{ name: 'Student Management', repo: 'Student_Management_System' },
	{ name: 'Resume Analyser', repo: 'Resume_Analyser' },
	{ name: 'YouTube Analytics Hub', repo: 'YouTube-Analytics-Hub' },
	{ name: 'Movie Recommender', repo: 'Movie-Recommendation-IMDB' },
	{ name: 'Finio Recovery', repo: 'finio_recovery' },
	{ name: 'Timetable Manager', repo: 'Timetable_Management_System' },
	{ name: 'Bill Manager', repo: 'billmanager' },
	{ name: 'attendFlow', repo: 'attendFlow' },
	{ name: 'DSA in C++', repo: 'DSA' }
];

export const skills = [
	{ group: 'Languages', items: ['JavaScript', 'Python', 'Java', 'PHP', 'C++', 'SQL'] },
	{ group: 'Frontend', items: ['Svelte', 'SvelteKit', 'React', 'Tailwind', 'Bootstrap', 'Capacitor', 'HTML', 'CSS'] },
	{ group: 'Backend', items: ['Node.js', 'Fastify', 'Express', 'FastAPI', 'Strapi', 'REST', 'JWT / RBAC'] },
	{ group: 'Data', items: ['PostgreSQL', 'ClickHouse', 'Kafka', 'Debezium', 'MongoDB', 'MySQL', 'SQLite', 'Oracle SQL'] },
	{ group: 'ML & AI', items: ['Pandas', 'NumPy', 'scikit-learn', 'TensorFlow', 'OpenCV', 'MediaPipe', 'LightGBM', 'Streamlit', 'Gemini API'] },
	{ group: 'Scraping', items: ['Scrapy', 'XPath', 'ExcelJS'] },
	{ group: 'Tools', items: ['Git', 'GitHub', 'Docker', 'nginx', 'Linux', 'VS Code', 'Agile / Scrum'] }
];

export const achievements = {
	certs: [
		{ title: 'Career Essentials in Generative AI', by: 'Microsoft & LinkedIn' },
		{ title: 'Cyber Security for Govt. Ministries', by: 'MeitY, Govt. of India' },
		{ title: 'Web Development Masterclass', by: 'Udemy' }
	],
	wins: [
		'1st rank — Reflex inter-college event',
		'Top 500 — NEO Global Engineering Olympiad',
		'GeeksforGeeks problem-of-the-day streak',
		'Appreciation letter for teaching Mathematics-III'
	]
};
