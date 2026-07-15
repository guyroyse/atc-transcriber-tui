import { createRequire } from 'node:module'

/* audify is CommonJS with dynamically-assigned exports that Node's ESM loader
   can't statically detect, so a named import fails at runtime; pull it in
   through require and re-export the pieces we use. */
const require = createRequire(import.meta.url)
const audify = require('audify') as typeof import('audify')

import { SAMPLE_RATE, CHANNELS, FIRST_CHANNEL, FRAME_SIZE } from './config'

export const { RtAudio, RtAudioFormat } = audify

/* expose the instance type under the same name, so `RtAudio` works as both a
   value and a type at call sites, the way a class would */
export type RtAudio = InstanceType<typeof RtAudio>

/* audify doesn't export its device-info interface, so derive it from the
   getDevices() return type */
export type RtAudioDeviceInfo = ReturnType<RtAudio['getDevices']>[number]

export function findInputDevice(rtAudio: RtAudio, deviceName: RegExp | null): RtAudioDeviceInfo {
  /* Fetch all the input devices. */
  const devices = rtAudio.getDevices().filter(device => device.inputChannels > 0)

  /* Find the default input device. */
  if (!deviceName) {
    const defaultId = rtAudio.getDefaultInputDevice()
    const defaultDevice = devices.find(device => device.id === defaultId)
    if (!defaultDevice) throw new Error('No default input device.')
    return defaultDevice
  }

  /* Find a matching input device. */
  const device = devices.find(device => deviceName.test(device.name))

  /* No input devices found. */
  if (!device) throw new Error(`No input device matching ${deviceName}.`)

  return device
}

export function openAudioStream(
  rtAudio: RtAudio,
  deviceId: number,
  inputCallback: (data: Buffer) => void
) {
  rtAudio.openStream(
    null, // no output device
    { deviceId: deviceId, firstChannel: FIRST_CHANNEL, nChannels: CHANNELS }, // the input device
    RtAudioFormat.RTAUDIO_SINT16, // the encoding, matches linear16 for Deepgram
    SAMPLE_RATE, // also matches Deepgram settings
    FRAME_SIZE, // the number of samples per frame
    'deepgram', // unused in this demo, but required
    inputCallback, // callback when media is ready
    null // not using the frame output callback
  )
}
