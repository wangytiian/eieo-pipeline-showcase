import { useReactFlow } from '@xyflow/react'
import { Minus,Plus,Scan,Map as MapIcon } from 'lucide-react'
import { palette } from '../../data/schema'
import { useGraph } from '../../graph/state'
export function Legend(){
  return <div className="legend">
    <div className="colors flex items-center">{Object.values(palette).map(([color,label])=>
      <span key={label}><i style={{backgroundColor:color}}/>{label}</span>)}</div>
    <div className="strokes flex items-center"><span>有产物依据</span><span>人或 Agent 交接</span><span>返修意见</span></div>
  </div>
}
type Props={fit:()=>void; zoom:number; mini:boolean; toggleMini:()=>void; manual:()=>void}
export function ViewportControls({fit,zoom,mini,toggleMini,manual}:Props){
  const rf=useReactFlow()
  const {reduced}=useGraph()
  const step=(z:number)=>{manual();void rf.zoomTo(Math.max(.15,Math.min(2,z)),{duration:reduced?0:160})}
  return <nav className="controls glass flex items-center" aria-label="画布视图">
    <button aria-label="缩小" title="缩小" onClick={()=>step(zoom/1.2)} disabled={zoom<=.15}><Minus/></button>
    <button aria-label="重置为 100%" title="重置为 100%" className="percent" onClick={()=>step(1)}>{Math.round(zoom*100)}%</button>
    <button aria-label="放大" title="放大" onClick={()=>step(zoom*1.2)} disabled={zoom>=2}><Plus/></button>
    <i/>
    <button className="fit" onClick={fit} title="适配全图" aria-label="适配全图"><Scan/>适配全图</button>
    <i/>
    <button aria-label="小地图" title="小地图" aria-pressed={mini} onClick={toggleMini}><MapIcon/></button>
  </nav>
}
