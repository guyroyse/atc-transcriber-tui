# Deepgram in the Real World: Air Traffic Control

A small demo that captures live audio from an input device, streams it to [Deepgram](https://deepgram.com/)'s real-time speech-to-text API, and prints timestamped transcripts to the console — one line per spoken transmission.

It's built around air traffic control: it uses Deepgram's `nova-2-atc` model (tuned for ATC radio chatter) and segments the stream the way a radio feed calls for. The original setup transcribes a live radio, but any audio source works — including an online [LiveATC](https://www.liveatc.net/) stream (see [Choosing an audio source](#choosing-an-audio-source)).

## What it does

- Opens a WebSocket connection to Deepgram's streaming transcription API.
- Captures audio from an input device and pumps it to Deepgram as raw PCM.
- Buffers finalized transcript fragments and prints them as one line per utterance, prefixed with a timestamp.
- Breaks utterances on gaps between spoken words, which holds up on noisy radio audio.

## Prerequisites

- **Node 24** (the version in `.nvmrc` — run `nvm use`).
- **A Deepgram API key** — create one at the [Deepgram Console](https://console.deepgram.com/).
- **An audio input device** — a radio, a microphone, or a virtual loopback device (see below).

## Setup

```bash
nvm use                # switch to Node 24
npm install            # install dependencies
cp .env.sample .env    # create your env file, then edit it (see below)
```

Open `.env` and set your API key. At minimum:

```bash
DEEPGRAM_API_KEY=<your deepgram api key>
```

The `.env` file is required — the app exits immediately if it's missing or has no `DEEPGRAM_API_KEY`. See [Configuration](#configuration) for the other settings.

## Running

During development, with auto-reload on file changes:

```bash
npm run dev
```

Or build and run the compiled output:

```bash
npm run build
npm start
```

Either way, the app prints the input device it's listening on and then a timestamped line per transmission. Press **Ctrl-C** to stop.

## Choosing an audio source

By default the demo captures from a live radio (a Yaesu FT-991A over USB), but any input device works. Set `INPUT_DEVICE` in `.env` to a substring of the device name — the first input device whose name matches wins.

To transcribe an online feed instead of a radio — e.g. a [LiveATC](https://www.liveatc.net/) stream playing in a browser — route the system audio into a virtual capture device and point `INPUT_DEVICE` at it:

- **macOS:** [Loopback](https://rogueamoeba.com/loopback/) or [BlackHole](https://existential.audio/blackhole/)
- **Linux:** a PulseAudio/PipeWire monitor source
- **Windows:** [VB-Cable](https://vb-audio.com/Cable/)

These virtual devices are usually stereo; the demo captures a single channel, so they work as-is with no extra configuration.

## Configuration

Runtime settings come from `.env` (see `.env.sample`):

- **`DEEPGRAM_API_KEY`** (required) — your Deepgram API key.
- **`INPUT_DEVICE`** (optional, defaults to the system default input) — substring
  matched against input device names; first match wins, errors if none found.
- **`SAMPLE_RATE`** (optional, defaults to `48000`) — capture sample rate, in Hz.
- **`INPUT_CHANNEL`** (optional, defaults to `0`) — which device channel to
  capture. Override for audio on the right channel (1) or a multi-channel rig.

A few more knobs are hardcoded in [`src/config.ts`](src/config.ts) — change them there if you're modifying the demo:

- `MODEL` — the Deepgram model (`nova-2-atc`).
- `UTTERANCE_END_MS` — silence gap (ms) that ends an utterance; minimum `1000`. Raise it if single transmissions split across lines; it's the floor already if separate transmissions merge.
- `CHANNELS` / `FRAME_SIZE` — audio capture shape; leave these alone for a normal single-source setup.

## Project structure

For developers modifying the demo:

- [`src/main.ts`](src/main.ts) — the entry point and orchestration: opens the Deepgram connection, handles incoming messages (buffering fragments into utterances), opens the audio stream, and shuts down cleanly on Ctrl-C.
- [`src/config.ts`](src/config.ts) — loads `.env` and exports all typed settings.
- [`src/audify.ts`](src/audify.ts) — the audio module. Wraps the native `audify` package and owns device selection (`findInputDevice`) and stream setup (`openAudioStream`). Import audio pieces from here, not from `audify` directly.

## Development

### Code formatting

This project uses [Prettier](https://prettier.io/) to keep formatting consistent. The config lives in `.prettierrc`.

**If you use VSCode:** install the [Prettier extension](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode). The repo's `.vscode/settings.json` already enables format-on-save, so your files are formatted automatically every time you save.

**If you don't use VSCode:** run Prettier from the command line:

```bash
npm run format        # format all files in place
npm run format:check  # check formatting without changing files
```
