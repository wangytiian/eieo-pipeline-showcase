import { useState } from 'react'
import { RotateCcw, SlidersHorizontal, Check, Film, Mic2, AudioLines, Layers2, Undo2 } from 'lucide-react'
import { layers, type Kind, type Link } from '../../data/schema'
const icons={main:Film,parallel:Mic2,check:AudioLines,support:Layers2,feedback:Undo2}
type Props={
  links:Link[]; enabled:Record<Kind,boolean>; count:number; toggle:(k:Kind)=>void; reset:()=>void
}
export function LayerFilter({links,enabled,count,toggle,reset}:Props){
  const [menu,setMenu]=useState(false)
  const meter=<span className="meter" aria-live="polite"><b>{count}</b><span>/</span>{links.length}</span>
  return <div className="topbar flex items-center" onKeyDown={e=>{
    if(e.key==='Escape'&&menu){e.stopPropagation();setMenu(false)}
  }}>
    <div className="brand flex items-center"><strong>EIEO</strong><span>/</span><h1>总架构</h1></div>
    <button className="mobile-toggle glass" aria-expanded={menu} onClick={()=>setMenu(!menu)}>
      <SlidersHorizontal/>图层 {meter}
    </button>
    <nav aria-label="图层" className="layerbar glass flex items-center" data-open={menu}>
      {(Object.keys(layers) as Kind[]).map(k=>{
        const Icon=icons[k]
        return <button key={k} className="layer flex items-center" data-layer={k}
          aria-pressed={enabled[k]} onClick={()=>toggle(k)} title={(enabled[k]?'隐藏':'显示')+layers[k]+'连线'}>
          <Icon/><span>{layers[k]}</span><small>{links.filter(e=>e.kind===k).length}</small>
          <i>{enabled[k]&&<Check size={10} strokeWidth={3}/>}</i>
        </button>
      })}
      <div className="tally flex items-center">{meter}
        <button title="恢复默认" aria-label="恢复默认" onClick={reset}><RotateCcw/></button>
      </div>
    </nav>
  </div>
}
