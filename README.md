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

Google only picks the change up after it re-crawls the home page; you can ask for that in Search
Console with **URL inspection → Request indexing** on `https://owskar.com/`.

## Story mode

Each chapter is its own world with its own colour grade and lighting, and I'm in every one of them
as a 3D character. The other people in each chapter are real 3D people too.

| # | Chapter | World | Colour |
|---|---|---|---|
| 00 | Prologue | Me on a small stage in the dark, holding a lit candle from the family business; six tokens of the chapters orbit me, and the camera dives into the flame | ember on night |
| 01 | The Family Flame — Owskar Candles | The workshop (with the crew making candles): melt → mould → cool → count → seal → box, a handshake at the order desk, the tempo out to the district, a tunnel of tech words | amber dusk |
| 02 | The Day Job — Software Engineer | Night city, the CDC pipeline (PostgreSQL → Debezium → Kafka → ClickHouse → dashboard) as a sculpture, my desk among colleagues | cobalt |
| 03 | After Hours — Freelance | Rooftop studio, process platforms that light up, builds shipped as parcels | violet / magenta |
| 04 | Passing the Flame — Mentoring | Sunny campus, students on benches, a chalkboard that draws the final-year-project roadmap | daylight gold |
| 05 | The Arena — Competitive coding | Contest timer, Accepted verdicts, the podium with the other finalists — then up through a gold ring | crimson |
| 06 | In the Open — Open source | Floating island: contribution graph, a commit tree, repos in orbit — then a skydive | GitHub green |
| 07 | The Next Chapter — Contact | Dawn hilltop, one big candle and six small ones in the chapter colours | dawn |

Visitors can jump anywhere: the **Journey** map, the colour-coded progress rail, `←`/`→` between stops,
`M` for the map, and deep links like `/story/#candles`, `/story/#engineer-pipeline`, `/story/#contact`.

### Edit the words

Every line of story text, the chapter titles and colours live in **`src/lib/story/content.js`**.
It reads facts from `src/lib/data.js` (role, company, projects, achievements) — edit those there.

### The 3D me (and everyone else)

People are built in code in `src/lib/story/world/character.js` — no model files to download:

- a sculpted head (brow ridge, eye sockets, cheekbones, nose, lips, jaw, ears) with real eyes,
  brows, and hair and beard grown as shells over the scalp;
- a body lofted as continuous surfaces with smooth weights at every joint, so elbows, knees, hips
  and the spine bend instead of hinging; clothes are part of the same surface;
- one skinned mesh per person (a single draw call), posed by name: `idle`, `wave`, `hold`, `type`,
  `carry`, `handshake`, `teach`, `cheer`, `clap`, `work`, `laptop`, `drive`, `skydive`, …

My look is **`LOOKS.me`** — matched to my portrait: skin tone, the swept-up black hair, the short
boxed beard, thick brows, black hoodie with a green `</>` print, dark jeans, white sneakers. Change
any of those values there (colours are plain hex). Other people come from `npc(seed, overrides)`.

### Where the 3D lives

```
src/lib/story/world/
  engine.js      renderer, sun shadows, bloom, tone mapping, scroll → camera, chapter culling, adaptive quality
  timeline.js    stitches every chapter's camera shots, colour grade and cuts into one sequence
  kit.js         construction kit: merged meshes, soft foliage, glow material with a brightness cap
  character.js   people: sculpted heads, lofted bodies, skinning, poses, looks
  zones/*.js     one file per chapter: its set, people, lights, camera shots, colour grade, animations
src/lib/components/story/   the HTML layer: panels, HUD, journey map, project shelf, loader
```

Camera shots are listed at the top of each zone file as `{ u, pos, look, fov }`, where `u` is story
position in screens of scroll. Hard cuts between chapters are hidden under colour flashes. Each
chapter's lighting is its `atmosphere` (sky, fog, sun, ambient, bloom, exposure, rim light).

### Light, performance & accessibility

- One sun with real shadows follows the camera's subject; two movable warm lights light interiors
  (the workshop bulbs, the order desk, the office, the candle in my hands).
- Glowing things (signs, bulbs, neon, screens) share a glow material whose brightness is capped
  softly above white, and tone mapping is Khronos PBR Neutral — colours stay true, nothing blows out.
- Bloom runs at half resolution; MSAA is off. If frames drop, quality steps down on its own
  (shadow-map size, then resolution, then bloom).
- Chapters far from the camera are hidden; all shaders compile up front, behind the candle loader.
- `prefers-reduced-motion`: the camera cuts between stops with a fade instead of flying.
- No WebGL: the story renders as a readable, colour-coded page. There's a skip link back to `/`.
- The 3D modules are marked `// @ts-nocheck` (imperative WebGL code, verified by rendering);
  the Svelte components and `content.js` are type-checked.

## The portfolio (home page)

Everything on `/` comes from `src/lib/data.js`. Its effects (particle name, letter portal,
exploded stack, jelly cards, skill helix, gravity footer) are hand-written canvas / CSS 3D in
`src/lib/components/`. Put your résumé at `static/resume.pdf`.

Fonts are self-hosted via Fontsource: Fraunces (display), Hanken Grotesk (body), JetBrains Mono
(labels). The 3D signage uses Hanken Grotesk Bold, converted to `src/lib/story/fonts/hanken-700.typeface.json`.
