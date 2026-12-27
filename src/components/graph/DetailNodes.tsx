import { memo, type CSSProperties } from 'react'
import { Handle,Position,ViewportPortal,type NodeProps,type Rect } from '@xyflow/react'
import { EyeOff, LogIn, LogOut, Workflow } from 'lucide-react'
import { palette,statuses,type Module,type Payload } from '../../data/schema'
import { useGraph } from '../../graph/state'
import { two,type StepNodeItem,type BoundaryItem,type Pin } from '../../graph/subGraph'

function color(type:Payload){return {'--tint':palette[type][0]} as CSSProperties}
function HandleDot({pin}:{pin:Pin}){
  return <>
    <Handle id={pin.id} type={pin.right?'source':'target'} position={pin.right?Position.Right:Position.Left}
      isConnectable={false} style={{top:pin.top}}/>
    <i className={'detail-dot '+(pin.right?'east':'west')} data-pin={pin.id}
      style={{top:pin.top,color:palette[pin.type][0]}}/>
  </>
}
export const StepNode=memo(function StepNode({data,id}:NodeProps<StepNodeItem>){
  const {step,serial,pins,accent}=data
  const {hover,lock,locked,focus,nodes}=useGraph()
  const self={node:id}
  return <button className="step-node" style={{...color(accent),'--delay':Math.min(step.col+1,4)*.096} as CSSProperties} data-step={id}
    data-dim={!!focus&&!nodes.has(id)} data-active={focus?.node===id}
    aria-pressed={locked?.node===id} onClick={()=>lock(self)}
    onPointerEnter={e=>{if(e.pointerType!=='touch')hover(self)}} onPointerLeave={()=>hover(null)}
    onFocus={e=>{if(e.target.matches(':focus-visible'))hover(self)}} onBlur={()=>hover(null)}>
    <span className="step-meta"><b>{serial}</b><span data-status={step.status}>{statuses[step.status]}</span></span>
    <strong>{step.title}</strong>
    <span className="step-output">{step.output}</span>
    {pins.map(pin=><HandleDot key={pin.id} pin={pin}/>)}
  </button>
})

export const BoundaryNode=memo(function BoundaryNode({data,id}:NodeProps<BoundaryItem>){
  const {side,sockets,accent}=data
  const {hover,lock,locked,focus,nodes,connections}=useGraph()
  const input=side==='in',Icon=input?LogIn:LogOut
  return <section className="boundary-node" data-side={side} style={color(accent)}
    data-dim={!!focus&&!nodes.has(id)}>
    <h2><Icon size={15}/>{input?'输入接口':'输出接口'}</h2>
    {sockets.map(s=>{
      const target={node:id,port:s.key}
      const hot=focus?.node===id&&focus.port===s.key
      const linked=connections.some(c=>input?c.source===id&&c.fromPort===s.key:c.target===id&&c.toPort===s.key)
      return <div key={s.key}>
        <HandleDot pin={{id:s.key,right:input,top:s.top,type:s.type}}/>
        <button className="socket" data-socket={s.key} data-hidden={s.hidden} data-lit={hot||linked}
          style={{top:s.top,...color(s.type)}} onClick={()=>lock(target)}
          aria-label={s.hint} aria-pressed={locked?.node===id&&locked.port===s.key}
          onPointerEnter={e=>{if(e.pointerType!=='touch')hover(target)}} onPointerLeave={()=>hover(null)}
          onFocus={e=>{if(e.currentTarget.matches(':focus-visible'))hover(target)}} onBlur={()=>hover(null)}>
          <span className="socket-id">{s.origin}</span><span>{s.label}</span>
          {s.hidden&&<EyeOff size={12} aria-label="总图已隐藏"/>}
          {hot&&<span className="socket-tip" role="tooltip">{s.hint}</span>}
        </button>
      </div>
    })}
  </section>
})

export function GroupFrame({module,bounds}:{module:Module;bounds:Rect}){
  return <ViewportPortal>
    <div className="group-frame" data-group={module.id} style={{
      ...color(module.accent),left:bounds.x+9,top:bounds.y+9,width:bounds.width-18,height:bounds.height-18,
    }}>
      <div className="group-caption"><Workflow size={16}/><span>{module.subGraph.note}</span>
        <small>{two(module.steps.length)} 个步骤</small></div>
    </div>
  </ViewportPortal>
}
