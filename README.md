# Owskar Ganbawale — portfolio

SvelteKit 5 + static adapter. No UI framework, no 3D library: every effect is hand-written canvas / CSS 3D.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in ./build — deploy to Vercel, Netlify, GitHub Pages, Cloudflare Pages
```

## Edit your content

Everything (bio, experience, projects, skills, certificates, links) lives in **`src/lib/data.js`**.
Add or remove a project there and the grid, filters and numbering update on their own.

Put your résumé at **`static/resume.pdf`** — the "Download résumé" button points to it.

## The effects, and where they live

| Section | Effect | File |
|---|---|---|
| Hero | **Particle scatter** — your name built from ~26k dots, extruded into 3D, follows the cursor, scatters on hover and blows away on scroll | `components/Hero.svelte` |
| Intro | **Letter portal** — scroll straight through the counter of the "o" | `components/Portal.svelte` |
| Work | **Exploded view** — the CDC pipeline (Postgres → Debezium → Kafka → ClickHouse → SvelteKit) as glass plates that pull apart as you scroll | `components/Work.svelte` |
| Projects | **Jelly scroll** — cards wobble on springs driven by scroll speed; glass tilt + specular light on hover | `components/Projects.svelte` |
| Skills | **Spiral** — skills wrapped on a spinning helix you can drag | `components/Skills.svelte` |
| Footer | **Gravity page** — "don't press this" drops the whole screen into a pile | `lib/gravity.js` |

All motion switches off for visitors with *reduce motion* turned on.

## Colours & type

Tokens are at the top of `src/app.css` (`--ember` is the accent).
Fonts are self-hosted via Fontsource: Fraunces (display), Hanken Grotesk (body), JetBrains Mono (labels).
