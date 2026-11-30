# Pata

**Say the way to your home once. Every rider hears it in their own language.**

Indians give directions to their homes by speaking them: "past the Milma booth, the lane after the temple, blue gate, second floor." Pata keeps that habit and removes the phone calls. You walk from the main road to your gate once, describing the way aloud in Malayalam, Hindi, Tamil, Kannada or English. Pata pins each landmark on your GPS trail at the moment you said it and hands you one link. A rider who opens it hears each turn in their own language as they reach it, and can ask "which gate?" out loud.

Built for **India Runs on Voice** (Scaler × Wispr Flow), Round 2, everyday access track.

- Live app: https://pata-voice.vercel.app
- Demo video: _added at submission_

<img src="docs/home.png" alt="Pata's home page at night: the sample route glows through a tilted city map, with a road sign standing at each landmark in a different language">

<img src="docs/follow.png" width="320" alt="Pata guiding a rider in Hindi along the sample route, with the household's Malayalam words beside the spoken turn">

## Run it

```bash
cp .env.example .env      # optional: add GEMINI_API_KEY
docker compose up --build
# open http://localhost:8080
```

The app starts and shows its main screen with no `.env` at all. Without a key, the **sample route** works end to end (language choice, spoken turns, demo walk, quick questions), and recording or voice questions say "key not set". With a free Google AI Studio key, everything is live.

## The voice flow

**Anyone, at the front door**

Hold one button on the home page and say what you need, in any of the five languages: "I want to record the way to my home", "I'm a delivery rider, show me the way", "how does this work?". Gemini hears the request and the language together, Pata answers aloud in that language, and opens the right screen already set to it. Nobody has to find a menu.

**Household (recorder)**

1. Pick the language you'll speak. Pata answers aloud in it.
2. Tap Start on the main road and walk to your gate, saying each landmark as you pass it. Pata drops a pin on the map each time you start speaking.
3. Tap "I'm at my gate". Gemini reads the recording and returns ordered steps, each pinned where you said it, plus the last few metres (gate, floor, bell, the dog).
4. Pata **reads the route back** to you. Hold the button and correct it by voice: "No, the gate is green" or "step 2 is the mosque, not the temple". It reads the changed step back for confirmation.
5. Share one link on WhatsApp (the message is in your language and in English), or print a gate card: a QR code that says "scan to hear the way to this home" in all five languages, sized for A6.

**Rider (follower)**

1. Open the link and pick the language Pata should speak. The phone's own language is suggested first. "Hear the whole way first" reads every step before you set off, and a slower voice is one tap away.
2. Tap Start. Each step plays when you're within 30 m of its landmark. Reach a later landmark first and Pata skips ahead and says so.
3. Hold the bottom third of the screen and ask anything: "which gate?", "repeat", "next". Answers come only from the household's own words. If they didn't mention it, Pata says so.
4. Within 50 m of the gate, Pata speaks the gate, floor and bell, and shows them on a road-sign panel in the rider's language. Every line Pata speaks is on screen in large type, with the household's own words beside it when the languages differ.

Typing appears nowhere in either flow. Buttons exist as fallbacks: if speech is unclear twice, the rider gets four large buttons (say it again, which gate, which floor, which bell).

## How it works

```mermaid
flowchart LR
  A[Household walks and talks] -->|audio + GPS trail| B[/api/route]
  B -->|audio, schema| G[(Gemini)]
  G -->|steps with said_at seconds| B
  B -->|pin each step on the trail at that second| C[Route JSON]
  C -->|lz-compressed into the URL fragment| L[One link]
  L --> F[Rider's phone]
  F -->|route + language| T[/api/translate] --> G
  F -->|hold-to-talk audio| Q[/api/ask] --> G
  H[Anyone on the home page] -->|hold-to-talk audio| I[/api/intent] --> G
  F -->|browser speech synthesis| E[Earphone]
```

- **Words meet places in code, not in the model.** Gemini returns when each landmark was said (`said_at_s`); the server interpolates the GPS trail at that second. The model never guesses coordinates.
- **The route lives in the link.** It is compressed into the URL fragment, which browsers never send to a server. Pata stores no home locations, and there is no database to breach.
- **Every model reply is checked.** Gemini answers through a JSON schema, the server validates it with Zod and retries once with the validation error attached. A 429, a 5xx or a 20-second stall moves the call to the next model in its tier. Model ids and the key come from the environment.
- **Built for the street.** Push-to-talk beats traffic noise. The screen stays awake while recording and following. A recording made without signal is saved on the phone and sent when signal returns. Once opened, a service worker keeps the app itself available offline. Ten seconds of silence while recording gets a spoken nudge, and the phone buzzes as each landmark is pinned.

## Stack

React 19, TypeScript (strict) and Vite, Leaflet with OpenStreetMap, the browser's MediaRecorder, Geolocation, Wake Lock and Speech Synthesis APIs. The API is six small handlers in `server/handlers.ts`, served by Bun in Docker and as Vercel functions from `api/`. Gemini through `@google/genai`: 3.5 Flash reads recordings and corrections, 3.1 Flash-Lite answers riders in about two seconds, and each call falls through to the next model if one is overloaded (set in `GEMINI_MODELS` and `GEMINI_FAST_MODELS`).

```text
api/          Vercel function entry points, one line each
server/       handlers, Gemini client, prompts, Bun server for Docker
shared/       Zod schemas and geometry used by both sides
src/          the app: screens/, components/, lib/
```

Develop with `just api` and `just dev` in two terminals; `just check` type-checks and lints. `just eval` runs eight property checks against Gemini (route pinning, a spoken correction, Hindi and Tamil scripts, an answered question, a question the household never answered, and two spoken requests at the front door). The six original checks passed 17 of 18 times across three runs; the latest run of all eight passed 7, and the miss came while Gemini 3.5 Flash was rate-limited, so the route fell through to Flash-Lite, which mislabelled the first and last turn. The test audio is synthetic speech, so it holds no one's voice.

## Judging criteria, and where to see them

| Criterion                          | Where it shows                                                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| A pressing problem for many people | Poor addressing costs India an estimated $10–14 billion a year; about 1 crore gig workers find homes for a living (deck, pages 1–2) |
| Truly voice-first                  | Directions in by voice, corrections by voice, questions by voice, turns spoken out; no typing anywhere                              |
| Working build and our own code     | Every line here was written in this round; `docker compose up` runs it with no keys                                                 |
| Deck, code, video and app agree    | The deck describes exactly this flow and these dependencies                                                                         |

## What's next

A native Android app that keeps speaking while Swiggy or Uber is on screen; short links and expiry for households who want them; per-lookup pricing for logistics platforms, free for ambulances; a pilot in one Kochi ward measuring calls per delivery.

## Honest limits

- Spoken output uses the phone's own voices. Android ships Hindi, Malayalam, Tamil and Kannada voices; some desktop browsers lack them and fall back to on-screen text.
- The sample route uses real Kochi streets, but its landmarks and household are made up for the demo, and the app says so.
- The share link carries the route, so it is long. Pata thins the GPS trail to its corners (Douglas-Peucker, 3 m) before encoding, which keeps a long walk's link near 2,000 characters instead of 8,000, but the QR code is still dense: print it at A6 or larger.

Engineered by Arjun Krishnan.
