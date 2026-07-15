import { EventEmitter } from 'node:events'
import { DeepgramClient } from '@deepgram/sdk'
import type { listen } from '@deepgram/sdk'
import { RtAudio, findInputDevice, openAudioStream } from './audify'
import {
  API_KEY,
  INPUT_DEVICE_NAME,
  SAMPLE_RATE,
  CHANNELS,
  MODEL,
  UTTERANCE_END_MS
} from './config'

/* A single spoken transmission as it builds up. `text` holds the finalized
   words, `interim` the live tail Deepgram hasn't committed yet. `done` flips
   true when the utterance ends and the line freezes. */
export type Utterance = {
  id: number
  time: Date
  text: string
  interim: string
  confidence: number
  done: boolean
}

export type ConnectionStatus = 'connecting' | 'listening' | 'error' | 'closed'

type TranscriberEvents = {
  status: [ConnectionStatus]
  utterance: [Utterance]
  error: [string]
}

type DeepgramConnection = Awaited<ReturnType<DeepgramClient['listen']['v1']['connect']>>

type Fragment = { text: string; confidence: number }

export class Transcriber extends EventEmitter<TranscriberEvents> {
  deviceName = ''
  status: ConnectionStatus = 'connecting'

  #deepgram: DeepgramClient
  #rtAudio: RtAudio
  #connection: DeepgramConnection | null = null

  #fragments: Fragment[] = []
  #current: Utterance | null = null
  #nextId = 1

  constructor() {
    super()
    this.#deepgram = new DeepgramClient({ apiKey: API_KEY })
    this.#rtAudio = new RtAudio()
  }

  async start() {
    this.#setStatus('connecting')

    const connection = await this.#deepgram.listen.v1.connect({
      model: MODEL,
      encoding: 'linear16',
      sample_rate: SAMPLE_RATE,
      channels: CHANNELS,
      smart_format: 'true',
      numerals: 'true',
      interim_results: 'true',
      utterance_end_ms: UTTERANCE_END_MS
    })
    this.#connection = connection

    connection.on('message', message => {
      if (message.type === 'UtteranceEnd') this.#finishUtterance()
      if (message.type === 'Results') this.#handleResults(message)
    })
    connection.on('error', error => this.fail(String(error)))

    connection.connect()
    await connection.waitForOpen()

    const { id, name } = findInputDevice(this.#rtAudio, INPUT_DEVICE_NAME)
    this.deviceName = name
    openAudioStream(this.#rtAudio, id, data => connection.sendMedia(data))
    this.#rtAudio.start()

    this.#setStatus('listening')
  }

  stop() {
    this.#rtAudio.stop()
    this.#rtAudio.closeStream()
    this.#connection?.close()
    this.#setStatus('closed')
  }

  fail(message: string) {
    this.emit('error', message)
    this.#setStatus('error')
  }

  #setStatus(status: ConnectionStatus) {
    this.status = status
    this.emit('status', status)
  }

  #handleResults(message: listen.ListenV1Results) {
    const alternative = message.channel.alternatives[0]
    const transcript = alternative?.transcript
    if (!transcript) return

    const current = this.#ensureCurrent()

    if (message.is_final) {
      this.#fragments.push({ text: transcript, confidence: alternative.confidence })
      current.text = this.#fragments.map(fragment => fragment.text).join(' ')
      current.interim = ''
      current.confidence = this.#averageConfidence()
    } else {
      current.interim = transcript
    }

    this.emit('utterance', { ...current })
  }

  #ensureCurrent(): Utterance {
    if (this.#current) return this.#current

    this.#current = {
      id: this.#nextId++,
      time: new Date(),
      text: '',
      interim: '',
      confidence: 0,
      done: false
    }
    return this.#current
  }

  #finishUtterance() {
    const current = this.#current
    if (!current) return

    /* an utterance that ended with only interim tail and nothing finalized
       gets emitted empty+done so the UI can drop the abandoned line */
    current.done = true
    current.interim = ''
    this.emit('utterance', { ...current })

    this.#current = null
    this.#fragments = []
  }

  #averageConfidence(): number {
    if (this.#fragments.length === 0) return 0
    const total = this.#fragments.reduce((sum, fragment) => sum + fragment.confidence, 0)
    return total / this.#fragments.length
  }
}
