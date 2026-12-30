# Map Sprint

A lightweight, independent geography game inspired by country-guessing party games. Name the highlighted place before time runs out. Faster correct answers earn more points, and consecutive correct answers increase the multiplier.

## Publish on GitHub Pages

1. Create a GitHub repository and upload the **contents** of this folder, including the hidden `.github/workflows/pages.yml` file. Keep the folder structure intact.
2. In the repository, open **Settings → Pages → Build and deployment** and choose **GitHub Actions**.
3. Push to the `main` branch or run **Deploy Map Sprint** from the Actions tab. The workflow downloads the map and PeerJS assets, builds the static site and publishes it.
4. Open the URL shown in the deployment job. A project repository normally uses `https://YOURNAME.github.io/REPOSITORY/`. A repository named `YOURNAME.github.io` uses the root URL.

If uploading through the GitHub web interface, check that the hidden workflow file was included. You can also create that file directly in the web editor using its path.

## Run locally

Install Python 3, open a terminal in this folder and run:

~~~sh
python -m http.server 8000
~~~

Open http://localhost:8000. The game first tries local assets and then public CDNs. An internet connection is needed unless you download the assets below. Opening `index.html` directly as a file is unsupported.

To run without CDN requests, create an `assets` directory and download these files into it:

~~~sh
mkdir assets
curl -fL https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-50m.json -o assets/countries-50m.json
curl -fL https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js -o assets/peerjs.min.js
curl -fL https://cdn.jsdelivr.net/npm/peerjs@1.5.5/LICENSE -o assets/peerjs-LICENSE.txt
~~~

## How to play

- Choose a name, round count, time limit and whether to include territories. Start solo or host a room.
- Drag the globe to rotate it, scroll to zoom and use Reset view to return to the highlighted place.
- Type an English country or territory name and submit. Common alternate names and accents are accepted. Incorrect guesses can be retried.
- For multiplayer, share the five-character room code with friends. They join from the lobby. The host starts the match. Up to 12 players can play.
- Each correct answer earns 200–1,000 base points depending on the remaining time. Each consecutive correct answer adds 10% to the multiplier, capped at 2×. A missed round resets the streak.

## Technical notes

The site uses plain HTML, CSS and JavaScript. The globe is rendered with Canvas and uses simplified Natural Earth data distributed by world-atlas. A small supplemental list adds representative points for islands and microstates missing from the map. These points appear as rings. The map is a game visualization and does not establish territorial claims. The pool is based on the dataset and is not guaranteed to match Word Bomb's pool.

Multiplayer uses PeerJS and its public signaling service to establish WebRTC data connections. The host controls the clock and score. Internet access is required for signaling, and some restrictive networks may prevent peer connections. No dedicated game server is required. Host departure ends the room. This is a casual game with no account system or anti-cheat protection. The host sees answers and can control the match.

Natural Earth data is public domain. The world-atlas package and PeerJS are distributed under their respective licenses. This project is independent and is not affiliated with Word Bomb.
