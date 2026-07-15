/* Load the .env file. Throws if file not present. */
process.loadEnvFile()

const apiKey = process.env.DEEPGRAM_API_KEY
if (!apiKey) throw new Error('Missing DEEPGRAM_API_KEY in environment.')

const deviceName = process.env.INPUT_DEVICE

/* Deepgram settings */
export const API_KEY = apiKey
export const MODEL = 'nova-2-atc'
export const UTTERANCE_END_MS = 1000

/* This demo always uses mono sources so we want but a single channel */
export const CHANNELS = 1

/* Audio input settings */
export const INPUT_DEVICE_NAME = deviceName ? new RegExp(deviceName) : null
export const SAMPLE_RATE = Number(process.env.SAMPLE_RATE ?? 48000)
export const FRAME_SIZE = 1920

/* Which device channel to capture from. Usually 0. Override when the audio
   lands on the right channel (1) or a specific input of a multi-channel
   interface. */
export const FIRST_CHANNEL = Number(process.env.INPUT_CHANNEL ?? 0)
