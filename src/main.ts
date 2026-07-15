import { DeepgramClient } from '@deepgram/sdk'
import { RtAudio, findInputDevice, openAudioStream } from './audify'
import {
  API_KEY,
  INPUT_DEVICE_NAME,
  SAMPLE_RATE,
  CHANNELS,
  MODEL,
  UTTERANCE_END_MS
} from './config'

let utteranceFragments: string[] = []

async function main() {
  /* get a deepgram client */
  const deepgramClient = new DeepgramClient({ apiKey: API_KEY })

  /* connect it */
  const deepgramConnection = await deepgramClient.listen.v1.connect({
    model: MODEL,
    encoding: 'linear16',
    sample_rate: SAMPLE_RATE,
    channels: CHANNELS,
    smart_format: 'true',
    numerals: 'true',
    interim_results: 'true',
    utterance_end_ms: UTTERANCE_END_MS
  })

  /* when we receive a transcribed message */
  deepgramConnection.on('message', message => {
    /* handle the end of an utterance */
    if (message.type === 'UtteranceEnd') {
      if (utteranceFragments.length === 0) return null
      const utterance = utteranceFragments.join(' ')
      utteranceFragments = []
      console.log(new Date().toLocaleTimeString(), utterance)
    }

    /* handle final results from deepgram */
    if (message.type === 'Results' && message.is_final) {
      const transcript = message.channel.alternatives[0].transcript
      if (transcript) utteranceFragments.push(transcript)
    }

    /* ignore all other messages */
  })

  /* log deepgram errors */
  deepgramConnection.on('error', error => console.error('deepgram error:', error))

  /* connect to deepgram */
  deepgramConnection.connect()
  await deepgramConnection.waitForOpen()

  /* listen to audio */
  const rtAudio = new RtAudio()
  const { id: deviceId, name: deviceName } = findInputDevice(rtAudio, INPUT_DEVICE_NAME)
  openAudioStream(rtAudio, deviceId, data => deepgramConnection.sendMedia(data))
  rtAudio.start()

  console.log(`listening on ${deviceName} — press Ctrl-C to stop`)

  /* shutdown gracefully */
  process.on('SIGINT', () => {
    rtAudio.stop()
    rtAudio.closeStream()
    deepgramConnection.close()
    process.exit(0)
  })
}

main().catch(error => {
  console.error(error)
  process.exit(1)
})
