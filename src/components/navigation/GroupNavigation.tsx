import { ArrowLeft,EyeOff } from 'lucide-react'
import { palette,type Module } from '../../data/schema'
import {two} from '../../graph/subGraph'
export function GroupNavigation({module,back}:{module:Module;back:()=>void}){
  return <nav className="group-navigation" aria-label="面包屑">
    <div className="brand flex items-center">
      <strong>EIEO</strong><span>/</span><button onClick={back}>总架构</button><span>/</span>
      <h1 id="group-title" tabIndex={-1} aria-current="page"><b style={{color:palette[module.accent][0]}}>
        {two(module.order)}</b> {module.title}</h1>
    </div>
    <span className="group-context">步骤关系 · 说明用</span>
    <button onClick={back} className="group-back glass" aria-label="返回总架构"><ArrowLeft/>返回总架构<kbd>Esc</kbd></button>
  </nav>
}
export function LocalLegend(){
  return <div className="legend local-legend">
    <div className="colors flex items-center">{Object.values(palette).map(([color,label])=>
      <span key={label}><i style={{backgroundColor:color}}/>{label}</span>)}</div>
    <div className="strokes flex items-center"><span>资料衔接</span><span>可选路径</span>
      <span><EyeOff size={13}/>总图已隐藏</span></div>
  </div>
}
