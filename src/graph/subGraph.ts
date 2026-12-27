import { Position, type Edge, type Node, type Rect } from '@xyflow/react'
import type { Module, Link, LocalLink, Payload, Socket, Step } from '../data/schema'
import {routePath} from './geometry'

// Seed React Flow's first frame with the same anchors used by the DOM handles.
// This keeps the routes visible while the new graph is being measured.
export function anchor(id:string,top:number,right:boolean,width:number):NonNullable<Node['handles']>[number]{
  return {id,x:right?width:0,y:top,width:0,height:0,
    position:right?Position.Right:Position.Left,type:right?'source':'target'}
}
export type Pin={id:string;top:number;type:Payload;right:boolean}
type InterfaceRow=Socket & {top:number;hidden:boolean;origin:string;hint:string}
export type StepNodeItem=Node<{step:Step;serial:string;accent:Payload;pins:Pin[]},'step'>
export type BoundaryItem=Node<{side:'in'|'out';sockets:InterfaceRow[];accent:Payload},'boundary'>
export type DetailEdge=Edge<{link:LocalLink;endInset:number},'detail'>
export type DetailItem=StepNodeItem|BoundaryItem
export type DetailGraph={nodes:DetailItem[];edges:DetailEdge[];bounds:Rect}
const stepWidth=208,stepHeight=128,gap=64,boundaryWidth=164
const dx=stepWidth+gap
export const two=(i:number)=>String(i).padStart(2,'0')

export function subGraph(module:Module,all:Module[],links:Link[],shown:Link[]):DetailGraph{
  const {steps,id,accent}=module
  const {edges,inputs,outputs}=module.subGraph
  const cols=Math.max(...steps.map(s=>s.col))+1
  const centers=steps.map(s=>s.row*184)
  const mid=(Math.min(...centers)+Math.max(...centers))/2
  const rightX=boundaryWidth+gap+cols*dx
  const boundary=(side:'in'|'out',rows:Socket[]):BoundaryItem=>{
    const incoming=side==='in'
    const height=54+rows.length*40
    const sockets=rows.map((row,i)=>{
      const relations=links.filter(l=>incoming?l.target===id&&l.toPort===row.port:l.source===id&&l.fromPort===row.port)
      const neighbors=relations.map(l=>all.find(n=>n.id===(incoming?l.source:l.target))!)
      const hidden=relations.some(l=>!shown.includes(l))
      const origin=neighbors.length>1?'多路':neighbors.length?two(neighbors[0].order):row.port?'外部':'本地'
      const names=neighbors.map(n=>two(n.order)+' '+n.title)
      const hint=[names.join('、')||origin,row.label,hidden?'总图已隐藏':''].filter(Boolean).join(' · ')
      return {...row,top:68+40*i,hidden,origin,hint}
    })
    return {id:id+':'+side,type:'boundary',width:boundaryWidth,height,
      handles:sockets.map(s=>anchor(s.key,s.top,incoming,boundaryWidth)),
      position:{x:incoming?0:rightX,y:mid-height/2},data:{side,sockets,accent}}
  }
  const left=boundary('in',inputs),right=boundary('out',outputs)
  const portY=(edge:LocalLink,out:boolean)=>{
    if(edge.lane!==undefined)return edge.lane
    const other=out?edge.target:edge.source
    const anchor=other===left.id?left:right
    const step=steps.find(s=>s.id===other)
    if(step)return step.row*184
    return anchor.position.y+anchor.data.sockets.find(s=>s.key===(out?edge.toPort:edge.fromPort))!.top
  }
  const nodes:DetailItem[]=[left,...steps.map((step,i):StepNodeItem=>{
    const pins=(out:boolean):Pin[]=>{
      const routes=edges.filter(e=>(out?e.source:e.target)===step.id).sort((a,b)=>portY(a,out)-portY(b,out))
      return routes.map((e,j)=>({id:out?e.fromPort:e.toPort,top:64+(j-(routes.length-1)/2)*26,type:e.type,right:out}))
    }
    const anchors=[...pins(false),...pins(true)]
    return {type:'step',id:step.id,width:stepWidth,height:stepHeight,
      handles:anchors.map(p=>anchor(p.id,p.top,p.right,stepWidth)),
      position:{x:boundaryWidth+gap+step.col*dx,y:step.row*184-stepHeight/2},
      data:{step,serial:two(module.order)+'.'+two(i+1),accent,pins:anchors}}
  }),right]
  const lanes=edges.flatMap(e=>e.lane===undefined?[]:[e.lane])
  const top=Math.min(...nodes.map(n=>n.position.y),...lanes)
  const bottom=Math.max(...nodes.map(n=>n.position.y+n.height!),...lanes)
  const bounds={x:-32,y:top-82,width:rightX+boundaryWidth+64,height:bottom-top+124}
  // Keep parallel vertical turns in separate tracks within the 64px column gap.
  function inset(link:LocalLink){
    const lane=link.lane
    if(lane===undefined)return 30
    const target=nodes.find(n=>n.id===link.target)!
    const center=target.position.y+target.height!/2
    const above=lane<center
    const outer=edges.filter(e=>e.target===link.target&&e.lane!==undefined&&
      (above?e.lane<lane:e.lane>lane)).length
    return Math.min(44,18+outer*23)
  }
  return {nodes,bounds,edges:edges.map(link=>({
    id:link.id,type:'detail',data:{link,endInset:inset(link)},source:link.source,target:link.target,
    sourceHandle:link.fromPort,targetHandle:link.toPort,zIndex:link.optional?1:2,
  }))}
}

export function localCurve(l:LocalLink,x:number,y:number,ex:number,ey:number,endInset:number){
  const s={x,y},t={x:ex,y:ey}
  const mid={x:(x+ex)/2,y:l.lane??(y+ey)/2}
  if(l.lane===undefined)return {...routePath(s,t),mid}
  const a=x+(l.source.endsWith(':in')&&l.lane-y>100?16:30),b=ex-endInset
  const turns=[]
  if(Math.abs(y-l.lane)>1)turns.push({x:a,y},{x:a,y:l.lane})
  if(Math.abs(ey-l.lane)>1)turns.push({x:b,y:l.lane},{x:b,y:ey})
  return {...routePath(s,t,turns),mid}
}
