// Node-only compiler. Vite exposes just the return value of project().
import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { resolve } from 'node:path'
import presentation from './presentation.json'
import groups from './subGraphs.json'
import { layers, palette, rowY, statuses, type Kind, type Link, type Module, type Payload, type Pipeline, type Port, type Step, type Socket, type SubGraph } from './schema'

// A checkout needs only the published topology. An editor can also validate
// against the read-only master without exposing its path or contents to Vite.
export const snapshot = resolve('docs', 'pipeline-data.json')
const local = existsSync('.env.local') ? parseEnv(readFileSync('.env.local', 'utf8')) : {}
export const source = resolve(process.env.PIPELINE_SOURCE || local.PIPELINE_SOURCE || snapshot)
export const loadFacts = () => JSON.parse(readFileSync(source, 'utf8').replace(/^\uFEFF/, '')) as Facts

type Facts = {
  macroNodes: {id: string; subPipeline: {steps: {id: string; status?:string}[]}}[]
  edges: {id: string; source: string; target: string; kind: string}[]
}
export function publicFacts(facts: Facts): Facts {
  return {
    macroNodes: facts.macroNodes.map(({id, subPipeline}) => ({
      id, subPipeline: {steps: subPipeline.steps.map(({id,status}) => ({id,status}))},
    })),
    edges: facts.edges.map(({id,source,target,kind}) => ({id,source,target,kind})),
  }
}
type Presentation = {
  modules: Record<string, {
    order: number; title: string; role: string; tags: string[]; accent: string; x: number; y: number
    titleWrap?:number; roleWrap?:number
    steps: Record<string, string>
    ports: Record<string, {row: number; label: string; type: string; external?: boolean}>
  }>
  links: Record<string, {fromPort: string; toPort: string; caption: string; route: string; style: string; secondary?: string}>
}
function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error('展示数据校验失败 · ' + reason)
}
function copyText(value: string, limit: number) {
  check(typeof value === 'string' && value.trim().length && value.length <= limit &&
    /^[\p{L}\p{N} ,.，。、（）·+\-]+$/u.test(value) &&
    (value === 'Three.js' || !/中杯|showcaseSlots|localhost|\.\w{2,5}$|\d+\.\d+\.\d+\.\d+/.test(value)), '不允许的展示文案')
  return value
}
function payload(value: string): Payload {
  check(Object.hasOwn(palette,value), '未知载荷')
  return value as Payload
}
function exact(config: object, ids: string[], where: string) {
  check(Object.keys(config).length === ids.length && ids.every(id => Object.hasOwn(config,id)), where + ' 配置与事实不匹配')
}
type LocalConfig = {
  note:string
  inputs:{key:string; label:string; type:string; port:string|null}[]
  outputs:LocalConfig['inputs']
  steps:Record<string,{output:string; row:number; col:number}>
  edges:{from:string; to:string; type:string; optional?:boolean; label?:string; lane?:number}[]
}
function compileGraph(id:string,g:LocalConfig,steps:Step[],ports:Port[]):SubGraph{
  const sockets=(list:LocalConfig['inputs'],side:'in'|'out'):Socket[]=>{
    const keys=new Set<string>()
    return list.map(({key,label,type,port})=>{
      check(/^[a-z][a-z-]*$/.test(key)&&!keys.has(key),id+' 子图接口重复或非法')
      keys.add(key)
      check(port===null||ports.some(p=>p.id===port&&port.startsWith(side+':')),id+' 缺失宏观端口 '+port)
      return {key,label:copyText(label,8),type:payload(type),port}
    })
  }
  const inputs=sockets(g.inputs,'in'),outputs=sockets(g.outputs,'out')
  check(ports.every(p=>[...inputs,...outputs].some(s=>s.port===p.id)),id+' 子图遗漏宏观接口')
  const refs=new Map(steps.map(s=>[s.id,s.col]))
  const ids=new Set<string>()
  const edges=g.edges.map(({from,to,type,optional,lane,label})=>{
    const input=inputs.find(s=>'in:'+s.key===from),output=outputs.find(s=>'out:'+s.key===to)
    check((input||refs.has(from))&&(output||refs.has(to))&&!(input&&output),id+' 子图悬空边')
    check((!input||input.type===type)&&(!output||output.type===type),id+' 子图载荷错误')
    check((refs.get(from)??-1)<(refs.get(to)??Infinity),id+' 子图连接必须向右')
    check(lane===undefined||Number.isFinite(lane),id+' 子图通道坐标无效')
    const key='local:'+id+':'+from+'>'+to
    check(!ids.has(key),id+' 重复的子图连接')
    ids.add(key)
    return {id:key,source:input?id+':in':from,target:output?id+':out':to,
      fromPort:input?.key??'to:'+to,toPort:output?.key??'from:'+from,
      type:payload(type),optional:optional===true,lane,label:label?copyText(label,16):undefined}
  })
  check(steps.every(s=>edges.some(e=>e.target===s.id)&&edges.some(e=>e.source===s.id)),id+' 子步骤缺输入或输出')
  return {note:copyText(g.note,60),inputs,outputs,edges}
}
export function project(facts: Facts, view: Presentation = presentation, local:Record<string,LocalConfig> = groups): Pipeline {
  const used = new Set<string>()
  const claim = (id: string) => {
    check(typeof id === 'string' && /^[a-z][a-z0-9-]*$/.test(id), '非法 ID')
    check(!used.has(id), '重复 ID ' + id)
    used.add(id)
    return id
  }
  const orders = new Set<number>()
  const modules = facts.macroNodes.map((raw): Module => {
    const id = claim(raw.id)
    const item = view.modules[id]
    check(item && Number.isSafeInteger(item.order) && !orders.has(item.order), id + ' 缺模块或序号重复')
    orders.add(item.order)
    check(Number.isFinite(item.x) && Number.isFinite(item.y) && item.tags.length <= 2, id + ' 布局或标签')
    const g=local[id]
    check(g,id+' 缺少子图')
    const occupied=new Set<string>()
    const steps = raw.subPipeline.steps.map((s):Step => {
      const stepId=claim(s.id)
      const p=g.steps[stepId]
      check(p&&Number.isInteger(p.col)&&p.col>=0&&Number.isFinite(p.row),stepId+' 缺少子步骤布局')
      const pos=p.col+':'+p.row
      check(!occupied.has(pos),stepId+' 位置重叠')
      occupied.add(pos)
      const status=s.status&&Object.hasOwn(statuses,s.status)?s.status as Step['status']:'unknown'
      return {id:stepId,title:copyText(item.steps[stepId],24),output:copyText(p.output,13),col:p.col,row:p.row,status}
    })
    exact(g.steps,steps.map(s=>s.id),id+' 子步骤')
    exact(item.steps,steps.map(s => s.id),id)
    const slots = new Set<string>()
    const ports = Object.entries(item.ports).map(([key,p]) => {
      const slot = key.split(':')[0] + p.row
      check(/^(in|out):[a-z][a-z-]*$/.test(key) && Number.isInteger(p.row) && rowY[p.row-1] &&
        !slots.has(slot), id + ' 端口错误或占位重复 ' + key)
      slots.add(slot)
      return {id:key,row:p.row,type:payload(p.type),label:copyText(p.label,8),external:p.external === true}
    })
    return {id,order:item.order,title:copyText(item.title,20),role:copyText(item.role,30),
      titleWrap:Number.isInteger(item.titleWrap)?item.titleWrap:undefined,
      roleWrap:Number.isInteger(item.roleWrap)?item.roleWrap:undefined,
      tags:item.tags.map(tag=>copyText(tag,16)),accent:payload(item.accent),x:item.x,y:item.y,steps,ports,
      subGraph:compileGraph(id,g,steps,ports)}
  }).sort((a,b)=>a.order-b.order)
  const index = new Map(modules.map(m=>[m.id,m]))
  const connected = new Set<string>()
  function bind(id: string, key: string, direction: 'in'|'out') {
    const node = index.get(id)
    check(node, '悬空边 · 模块 ' + id)
    const port = node.ports.find(p=>p.id===key)
    check(port && key.startsWith(direction+':') && !port.external,id + ' 缺失端口或方向错误 ' + key)
    connected.add(id+':'+key)
    return port.type
  }
  const links = facts.edges.map((e): Link => {
    const id = claim(e.id)
    check(Object.hasOwn(layers,e.kind),id + ' 未知图层')
    const link = view.links[id]
    check(link, id + ' 缺乏接线配置')
    const type = bind(e.source,link.fromPort,'out')
    check(type === bind(e.target,link.toPort,'in'),id + ' 载荷不匹配')
    check(['solid','transfer','review','return'].includes(link.style) &&
      /^(中线|上行|下行|下方直通|上行核对|列间折回|U[1-5]|B[1-4])$/.test(link.route),id + ' 路由或线型错误')
    return {id,source:e.source,target:e.target,kind:e.kind as Kind,type,
      secondary:link.secondary ? payload(link.secondary) : undefined,
      fromPort:link.fromPort,toPort:link.toPort,caption:copyText(link.caption,34),
      route:link.route,style:link.style as Link['style']}
  })
  exact(view.modules,modules.map(m=>m.id),'模块')
  exact(local,modules.map(m=>m.id),'子图')
  exact(view.links,links.map(e=>e.id),'连线')
  for (const m of modules) for (const p of m.ports)
    check(p.external || connected.has(m.id+':'+p.id),m.id + ' 孤立端口 ' + p.id)
  return {modules,links}
}
