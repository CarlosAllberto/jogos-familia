<div align="center">

# Jogos da Família

**Party games for the living room: the TV shows the game, a phone is the controller.**

![Web](https://img.shields.io/badge/platform-web-black)
![React 19](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-7-3178c6)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff)
![Static site](https://img.shields.io/badge/backend-none-lightgrey)
[![License MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[Features](#features) • [Install](#install) • [Usage](#usage) • [Deploy](#deploy) • [How it works](#how-it-works) • [Add a game](#add-a-game) • [Limitations](#limitations)

English • <a href="README.pt-BR.md">Português</a>

</div>

A small platform of family games played on a TV, with a phone as the controller. The first game is **Jogo da Forca** (hangman), in Brazilian Portuguese, with a scribbled notebook look and a very ugly, very funny stickman.

The TV opens the site, shows a QR code and becomes the host. The phone scans it and talks to the TV directly over WebRTC (PeerJS). There is no server, account or database: it is a static site.

<p align="center">
  <img src="docs/screenshots/tv-lobby.jpg" alt="TV screen with the QR code taped on the notebook page and three steps to start" width="49%">
  <img src="docs/screenshots/tv-game.jpg" alt="TV during a round: the stickman on a chair, the hidden word and the letters already tried" width="49%">
</p>
<p align="center">
  <img src="docs/screenshots/phone-setup.jpg" alt="Phone choosing the level and the theme" width="24%">
  <img src="docs/screenshots/phone-game.jpg" alt="Phone keyboard with right letters highlighted and wrong letters crossed out" width="24%">
</p>

## Features

- **Phone as controller:** scan the QR code, pick a theme and tap letters. One phone at a time; a second phone gets a friendly notice.
- **The TV is in charge:** game state lives on the TV. The phone only sends actions, and every message is validated.
- **Reconnects by itself:** if the phone locks or the Wi-Fi blinks, it comes back to the same round. If the TV reloads, the phone says so and asks for the new code.
- **For the whole family:** a kid level with short words, big buttons (56px or more), icon and text on every button, a **Letras maiores** option and no timer.
- **TV remote friendly:** everything on the TV works with the arrow keys and OK.
- **Funny reactions:** the stickman stands on a chair that loses a piece on each error, kicks it away when you win and floats away as a winged ghost when you lose.
- **Synthesized sounds:** every sound is made with the Web Audio API at runtime, so there are no audio files and no licenses to track. Mute and volume are always visible.
- **Accents handled:** tapping A reveals Á, Â, Ã and À; the word keeps its accents on screen.

## Install

Requirements:

- Node.js 22 or newer
- npm

```bash
git clone <this repo>
cd jogos-familia
npm install
npm run dev -- --host
```

Open the **Network** address that Vite prints (for example `http://192.168.0.10:5173`) on the TV or computer, not `localhost`. The QR code uses the address the TV opened, so with `localhost` the phone would not find it. The phone must be on the same Wi-Fi.

Other scripts:

| Command | What it does |
| --- | --- |
| `npm test` | Runs the game logic and message validation tests (Vitest) |
| `npm run build` | Type-checks and builds the static site into `dist/` |
| `npm run preview` | Serves the built site locally |
| `npm run lint` | Runs Oxlint |

## Usage

| Where | Action | How |
| --- | --- | --- |
| TV | Start and turn on the sound | Press **Começar** (<kbd>OK</kbd> on the remote) |
| Phone | Join the game | Scan the QR code, or open `/controle` and type the 4 letters shown on the TV |
| Phone | Pick who plays and the theme | **Criança** or **Normal**, then a theme or **Surpresa**, then **Começar** |
| Phone | Guess a letter | Tap it on the A to Z keyboard |
| Phone | Get a hint | **Dica**: reveals one letter and counts as one error, once per round |
| Phone | Guess the whole word | **Chutar palavra**, type it, **Chutar**, confirm |
| Phone | Next round or other theme | **Nova rodada** or **Trocar tema** |
| TV | Move between buttons | <kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> and <kbd>OK</kbd> |

Routes:

- `/` is the TV.
- `/controle?sala=XXXX` is the phone controller.
- `/teste-boneco` is a lab page to try every stickman reaction and sound.

## Deploy

The site is fully static, so any static host works. On Vercel:

1. Import the repository in Vercel. It detects Vite: build command `npm run build`, output directory `dist`.
2. Deploy. [`vercel.json`](vercel.json) rewrites every path to `index.html`, so `/controle` works when opened straight from the QR code.

Or from the terminal:

```bash
npx vercel --prod
```

> [!NOTE]
> The TV and the phone meet through the free public PeerJS signaling server. After that, the game data goes directly between the two devices.

## How it works

```
src/
├── platform/              shared by every game
│   ├── transport.ts       Transport interface, PeerJS implementation, 4-letter codes
│   ├── connection.ts      useHost (TV) and useController (phone): one phone, reconnection
│   ├── game.ts            GameModule type: what a game must provide
│   ├── audio.ts           synthesized sounds, mute and volume saved in localStorage
│   ├── prefs.ts           bigger text, Wake Lock, vibration
│   ├── ui.tsx             PaperButton, ConfirmModal, PageTurn
│   └── theme/tokens.css   notebook colors, fonts and AlignUI overrides
├── games/
│   ├── index.ts           list of games
│   └── forca/             hangman: logic, messages, TV screen, phone screen, stickman
├── pages/                 TvPage, ControllerPage, StickmanTest
└── components/ui/         AlignUI base components (button, modal)
```

- **Two layers:** the platform handles the code, QR, connection, reconnection, audio and theme. A game only gets a `link` to send and receive its own messages; it never sees PeerJS.
- **Pure game logic:** [`logic.ts`](src/games/forca/logic.ts) is a reducer with no React and no network, so it is fully covered by tests.
- **Validation at the edge:** [`messages.ts`](src/games/forca/messages.ts) parses everything that comes from the phone and drops anything unexpected. The phone never receives the secret word.
- **Full state, not diffs:** the TV sends the whole public state on every change and whenever the phone joins or comes back, so a reconnect needs no special handling.

## Add a game

1. Create `src/games/<id>/` with a TV screen and a phone screen:

   ```tsx
   // src/games/quiz/index.ts
   import type { GameModule } from '@/platform/game'
   import { TvScreen } from './TvScreen'
   import { ControllerScreen } from './ControllerScreen'

   export const quiz: GameModule = { id: 'quiz', title: 'Quiz', Tv: TvScreen, Controller: ControllerScreen }
   ```

2. On the TV screen, keep the state and talk through `link`:
   - `link.onMessage(cb)`: messages from the phone. Validate them before using them.
   - `link.send(msg)`: send state to the phone.
   - `link.onJoin(cb)`: the phone arrived or came back. Send the full state here.
3. On the phone screen, use `link.send(msg)` for actions and `link.onMessage(cb)` for the state. The last message is replayed to new listeners, so a screen that mounts late still gets the state.
4. Add it to [`src/games/index.ts`](src/games/index.ts).

Use the forca as the reference: [`TvScreen.tsx`](src/games/forca/TvScreen.tsx), [`ControllerScreen.tsx`](src/games/forca/ControllerScreen.tsx) and [`messages.ts`](src/games/forca/messages.ts).

## Limitations

- **One game for now:** there is no game menu yet; the platform always opens the first game in the list.
- **One phone at a time:** no multiplayer.
- **Needs internet:** the public PeerJS server is used to connect, and the fonts come from Google Fonts. If the PeerJS server is down, the TV shows that there is no internet for the game.
- **Strict networks:** some corporate or guest Wi-Fi networks block WebRTC between devices.
- **No timer mode:** the game has no timer.
- **Score resets with the TV:** wins and losses live in the TV's memory and reset when the page reloads.
