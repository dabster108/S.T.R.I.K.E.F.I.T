# readme-media

Local-only tools that make the images in `docs/images/` for the main README. They are not shipped, not imported by the app and not listed in any `package.json`.

| Script | Output | Needs |
|---|---|---|
| `live-gate.mjs` | Nothing on disk: a read-only door between a local site and the live API | Node 18+ |
| `hero-frames.mjs` + `build-gif.py` | `site-tour.gif`: landing page, Monsters, Practice, Story, then the dashboard (101 s, loops) | a running site, Brave, Python 3, ffmpeg |
| `dashboard-shots.mjs` | `landing-hero`, `site-monsters`, `site-practice`, `site-story`, and `dashboard-live`, `-overview`, `-session`, `-scoreboard`, `-player`, `-analytics`, `-compare` (all `.png`, 1440 x 900) | a running site, Brave |
| `monsters-composite.py` | `monsters.jpg` (1600 px wide, three labelled portraits) | Python 3 + Pillow |

`cdp.mjs` drives headless Brave (`BROWSER_BIN` overrides the path). It loads `ws` from `web/backend/node_modules`, so run `npm install` in `web/backend` first.

## Safety

- The pictures use real data, so the site must talk to `live-gate.mjs` and never to the live API itself.
- The gate forwards only GET and HEAD. Anything else gets a 405 and never reaches the server.
- It also refuses `GET /api/players/:name/challenges`, because the backend saves a completed challenge while answering that request. This is why challenges are not in the pictures.
- Player names become `Player 1`, `Player 2` and so on, and `ZZTEST…` names become `Test run`. The numbers are not changed. Check every image for a real name before committing it; a name the gate does not know is not hidden.
- `--replay <sessionId>` plays a recorded fight's own events again as a live session, so the Live Arena has something real to show. The README says it is a replay; keep that sentence.
- Never capture a page that shows a token or a keyed URL.

## Regenerate

Pick a finished fight from the Sessions page and use its id as `ID`. Run each server in its own terminal.

```bash
# terminal 1: the gate, replaying one fight from its 24th second
cd web/tools/readme-media
node live-gate.mjs --api https://<backend> --port 4020 --replay $ID --from 24

# terminal 2: a production build of the site, reading from the gate
cd web/frontend
npx vite build --outDir /tmp/sf-dist
BACKEND_URL=http://localhost:4020 npx vite preview --outDir /tmp/sf-dist --port 5391 --strictPort

# terminal 3: the tour in three parts, then the GIF, then the stills
cd web/tools/readme-media
for part in landing public dash; do
  node hero-frames.mjs --site http://localhost:5391 --session $ID --only $part --out /tmp/tour/$part
done
python3 build-gif.py --frames /tmp/tour/landing /tmp/tour/public /tmp/tour/dash --out ../../../docs/images/site-tour.gif
node dashboard-shots.mjs --site http://localhost:5391 --session $ID
python3 monsters-composite.py
```

Open `http://localhost:4020/gate/restart` to start the replay again. `http://localhost:4020/gate` counts forwarded and refused requests.

The GIF is about 11 MB at 760 px, 5 frames a second and 176 colours. Fewer colours turn the player's ice blue grey, so lower `--fps` or `--width` first. Update the date and the session count in the main README when you retake the stills. Images stay out of Git LFS through `docs/images/.gitattributes`.

## Not produced here

Game screenshots need the Unity editor in Play mode (Game view at 1920x1080, every `SessionReporter` base URL pointed at a dead local port so nothing reaches the live backend). Take them by hand, or with Quest capture or scrcpy.
