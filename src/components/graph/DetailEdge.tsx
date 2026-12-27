import { memo,type CSSProperties } from 'react'
import { type EdgeProps } from '@xyflow/react'
import { palette } from '../../data/schema'
import { localCurve,type DetailEdge as DetailItem } from '../../graph/subGraph'
import { useGraph } from '../../graph/state'

export const DetailEdge=memo(function DetailEdge({sourceX,sourceY,targetX,targetY,data}:EdgeProps<DetailItem>){
  const {connections,reduced,focus}=useGraph()
  const link=data!.link
  const idx=connections.findIndex(e=>e.id===link.id)
  const hot=idx>=0
  const {d,mid,length}=localCurve(link,sourceX,sourceY,targetX,targetY,data!.endInset)
  const labelWidth=(link.label?.length??0)*12+14
  return <g className="asset local-wire" style={{color:palette[link.type][0]}} data-local={link.id}
    data-dim={!!focus&&!hot} data-hot={hot} data-optional={link.optional}>
    <path d={d} stroke="#101114" strokeWidth="6" fill="none"/>
    <path className="route" d={d} fill="none" stroke="currentColor" strokeWidth={hot?2.5:1.7}
      strokeDasharray={link.optional?'6 4':undefined}/>
    <path d={`M ${targetX-14} ${targetY-4} l 7.5 4 -7.5 4 1.3 -4 Z`} fill="currentColor"/>
    {idx>=0&&idx<4&&!reduced&&<g className="spark" style={{offsetPath:'path("'+d+'")',
      animationDuration:Math.min(3.8,Math.max(1.2,length/160))+'s'} as CSSProperties}>
      <path d="M -12 0 L 0 0" stroke="currentColor" strokeWidth="3" opacity=".55" strokeLinecap="round"/>
      <circle r={3} fill="currentColor"/><circle r={2} fill="white"/>
    </g>}
    {link.label&&<g className="edge-label" transform={`translate(${mid.x} ${mid.y})`}>
      <rect x={-labelWidth/2} y={-11} width={labelWidth} height={22} rx={6}/>
      <text textAnchor="middle" y={4}>{link.label}</text>
    </g>}
  </g>
})
