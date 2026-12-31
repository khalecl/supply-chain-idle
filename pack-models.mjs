import { readdirSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs'
const dir = 'dist-share/models/'
for (const f of readdirSync(dir).filter(f => f.endsWith('.glb'))) { writeFileSync(dir + f.replace('.glb', '.json'), JSON.stringify({ glb: readFileSync(dir + f).toString('base64') })); unlinkSync(dir + f) }
for (const f of readdirSync('dist-share/assets').filter(f => f.startsWith('index.esm'))) unlinkSync('dist-share/assets/' + f) // Firebase is not used in this build
