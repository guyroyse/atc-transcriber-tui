# AGENTS.md

Context for agents working in this repo.

## What this is

A small demo — **"Deepgram in the Real World: Air Traffic Control"**. It captures
live audio from an input device (a radio, a microphone, or a virtual loopback of an
online feed), streams it to Deepgram's real-time speech-to-text API, and prints
timestamped utterances to the console. It uses Deepgram's `nova-2-atc` model, which
is tuned for air traffic control radio chatter.

This is demo/teaching code, not a production service. Keep it small, readable, and
easy to follow when explaining it to an audience.

## Layout

- `src/main.ts` — orchestration: open the Deepgram connection, wire up the
  message/error handlers, buffer finalized fragments into utterances, then open the
  audio stream and pump PCM frames to Deepgram. `SIGINT` (Ctrl-C) tears everything
  down cleanly.
- `src/config.ts` — loads `.env` via `process.loadEnvFile()` and exports typed
  constants. Throws early if `DEEPGRAM_API_KEY` is missing.
- `src/audify.ts` — the audio module. Wraps the `audify` package (CommonJS with
  dynamic exports Node's ESM loader can't see, so it's pulled in via `createRequire`
  and re-exported) and owns all audio concerns: `findInputDevice`,
  `openAudioStream`, the `RtAudio` value/type, and the derived `RtAudioDeviceInfo`
  type. Import audio stuff from here, not from `audify` directly.

## Audio + Deepgram pipeline

Audio is captured as `RTAUDIO_SINT16` (linear16 PCM) at `SAMPLE_RATE`
(default 48000), in `FRAME_SIZE = 1920` sample frames. `CHANNELS = 1` — RtAudio
captures a single channel off the device (which one is `FIRST_CHANNEL`, from
`INPUT_CHANNEL`, default 0), so mono (a radio) and stereo (a browser loopback)
sources both work with no mixing on our side. Each frame's PCM buffer goes straight
to `sendMedia(...)`. The Deepgram connection's `encoding`, `sample_rate`, and
`channels` must match the capture stream or transcription garbles.

Segmentation into utterances is driven **only** by `UtteranceEnd` (word-gap based,
noise-robust); `speech_final` is deliberately ignored because `endpointing`'s 10ms
default fragments transmissions on a noisy radio feed. Tune via `UTTERANCE_END_MS`
in `config.ts` (min 1000).

Note the connection lifecycle: `client.listen.v1.connect(...)` builds the socket
but does **not** open it. You must call `connection.connect()` and then
`await connection.waitForOpen()` before sending media.

## Running it

Requires Node 24 (`nvm use` reads `.nvmrc`).

```bash
nvm use
npm install
cp .env.sample .env     # then fill in DEEPGRAM_API_KEY
npm run dev             # tsx watch, dev loop
# or
npm run build && npm start
```

`.env` config (see `.env.sample`):
- `DEEPGRAM_API_KEY` — required.
- `INPUT_DEVICE` — optional substring matched against device names (first match
  wins, errors if none found). Defaults to the system default input device.
- `SAMPLE_RATE` — optional, defaults to 48000.
- `INPUT_CHANNEL` — optional device channel to capture from, defaults to 0.
  Override for audio on the right channel (1) or a specific input of a
  multi-channel interface.

You need a working microphone / input device for this to do anything.

## Conventions

- ESM, TypeScript, strict mode (including `noUnusedLocals` / `noUnusedParameters`).
- Prettier enforces formatting (`.prettierrc`); VSCode formats on save. Run
  `npm run format` / `npm run format:check` otherwise. Follow the existing style:
  no semicolons, single quotes.
- Guy has a personal TypeScript style — match the surrounding code.

## Heads up

- `ink` and `react` are in `dependencies` but not yet used. They're there for a
  planned terminal UI to replace the raw `console.log` output — don't assume the
  demo currently renders anything fancy.
