import { memo, type CSSProperties } from 'react'
import type { EdgeProps } from '@xyflow/react'
import { palette } from '../../data/schema'
import { pathFor } from '../../graph/geometry'
import { type AssetItem, useGraph } from '../../graph/state'

const weights={main:2,parallel:1.8,check:1.5,support:1.25,feedback:1.6}
function Label({x,y,text,w}:{x:number;y:number;text:string;w:number}) {
  return <g className="edge-label" transform={`translate(${x} ${y})`}>
    <rect x={-w/2} y={-11} width={w} height={22} rx={6}/>
    <text textAnchor="middle" y={4}>{text}</text>
  </g>
}
export const AssetEdge=memo(function AssetEdge({sourceX,sourceY,targetX,targetY,data}:EdgeProps<AssetItem>){
  const {focus,connections,reduced}=useGraph()
  const e=data!.link
  const index=connections.findIndex(link=>link.id===e.id)
  const hot=index>=0
  const {d,length}=pathFor(e.route,{x:sourceX,y:sourceY},{x:targetX,y:targetY})
  const color=palette[e.type][0]
  const dash=e.style==='return'?'10 5':e.style==='transfer'?'6 4':undefined
  const weight=weights[e.kind]+(hot?0.7:0)
  const duration=Math.min(3.8,Math.max(1.2,length/160))
  const review=e.style==='review'
  const partial={pathLength:1000,strokeDasharray:'0 420 160 420'}
  return <g className="asset" data-asset={e.id} data-hot={hot} data-dim={!!focus&&!hot} style={{color}}>
    <path d={d} fill="none" stroke="#101114" strokeWidth={weight+5} />
    <path className="route" fill="none" d={d} stroke="currentColor" strokeDasharray={dash} strokeWidth={weight}/>
    {review&&<>
      <path {...partial} d={d} fill="none" stroke="#101114" strokeWidth={weight+2}/>
      <path pathLength="1000" d={d} fill="none" stroke="currentColor" strokeWidth={weight} strokeDasharray="0 420 37 24 38 24 37 420"/>
      {hot&&<Label x={sourceX+36} y={(sourceY+targetY)/2} text="经审阅" w={60}/>}
    </>}
    {hot&&index<4&&!reduced&&<g className="spark" style={{offsetPath:'path("'+d+'")',animationDuration:duration+'s'} as CSSProperties}>
      <path d="M -13 0 L 0 0" stroke="currentColor" strokeWidth="3" opacity=".65" strokeLinecap="round"/>
      <circle r={3.6} fill="currentColor"/><circle r={2.15} fill="white"/>
    </g>}
    <path d={`M ${targetX-15} ${targetY-4.4} l 8 4.4 -8 4.4 1.6 -4.4 Z`} fill="currentColor"/>
    {e.route==='下方直通'&&<Label x={750} y={551} text="分角色台词表" w={100}/>}
    {e.route==='列间折回'&&<Label x={1360} y={386} text="原片核对" w={75}/>}
  </g>
})
