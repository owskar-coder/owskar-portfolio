# Owskar Ganbawale — portfolio

SvelteKit 5 + static adapter, deployed to Cloudflare. Two ways in:

| Route | What it is |
|---|---|
| `/` | **The portfolio** — the one-page site everyone lands on: fast, text-first, no WebGL |
| `/story/` | **Story mode** — opt-in: a scroll-driven 3D walk through six chapters of my life (three.js). Linked from the nav pill and the hero card |

```bash
npm install
npm run dev      # http://localhost:5173  (story mode: http://localhost:5173/story/)
npm run build    # static site in ./build — deploy to Cloudflare, Vercel, Netlify, GitHub Pages
```

## Site name

Tabs, link previews and search results should say **Owskar Ganbawale**, not the domain. That comes
from `me.name` and `me.site` in `src/lib/data.js`:

- `<title>`, `og:site_name`, `application-name` and `apple-mobile-web-app-title` (in `src/routes/+layout.svelte`)
- `WebSite` + `Person` structured data on the home page (in `src/routes/+page.svelte`) — this is
  what Google uses for the site name above a result
- `static/site.webmanifest` for "add to home screen"

The address is also written in `static/robots.txt` and `static/sitemap.xml`: change it there too if the
domain changes, and add new pages to the sitemap.

Google only picks the change up after it re-crawls the home page; you can ask for that in Search
Console with **URL inspection → Request indexing** on `https://owskar.com/`.

## Story mode

Each chapter is its own world with its own colour grade and lighting, and I'm in every one of them
as a 3D character. The other people in each chapter are real 3D people too.

| # | Chapter | World | Colour |
|---|---|---|---|
| 00 | Prologue | My room late at night: me coding at the laptop, cards of code drifting round me; the camera swings over my shoulder and into the screen | blue night, warm lamp |
| 01 | The Family Flame — Owskar Candles | The workshop (with the crew making candles): melt → mould → cool → count → seal → box, a handshake at the order desk, the tempo out to the district, a tunnel of tech words | amber dusk |
| 02 | The Day Job — Software Engineer | Night city, a plaza with a live hologram of schools feeding a big dashboard, my desk among colleagues | cobalt |
| 03 | After Hours — Freelance | A glass project room: goals planned on a live board, targets handed to the team, clients on a call, a handover handshake, drones carrying deliveries | violet / magenta |
| 04 | Passing It On — Mentoring | Sunny campus, students on benches, a chalkboard that draws the final-year-project roadmap, petals drifting by | daylight gold |
| 05 | The Arena — Competitive coding | Contest timer, Accepted verdicts, the podium with the other finalists — then up through a gold ring | crimson |
| 06 | In the Open — Open source | Floating island: contribution graph, a commit tree, repos in orbit — then a skydive | GitHub green |
| 07 | The Next Chapter — Contact | The first laptop again, now as large as a stage above the clouds; it builds a product from an idea and launches it | dawn, teal |

Visitors can jump anywhere: the **Journey** map, the colour-coded progress rail, `←`/`→` between stops,
`M` for the map, and deep links like `/story/#candles`, `/story/#engineer-live`, `/story/#contact`.

### Edit the words

Every line of story text, the chapter titles and colours live in **`src/lib/story/content.js`**.
It reads facts from `src/lib/data.js` (role, company, projects, achievements) — edit those there.

### The 3D me (and everyone else)

People are rigged, textured models in `static/story/people/` (`.glb` plus colour, normal and hair
textures). `src/lib/story/world/people.js` loads them and moves them: poses by name (`idle`, `wave`,
`hold`, `type`, `handshake`, `teach`, `cheer`, `walk`, `skydive`, …), blinking, eyes that follow the
camera, breathing, fingers.

- `me` was shaped to match `src/lib/assets/owskar-portrait.jpg`; `me-lite` is the same person with
  fewer triangles, for distant shots.
- The skin and clothes are painted textures — the photo itself is not used on the model.

### Where the 3D lives

```
src/lib/story/world/
  engine.js      renderer, loading, scroll → camera, sun shadows, reflections, adaptive quality
  pipeline.js    the picture after rendering: bloom, depth of field, anti-aliasing, colour grade
  timeline.js    stitches every chapter's camera shots, colour grade and cuts into one sequence
  sets.js        loads a baked place and gives it its materials (light maps, wet streets, façades, leaves)
  people.js      loads, dresses and poses the people
  assets.js      downloads with retries, texture and model cache
  sky.js clouds.js fog.js flame.js mirror.js kit.js   skies, clouds and water, air, fire, reflections, helpers
  zones/*.js     one file per chapter: its place, people, lights, camera shots, colour grade, animations
static/story/
  sets/          the places, with their light already baked in
  people/ tex/ sky/   people, surface textures, skies
src/lib/components/story/   the HTML layer: panels, HUD, journey map, project shelf, loader
```

Camera shots are listed at the top of each zone file as `{ u, pos, look, fov }`, where `u` is story
position in screens of scroll. Hard cuts between chapters are hidden under colour flashes. Each
chapter's lighting is its `atmosphere` (sky, fog, sun, bloom, exposure, rim light).

### Light, performance & accessibility

- Bounced light and lamps were path-traced in Blender (Cycles) and stored with each place; the sun,
  its shadows and two movable warm lights are live.
- The places were modelled by scripts that are **not part of this repository**. Camera, text, people,
  colours and animation can all be changed here; changing the shape of a place needs a 3D tool.
- The opening scene is about 4 MB. Desktops then fetch the other chapters in the background (about
  23 MB for everything); phones and data-saver visitors fetch one chapter ahead.
- If a download fails it is retried; the story waits at the chapter's door instead of breaking.
- If frames drop, quality steps down on its own (anti-aliasing, reflections, resolution, shadows, bloom).
- `prefers-reduced-motion`: the camera cuts between stops with a fade instead of flying.
- No WebGL: the story renders as a readable, colour-coded page. There's a skip link back to `/`.
- The 3D modules are marked `// @ts-nocheck` (imperative WebGL code, verified by rendering);
  the Svelte components and `content.js` are type-checked.

### Credits

People are based on [MakeHuman / MPFB](https://static.makehumancommunity.org/) bodies and clothes; surface
scans, skies and several props come from [Poly Haven](https://polyhaven.com/). Both are CC0 (no
attribution required).

## The portfolio (home page)

Everything on `/` comes from `src/lib/data.js`. Its effects (particle name, letter portal,
exploded stack, jelly cards, skill helix, gravity footer) are hand-written canvas / CSS 3D in
`src/lib/components/`. Put your résumé at `static/resume.pdf`.

Fonts are self-hosted via Fontsource: Fraunces (display), Hanken Grotesk (body), JetBrains Mono
(labels). The 3D signage uses Hanken Grotesk Bold, converted to `src/lib/story/fonts/hanken-700.typeface.json`.
