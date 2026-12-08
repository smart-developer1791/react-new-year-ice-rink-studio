<div align="center">

# ⛸️ New Year Ice Rink Studio

**Lay out a winter skating course and invite visitors to leave their own line on the ice**

[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Canvas](https://img.shields.io/badge/Canvas-2D-4084AF?style=for-the-badge)](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![MIT License](https://img.shields.io/badge/License-MIT-F7D49A?style=for-the-badge)](LICENSE)

</div>

---

## ✨ Highlights

- Glide through a loop, figure eight, or star with inertial steering, a rounded rink boundary, and two blade marks in the ice.
- Record a timed run and see line precision on completion. Replay the last run or skate alongside a ghost of the fastest run in the current session.
- Place and reorder gates to design a sprint or a loop of up to three laps. Tune the capture radius, grip, ice finish, and skater jacket.
- Save the editable course as JSON and share the playable rink as a single JavaScript file.

## ⛸️ Skate a course

1. Load **Midnight Loop**, **Figure Eight**, or **Northern Star** from **Starting course**.
2. Hold and drag toward a point on the ice. Release to coast. With the rink focused, use the arrows or **W A S D** to steer and **Space** to brake.
3. Start at gate 1 and pass the highlighted gates in order. A loop ends back at the start after the configured laps. A sprint ends at its last gate.
4. Use **Pause**, **Resume**, or **Restart** as needed. **Replay** follows the last completed run and **Ghost** toggles the best-run guide on later attempts.
5. Turn on **Free skate** for an untimed session without gates. Your latest replay and fastest run stay available when you return to the course in the same widget instance.

## 🏁 Build a course

Open **Build course** to drag existing gates. Use **Place gate** and click a spot on the ice, or press Enter to add a gate at center. Use the arrow keys to nudge the selected gate and hold Shift for larger steps.

Use **Move gate earlier**, **Move gate later**, **Make start**, or **Reverse course** to set the order. The editor labels gates that need more spacing and lets you undo a complete drag as one edit. Use **Clear gates** to draw a fresh route.

Open **Course settings** to choose a sprint or loop, set the laps, adjust grip and gate size, and decide whether visitors see the course line or can free skate. Set the title and the New Year greeting shown at the finish. The studio saves the editable draft in the current browser. Use **Project** for a JSON copy.

## 🧩 Add the rink to a website

Choose **Export widget → Download JS**, upload `new-year-ice-rink.js`, and place this snippet on the site.

```html
<div id="new-year-ice-rink"></div>
<script defer src="/assets/new-year-ice-rink.js"
  data-target="#new-year-ice-rink"></script>
```

Set **Script path or URL** to the uploaded file and give each mount a distinct element ID. The script includes the course, simulation, texture, and controls. Shadow DOM keeps the controls inside the widget and the rink adjusts to its container. [Shadow DOM](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_shadow_DOM)

The host page can listen for a completed run.

```js
document.addEventListener('new-year-ice-rink:finish', ({ detail }) => {
  console.log(detail.title, detail.seconds, detail.precision, detail.gates, detail.laps)
})
```

The event reports time to hundredths of a second and line precision from 0 to 100. Replays are separate from timed attempts. For a nonce-based Content Security Policy, set the nonce on the script tag to pass it to the widget stylesheet.

## 🧪 Test the integration

- **Test embed** opens the current course inside a plain HTML page. Toggle the narrow container, try the host controls, and finish a run to see its event.
- **Download test HTML** includes the widget and its ice texture in the page. Open the saved file directly in a browser to test offline.
- Visit `/embed-demo.html` on your dev server or deployed site to skate the default course outside the studio.
- Run `npm test` to check the course geometry, gate detection, inertia, braking, replays, project files, and embed markup.

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| Studio | React 19, TypeScript 5.9, Lucide React, CSS |
| Simulation | Fixed time steps, inertial steering, rounded bounds, swept gate tests |
| Course | Centripetal Catmull–Rom curves and ordered gates |
| Rink | Canvas 2D with cached ice and blade layers |
| Widget | One JavaScript file, Shadow DOM, Pointer Events |
| Build and tests | Vite 8, Node.js 24.14.0, Node.js test runner |
| Hosting | Netlify or Cloudflare Pages |

## 🧱 Architecture

The editor and game share the same 1000 × 600 coordinate system. The course interpolates a smooth line through the gates. The 120 Hz physics step advances velocity and heading, constrains the skater to the rounded boards, and checks the movement segment against the next gate. Precision weights the distance skated near the current leg.

The painter caches the ice texture and perimeter lamps and adds pairs of blade marks as the skater moves. Replays sample the recorded position and heading and interpolate between samples. If the scene moves offscreen or the tab is hidden, the run pauses. [Pointer Events](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events)

```text
react-new-year-ice-rink-studio/
├── public/
│   ├── embed-demo.html
│   └── fonts/
├── src/
│   ├── rink/              # Course geometry, simulation, and renderer
│   ├── runtime/           # Standalone rink and stylesheet
│   ├── studio/            # Project files, export, and editing history
│   ├── ui/                # Course editor and dialogs
│   ├── App.tsx
│   └── index.css
├── tests/
├── netlify.toml
├── wrangler.jsonc
└── vite.config.ts
```

## 🚀 Local Development

Use the Node.js version in [.node-version](.node-version).

```bash
npm ci
npm run dev
```

`npm run build` checks TypeScript and creates `dist/` with the studio, demo page, and one-file runtime. `npm run preview` serves the production output locally.

## 🌐 Deployment

### Netlify

[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start)

Import the GitHub repository and select the production branch.

| Netlify setting | Value |
| --- | --- |
| Base directory | Leave blank for a standalone repository. Set `react-new-year-ice-rink-studio` for a nested project. |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Node.js | `24.14.0` from `.node-version` |

The repository includes [netlify.toml](netlify.toml). [Netlify Vite guide](https://docs.netlify.com/build/frameworks/framework-setup-guides/vite/)

### Cloudflare Pages

[![Deploy to Cloudflare Pages](https://img.shields.io/badge/Deploy_to_Cloudflare_Pages-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://dash.cloudflare.com/?to=/:account/workers-and-pages)

Choose **Create application** → **Continue to Pages** → **Import an existing Git repository**, then select the repository and production branch.

| Pages setting | Value |
| --- | --- |
| Framework preset | React (Vite) |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Root directory | Leave blank for a standalone repository. Set `react-new-year-ice-rink-studio` for a nested project. |

Choose **Save and Deploy**. The output directory is configured in [wrangler.jsonc](wrangler.jsonc). [Cloudflare Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)

## 🖼️ Artwork

The base ice texture was made with the built-in ImageGen tool and prepared as [winter-ice.webp](src/rink/winter-ice.webp). The renderer draws the boards, lamps, course, skater, and live blade marks. The project includes a custom [favicon](public/rink-icon.png).

<details>
<summary>Ice surface prompt</summary>

> Use case: photorealistic-natural. Asset type: wide directly overhead ice surface texture for a winter skating rink simulation. An uninterrupted sheet of real resurfaced ice at blue hour, filling the entire wide 2:1 frame. Fine partly frosted blue-grey ice with subtle cloudy variation and very shallow hairline skate scratches at varied low angles. Soft diffuse cool afternoon light and restrained natural color, bright enough for a course guide to remain legible. Texture only from directly above. No reflections of buildings, boards, edges, scenery, trees, people, footprints, lettering, sport markings, snow piles, large cracks, borders, vignette, or watermark.

</details>

## 📄 License

The code is [MIT](LICENSE). Dependency notices ship with the build. [Inter license](public/fonts/Inter-LICENSE) · [Barlow Condensed license](public/fonts/Barlow-Condensed-LICENSE)
