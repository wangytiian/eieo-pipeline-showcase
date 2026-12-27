import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { loadFacts, project, source, snapshot, publicFacts } from '../src/data/project'
import { defaults, layers, statuses, type Kind } from '../src/data/schema'
import groups from '../src/data/subGraphs.json'
import config from '../src/data/presentation.json'
import { endpoints,pathFor } from '../src/graph/geometry'

const raw=loadFacts()
const published=JSON.parse(readFileSync(snapshot,'utf8'))
assert.deepEqual(published,publicFacts(raw),'公开拓扑与只读源不一致或包含未许可字段')
const graph=project(raw)
const {modules,links}=graph
const steps=modules.flatMap(m=>m.steps)
assert.equal(modules.length,7)
assert.equal(steps.length,29)
assert.equal(links.length,17)
assert.deepEqual(modules.map(m=>m.subGraph.edges.length),[8,8,9,7,11,8,9])
assert.deepEqual(modules.map(m=>m.steps.length),[4,4,4,4,5,4,4])
for(const m of modules)for(const link of m.subGraph.edges){
  if(link.optional)assert(link.label,link.id+' 可选路径缺少说明')
}
assert.deepEqual(Object.keys(layers).map(k=>links.filter(e=>e.kind===k).length),[5,1,2,5,4])
assert.equal(links.filter(e=>defaults[e.kind]).length,8)
for (const base of new Set([dirname(snapshot),dirname(source)])) {
  const doc=(name:string)=>readFileSync(join(base,name),'utf8').split(/\r?\n/)
  const titles=doc('升维命名对照表_v2.md'), spec=doc('DESIGN_SPEC_v2.md')
  for(const item of [...modules,...steps]){
    const target=titles.find(line=>line.startsWith('|')&&line.includes('`'+item.id+'`'))
    assert(target?.includes('**'+item.title+'**'),item.id+' 标题与定稿不符')
    if('output' in item)assert(target?.includes('| '+item.output+' | '+statuses[item.status]+' · '),item.id+' 产出或状态与定稿不符')
  }
  for(const e of links){
    const target=spec.find(line=>line.startsWith('| `'+e.id+'`'))
    const slot=(id:string,key:string,side:string)=>{
      const m=modules.find(n=>n.id===id)!
      const port=m.ports.find(p=>p.id===key)!
      return String(m.order).padStart(2,'0')+'.'+side+port.row+' '+port.label
    }
    assert(target?.includes(slot(e.source,e.fromPort,'R')+' → '+slot(e.target,e.toPort,'L')),e.id+' 端口与设计稿不符')
    assert(target?.includes('| `'+e.kind+'` |') && target.endsWith('| '+e.route+' |'),e.id+' 图层或通道不符')
    const {s,t}=endpoints(graph,e)
    assert(!pathFor(e.route,s,t).d.includes('NaN'))
  }
}
for(const kind of Object.keys(layers) as Kind[])assert(links.find(e=>e.kind===kind))
const negative=(mutate:(r:typeof raw,c:typeof config)=>void,reason:RegExp)=>{
  const r=structuredClone(raw),c=structuredClone(config)
  mutate(r,c)
  assert.throws(()=>project(r,c),reason)
}
negative(r=>r.macroNodes.push(r.macroNodes[0]),/重复 ID/)
negative(r=>r.edges.push(r.edges[0]),/重复 ID/)
negative(r=>{r.macroNodes[1].subPipeline.steps[0].id='story-1'},/重复 ID/)
negative(r=>{r.edges[0].source='unknown'},/悬空边/)
negative((_,c)=>{c.links['story-to-assets'].toPort='in:missing'},/缺失端口/)
negative((_,c)=>{c.modules.voice.title='https://example.invalid/path'},/不允许/)
negative(r=>{r.edges[1].kind='unknown'},/未知图层/)
const badGroup=(change:(g:typeof groups)=>void,reason:RegExp)=>{
  const g=structuredClone(groups)
  change(g)
  assert.throws(()=>project(raw,config,g),reason)
}
badGroup(g=>g.assets.edges.push(g.assets.edges[0]),/重复的子图连接/)
badGroup(g=>{g.voice.edges[0].from='in:gone'},/子图悬空边/)
badGroup(g=>{g.review.inputs[0].port='in:missing'},/缺失宏观端口/)
badGroup(g=>{g.previs.note='D:/private.png'},/不允许/)
const dirty=structuredClone(raw)
Object.assign(dirty.macroNodes[0].subPipeline,{showcaseSlots:['sensitive-test.wav']})
Object.assign(dirty.macroNodes[1],{title:'PRIVATE',hrSummary:'sensitive'})
assert.deepEqual(project(dirty),graph)
assert.deepEqual(publicFacts(dirty),published)
console.log('PASS · 7 modules · 29 step names, outputs and statuses · 60 local connections · 17 edges · 8 default · 34 endpoint references verified · negative tests OK')
