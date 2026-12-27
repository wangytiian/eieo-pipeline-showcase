import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {source} from '../src/data/project'

const files=readdirSync('dist',{recursive:true,encoding:'utf8'}).filter(p=>p!=='assets')
assert(files.some(f=>f.endsWith('.js')) && files.includes('index.html'))
const original=JSON.parse(readFileSync(source,'utf8').replace(/^\uFEFF/,''))
const privateStrings:string[]=[]
function inspect(value:unknown) {
  if(typeof value==='string'&&value.length>=24) privateStrings.push(value)
  if(value&&typeof value==='object') Object.values(value).forEach(inspect)
}
inspect(original)
for(const name of files){
  assert(/\.(html|js|css)$/.test(name),'Unexpected file: '+name)
  const bundle=readFileSync(join('dist',name),'utf8')
  const deny=/showcaseSlots|caseTimeline|projectMeta|evidenceRefs|pipeline-data\.json|中杯|黑蜜|卡杜艾|立绘图|[a-z]:[\\/]Users[\\/]|localhost:\d+|127\.0\.0\.1:\d+|\.(wav|flac|mp[34]|m4a|webm|mov|glb)\b|data:(audio|video)\//i
  assert(!deny.test(bundle),'Forbidden string found in '+name+' '+bundle.match(deny)?.[0])
  assert(!privateStrings.some(s=>bundle.includes(s)),'Unfiltered source field in '+name)
}
console.log('PASS · dist contains HTML/CSS/JS only · no media, raw case text, local URLs or internal paths')
