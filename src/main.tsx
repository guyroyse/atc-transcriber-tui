import { render } from 'ink'
import { App } from './app'
import { Transcriber } from './transcriber'

const ENTER_ALT_SCREEN = '\x1b[?1049h'
const EXIT_ALT_SCREEN = '\x1b[?1049l'

async function main() {
  process.stdout.write(ENTER_ALT_SCREEN)

  const transcriber = new Transcriber()
  const { waitUntilExit } = render(<App transcriber={transcriber} />)

  transcriber.start().catch(error => transcriber.fail(String(error)))

  await waitUntilExit()

  transcriber.stop()
  process.stdout.write(EXIT_ALT_SCREEN)
  process.exit(0)
}

main().catch(error => {
  process.stdout.write(EXIT_ALT_SCREEN)
  console.error(error)
  process.exit(1)
})
