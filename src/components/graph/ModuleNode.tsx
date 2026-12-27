import { memo, type CSSProperties } from 'react'
import { Handle, Position, type NodeProps } from '@xyflow/react'
import { ArrowUpRight } from 'lucide-react'
import { palette,rowY } from '../../data/schema'
import { useGraph,type ModuleItem } from '../../graph/state'

export const ModuleNode=memo(function ModuleNode({id,data}:NodeProps<ModuleItem>) {
  const m=data.module
  const {focus,locked,visible,nodes,hover,lock,open}=useGraph()
  const selected=locked?.node===id
  const active=focus?.node===id
  const self={node:id}
  return <article className="module" tabIndex={0} aria-label={m.title+'，按回车展开内部逻辑'}
    data-dim={!!focus&&!nodes.has(id)} data-selected={selected} data-hot={active}
    style={{'--accent':palette[m.accent][0]} as CSSProperties}
    onPointerEnter={e=>{if(e.pointerType!=='touch')hover(self)}} onPointerLeave={()=>hover(null)}
    onFocus={e=>{if(e.target.matches(':focus-visible'))hover(self)}} onBlur={()=>hover(null)}
    onClick={e=>lock(self,e.detail)} onDoubleClick={()=>open(m,'double')}
    onKeyDown={e=>{if(e.target!==e.currentTarget)return
      if(e.key==='Enter')open(m)
      if(e.key===' '){e.preventDefault();lock(self)}
    }}>
    <header className="module-head flex items-center">
      <span className="code">{String(m.order).padStart(2,'0')}</span>
      <h2>{m.titleWrap?<>{m.title.slice(0,m.titleWrap)}<span>{m.title.slice(m.titleWrap)}</span></>:m.title}</h2>
      <button className="expand flex items-center justify-center" title="展开内部逻辑" aria-label={'展开内部逻辑 · '+m.title}
        onClick={e=>{e.stopPropagation();open(m,'button')}} onDoubleClick={e=>e.stopPropagation()}>
        <ArrowUpRight size={18}/>
      </button>
    </header>
    <p className="role">{m.roleWrap?<>{m.role.slice(0,m.roleWrap)}<br/>{m.role.slice(m.roleWrap)}</>:m.role}</p>
    {m.ports.map(p=>{
      const input=p.id.startsWith('in:')
      const anchor=input?'left':'right',target={node:id,port:p.id}
      const edges=visible.filter(e=>input?e.target===id&&e.toPort===p.id:e.source===id&&e.fromPort===p.id)
      const live=p.external||edges.length>0
      const hot=active&&focus?.port===p.id
      const details=p.external?'外部接口':live?edges.map(e=>e.caption).join(' · '):'所在图层已隐藏'
      const top=rowY[p.row-1]
      return <div key={p.id}>
        <Handle type={input?'target':'source'} id={p.id} position={input?Position.Left:Position.Right}
          isConnectable={false} style={{top}}/>
        <button className={'port '+anchor} data-key={p.id} data-hot={hot} data-live={live}
          style={{top,'--ink':palette[p.type][0]} as CSSProperties}
          aria-label={(input?'输入 ':'输出 ')+p.label+' · '+details}
          onPointerEnter={e=>{if(e.pointerType!=='touch')hover(target)}} onPointerLeave={()=>hover(self)}
          onFocus={e=>{if(e.currentTarget.matches(':focus-visible')){e.stopPropagation();hover(target)}}}
          onClick={e=>{e.stopPropagation();lock(target)}} onDoubleClick={e=>e.stopPropagation()}>
          <i className="pin" data-boundary={p.external} data-extra={p.id.endsWith(':checks')}/>
          <span>{p.label}</span>
          {hot&&<span className="port-tip">{details}</span>}
        </button>
      </div>
    })}
    <footer className="tags flex items-center gap-1.5">{m.tags.map(t=><span key={t}>{t}</span>)}</footer>
  </article>
})
