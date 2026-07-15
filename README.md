# Deepgram in the Real World: Air Traffic Control Demo

## Running the demo

```bash
nvm use
```

npm install

npm run build

npm start

## Choosing an audio source

By default the demo captures from a live radio (a Yaesu FT-991A over USB), but
any input device works. Set `INPUT_DEVICE` in `.env` to a substring of the device
name (see `.env.sample`).

To transcribe an online feed instead of a radio — e.g. a
[LiveATC](https://www.liveatc.net/) stream playing in a browser — route the
system audio into a virtual capture device and point `INPUT_DEVICE` at it:

- **macOS:** [Loopback](https://rogueamoeba.com/loopback/) or
  [BlackHole](https://existential.audio/blackhole/)
- **Linux:** a PulseAudio/PipeWire monitor source
- **Windows:** [VB-Cable](https://vb-audio.com/Cable/)

These virtual devices are usually stereo; the demo captures a single channel, so
they work as-is with no extra configuration.

## Setting up the development environment

nvm use
npm install
npm run dev

### Code formatting

This project uses [Prettier](https://prettier.io/) to keep formatting consistent. The config lives in `.prettierrc`.

**If you use VSCode:** install the [Prettier extension](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode). The repo's `.vscode/settings.json` already enables format-on-save, so your files will be formatted automatically every time you save.

**If you don't use VSCode:** run Prettier from the command line:

```bash
npm run format        # format all files in place
npm run format:check  # check formatting without changing files
```
