import { useEffect, useState } from 'react'
import { Box, Text, useApp, useInput, useWindowSize } from 'ink'
import { MODEL } from './config'
import { Transcriber, Utterance, ConnectionStatus } from './transcriber'

type AppProps = {
  transcriber: Transcriber
}

const STATUS_COLOR: Record<ConnectionStatus, string> = {
  connecting: 'yellow',
  listening: 'green',
  error: 'red',
  closed: 'gray'
}

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  connecting: 'connecting…',
  listening: 'listening',
  error: 'error',
  closed: 'closed'
}

/* chrome we can't spend on transcript lines: header box (3), footer (1),
   transcript border (2) */
const RESERVED_ROWS = 6

export function App({ transcriber }: AppProps) {
  const { exit } = useApp()
  const { rows } = useWindowSize()

  const [utterances, setUtterances] = useState<Utterance[]>([])
  const [status, setStatus] = useState<ConnectionStatus>(transcriber.status)
  const [deviceName, setDeviceName] = useState(transcriber.deviceName)
  const [error, setError] = useState<string | null>(null)
  const [startedAt] = useState(() => Date.now())
  const [now, setNow] = useState(() => Date.now())

  useInput((input, key) => {
    if (input === 'q' || (key.ctrl && input === 'c')) exit()
  })

  useEffect(() => {
    const onUtterance = (utterance: Utterance) =>
      setUtterances(current => upsert(current, utterance))

    const onStatus = (next: ConnectionStatus) => {
      setStatus(next)
      setDeviceName(transcriber.deviceName)
    }

    const onError = (message: string) => setError(message)

    transcriber.on('utterance', onUtterance)
    transcriber.on('status', onStatus)
    transcriber.on('error', onError)

    return () => {
      transcriber.off('utterance', onUtterance)
      transcriber.off('status', onStatus)
      transcriber.off('error', onError)
    }
  }, [transcriber])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  const visibleCount = Math.max(1, rows - RESERVED_ROWS)
  const visible = utterances.slice(-visibleCount)
  const committed = utterances.filter(utterance => utterance.done)

  return (
    <Box flexDirection="column" height={rows}>
      <Header deviceName={deviceName} status={status} uptime={now - startedAt} />
      <Box flexGrow={1} borderStyle="round" borderColor="gray" paddingX={1}>
        <Box flexDirection="column">
          {visible.length === 0 ? (
            <Text dimColor>waiting for the first transmission…</Text>
          ) : (
            visible.map(utterance => <Line key={utterance.id} utterance={utterance} />)
          )}
        </Box>
      </Box>
      <Footer count={committed.length} error={error} />
    </Box>
  )
}

type HeaderProps = {
  deviceName: string
  status: ConnectionStatus
  uptime: number
}

function Header({ deviceName, status, uptime }: HeaderProps) {
  return (
    <Box borderStyle="round" borderColor="cyan" paddingX={1} justifyContent="space-between">
      <Text>
        <Text bold color="cyan">
          ATC Transcriber
        </Text>
        <Text dimColor> · {MODEL}</Text>
      </Text>
      <Text>
        <Text dimColor>device </Text>
        <Text>{deviceName || '—'}</Text>
        <Text dimColor> · up {formatUptime(uptime)} · </Text>
        <Text color={STATUS_COLOR[status]}>● {STATUS_LABEL[status]}</Text>
      </Text>
    </Box>
  )
}

function Line({ utterance }: { utterance: Utterance }) {
  const { time, text, interim, confidence, done } = utterance
  const showConfidence = text.length > 0

  return (
    <Text>
      <Text dimColor>{time.toLocaleTimeString()} </Text>
      {showConfidence ? (
        <Text color={confidenceColor(confidence)}>{formatConfidence(confidence)} </Text>
      ) : null}
      <Text>{text}</Text>
      {interim ? (
        <Text dimColor italic>
          {text ? ' ' : ''}
          {interim}
        </Text>
      ) : null}
      {!done ? <Text color="yellow"> ▊</Text> : null}
    </Text>
  )
}

type FooterProps = {
  count: number
  error: string | null
}

function Footer({ count, error }: FooterProps) {
  if (error)
    return (
      <Box paddingX={1}>
        <Text color="red">error: {error}</Text>
      </Box>
    )

  return (
    <Box paddingX={1} justifyContent="space-between">
      <Text dimColor>
        {count} {count === 1 ? 'transmission' : 'transmissions'}
      </Text>
      <Text dimColor>q or ctrl-c to quit</Text>
    </Box>
  )
}

function upsert(utterances: Utterance[], next: Utterance): Utterance[] {
  /* an ended utterance with no finalized text was abandoned interim — drop it */
  if (next.done && next.text.length === 0)
    return utterances.filter(utterance => utterance.id !== next.id)

  const index = utterances.findIndex(utterance => utterance.id === next.id)
  if (index === -1) return [...utterances, next]

  const copy = [...utterances]
  copy[index] = next
  return copy
}

function confidenceColor(confidence: number): string {
  if (confidence >= 0.9) return 'green'
  if (confidence >= 0.75) return 'yellow'
  return 'red'
}

function formatConfidence(confidence: number): string {
  return `${Math.round(confidence * 100)}%`.padStart(4)
}

function formatUptime(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}
