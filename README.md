# World history roadmap

An interactive voxel globe of 250 major historical events (2600 BC – today).
A static site with no build step, so it runs on any static host.

## Deploy to Vercel
Option A, the CLI:
1. Install Node.js, then run `npm i -g vercel`.
2. In this folder, run `vercel` and answer the questions. For a production URL, run `vercel --prod`.

Option B, GitHub:
1. Push this folder to a new GitHub repo.
2. In Vercel: Add New, Project, Import the repo.
   Framework preset: Other. Build command: none. Output directory: `.` (root).

## Run locally
Browsers block data loading from `file://`, so serve the folder:
`python3 -m http.server 8000`, then open http://localhost:8000

## Credits and licences
- three.js r128: MIT (vendor/three/LICENSE).
- Historical borders: aourednik/historical-basemaps, GPL-3.0. Credit is shown in the page.
- Fonts: Departure Mono, Jersey 10 and VT323, SIL Open Font License.
- Event list based on Wikipedia/Wikidata (CC BY-SA). The summaries are original text.
