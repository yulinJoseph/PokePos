import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
mkdirSync('public', { recursive: true })
execFileSync(
  'rustc',
  [
    '--crate-type=cdylib',
    '--edition=2021',
    '--target=wasm32-unknown-unknown',
    '-C',
    'opt-level=s',
    '-C',
    'panic=abort',
    '-C',
    'strip=symbols',
    'core/lib.rs',
    '-o',
    'public/boxes.wasm',
  ],
  { stdio: 'inherit' },
)
