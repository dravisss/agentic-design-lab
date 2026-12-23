import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { serve } from '../lib/classico/server.mjs'
const dir = path.resolve('work/demo/.design-lab')
if (!fs.existsSync(dir))
  execFileSync(process.execPath, [
    'bin/adl.mjs',
    'init',
    'work/demo',
    '--portable',
    '--demo',
  ])
serve(dir, Number(process.env.PORT || 4893))
