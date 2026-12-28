# DUEL ARENA

A polished 1v1 browser shooter with server-authoritative movement and combat, private room codes, quick matchmaking, three maps, five weapons, desktop/touch controls, and cross-device play.

## Requirements

- Node.js 18+
- npm
- A modern browser with WebGL 2

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:3000`. To play across devices, open `http://<LAN-IP>:3000` on each device (for example `http://192.168.1.20:3000`).

## Play

### Desktop

- **W A S D**: move
- **Mouse**: aim
- **Left mouse**: fire
- **R**: reload
- **Shift**: sprint
- **Space**: jump
- **1–5**: switch weapons
- **Escape**: pause/resume

### Touch

Use the movement stick, right-side look area, fire, jump, sprint, and reload controls.

### Matchmaking

- **Quick Match** searches for another player using the selected map and mode.
- **Private Arena** creates a room and generates a shareable code, or joins an existing code.
- First player: wait in the arena lobby.
- Second player: join and the match starts automatically.

## Validation

```bash
npm run check
npm start
curl -I http://localhost:3000/
curl -I http://localhost:3000/styles.css
curl -I http://localhost:3000/src/main.js
curl -I http://localhost:3000/vendor/three.module.js
```

Use browser developer tools to confirm no module or WebSocket errors. Test private rooms and quick matchmaking with two separate browser sessions or devices.

## Deploy

A Node host can run this project directly:

```bash
npm install
PORT=3000 npm start
```

Set `PORT` to the platform-provided port. Serve HTTPS for public browser access and use a reverse proxy that supports WebSocket upgrades. Keep the HTTP and WebSocket endpoint on the same origin so `/` and `ws://`/`wss://` routing work automatically.

For Docker platforms, expose the configured `PORT`, enable sticky networking only if the deployment launches multiple app replicas, and run one shared Node process or a Redis-backed match service before horizontally scaling; this build keeps rooms and matchmaking in memory.
