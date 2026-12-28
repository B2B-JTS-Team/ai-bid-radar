import { readFile, rename, writeFile } from 'node:fs/promises'
import { refreshFeed } from '../server/feed.mjs'

const path = new URL('../public/data/feed.json', import.meta.url)
const temp = new URL('../public/data/feed.json.tmp', import.meta.url)
const previous = JSON.parse(await readFile(path, 'utf8'))
const feed = await refreshFeed(previous)

await writeFile(temp, JSON.stringify(feed, null, 2) + '\n')
await rename(temp, path)

const successful = feed.sources.filter(source => source.state === 'ok').length
console.log('Checked ' + successful + '/' + feed.sources.length + ' sources. Found ' + feed.items.length + ' relevant items.')
if (!successful) process.exitCode = 1
