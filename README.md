# MEETX

MEETX is a private video and audio calling app for family, class, work, and business. It runs in the browser on phones, laptops, and desktops, and it can be installed as an app. Calls travel over the internet. MEETX does not record them.

AURA is the in-app assistant. You can type, or say “ok AURA”, and ask it to open a room, call a saved person, or stay with you while you talk.

## Features

- Video and audio rooms for family, meetings, education, business, and commercial sessions
- Reusable room codes and a copyable invite
- People saved by name and mobile number
- Dial pad with a MeetX video call, a MeetX audio call, and a separate SIM call on a phone that has a dialer
- Incoming-call popup when someone dials a number saved on your MEETX account and the app is open
- In-call chat when the microphone or camera is off
- Call-quality choices: HD, balanced, and saver
- Screen sharing as a separate video track, when the browser allows it
- AURA for voice or text commands. A command is confirmed only after MeetX actually runs it. AURA asks when a name is missing, and a meeting summary uses only the chat already on screen. Audio is not recorded.
- Account sign-in, so rooms and people stay with you
- Installable on a phone or computer home screen

MEETX cannot ring a normal mobile number over the cell network. A SIM call opens the device phone app. An internet call reaches someone only when they are signed in to MEETX, have saved that number, and have the app open.

## Stack

- React 19 and TypeScript
- TanStack Start and TanStack Router
- Vite
- Tailwind CSS 4
- Better Auth
- Postgres, with embedded PGLite when `DATABASE_URL` is not set
- WebRTC for peer-to-peer audio and video

## Project structure

```text
src/routes/            Pages: home, family, meetings, people, messages, settings, call
src/components/meetx/  App shell, dial pad, call screen, AURA, incoming call
src/lib/meetx/         Rooms, contacts, phone numbers, AURA, media
src/lib/multiplayer/   WebRTC room connection
migrations/            Database schema
public/                Icons and static assets
```

## Setup

1. Install Node.js 22 or newer.
2. Clone the repository and install dependencies:

```bash
git clone https://github.com/gauravbachhav3486-web/meetx.git
cd meetx
npm install
```

3. Copy the environment example and edit it:

```bash
cp .env.example .env
```

4. Start the app:

```bash
npm run dev
```

Open the local address printed by the dev server.

## Environment

| Variable | Required | Purpose |
|---|---|---|
| `DATABASE_URL` | No | Postgres connection. If empty, preview uses embedded PGLite. |
| `VITE_AUTH_ENABLED` | No | Set to `false` to turn sign-in off for a local demo. |
| `XAI_API_KEY` | No | Enables hosted AURA replies. Without it, AURA uses built-in replies. |
| `VITE_STUN_URLS` | No | Comma-separated STUN servers for calls across networks. |

Do not commit `.env` or real keys. `.env.example` lists the names only.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build and database migration |
| `npm run typecheck` | TypeScript check |
| `npm run test` | Project tests |
| `npm run lint` | Lint |
| `npm run preview` | Serve the production build locally |

## Deployment

MEETX can be deployed to Vercel.

1. Import `gauravbachhav3486-web/meetx`.
2. Set `DATABASE_URL` to a Postgres database.
3. Set `XAI_API_KEY` only if you want hosted AURA replies.
4. Deploy. The build runs `npm run build`.

After deploy, open the site on a phone and use the browser’s install option to add MEETX to the home screen.

## Screenshots

Screenshots will be added here.

| Screen | Image |
|---|---|
| Home | `docs/screenshots/home.png` |
| Dial pad | `docs/screenshots/dial-pad.png` |
| Incoming call | `docs/screenshots/incoming-call.png` |
| Call | `docs/screenshots/call.png` |

## Contributing

1. Fork the repository.
2. Create a branch from `main`.
3. Keep changes focused, and do not commit secrets or `node_modules`.
4. Open a pull request with a short description of what changed and how to try it.

## License

MEETX is released under the MIT License. See [LICENSE](LICENSE).

Copyright (c) 2026 Gaurav Bachhav
