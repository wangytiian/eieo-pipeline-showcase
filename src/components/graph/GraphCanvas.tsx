import {useCallback,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react'
import {flushSync} from 'react-dom'
import {Background,BackgroundVariant,MiniMap,ReactFlow,ReactFlowProvider,useReactFlow,
  type Viewport} from '@xyflow/react'
import pipeline from 'virtual:public-pipeline'
import {defaults,height,width,palette,rowY,type Module} from '../../data/schema'
import {fit,fitRect} from '../../graph/geometry'
import {anchor,subGraph,type DetailItem,type DetailEdge as DetailWire} from '../../graph/subGraph'
import {GraphContext,related,type AssetItem,type ModuleItem,type Target} from '../../graph/state'
import {drill,type Flight} from '../../interaction/drill'
import {LayerFilter} from '../navigation/LayerFilter'
import {Legend,ViewportControls} from '../navigation/Navigation'
import {GroupNavigation,LocalLegend} from '../navigation/GroupNavigation'
import {AssetEdge} from './AssetEdge'
import {ModuleNode} from './ModuleNode'
import {BoundaryNode,StepNode,GroupFrame} from './DetailNodes'
import {DetailEdge} from './DetailEdge'
import './detail.css'

type Item=ModuleItem|DetailItem
type Wire=AssetItem|DetailWire
type Snapshot={
  camera:Viewport;selection:Target|null;mini:boolean;auto:boolean;hint:boolean
  focusButton:boolean;size:[number,number];filters:typeof defaults
}
const nodeTypes={module:ModuleNode,step:StepNode,boundary:BoundaryNode}
const edgeTypes={asset:AssetEdge,detail:DetailEdge}
const overview:ModuleItem[]=pipeline.modules.map(module=>({
  id:module.id,type:'module',data:{module},position:{x:module.x,y:module.y},width,height,
  handles:module.ports.map(p=>anchor(p.id,rowY[p.row-1],p.id.startsWith('out:'),width)),
  draggable:false,connectable:false,selectable:false,deletable:false,
}))
const priority={main:5,parallel:4,check:3,support:2,feedback:1}
const initial=fit(pipeline,pipeline.links.filter(e=>defaults[e.kind]),window.innerWidth,window.innerHeight)
const same=(a:Target|null,b:Target|null)=>a?.node===b?.node&&a?.port===b?.port
const motionQuery=window.matchMedia('(prefers-reduced-motion: reduce)')
const listenMotion=(update:()=>void)=>{
  motionQuery.addEventListener('change',update)
  return ()=>motionQuery.removeEventListener('change',update)
}
function nodeColor(node:Item){
  return palette[node.type==='module'?node.data.module.accent:node.data.accent][0]
}
export function GraphCanvas(){return <ReactFlowProvider><Canvas/></ReactFlowProvider>}

function Canvas(){
  const rf=useReactFlow<Item,Wire>()
  const reduced=useSyncExternalStore(listenMotion,()=>motionQuery.matches)
  const root=useRef<HTMLElement>(null)
  const auto=useRef(true)
  const size=useRef([innerWidth,innerHeight])
  const flight=useRef<Flight|null>(null)
  const snapshot=useRef<Snapshot|null>(null)
  const prevClick=useRef<Target|null>(null)
  const [active,setActive]=useState<Module|null>(null)
  const [filters,filter]=useState(defaults)
  const [mini,setMini]=useState(false)
  const [locked,setLock]=useState<Target|null>(null)
  const [pointed,point]=useState<Target|null>(null)
  const [outside,setOutside]=useState(false)
  const [zoom,setZoom]=useState(initial.zoom)
  const [manualHint,showManual]=useState(false)
  const focus=pointed??locked
  const visible=useMemo(()=>pipeline.links.filter(e=>filters[e.kind]),[filters])
  const detail=useMemo(()=>active?subGraph(active,pipeline.modules,pipeline.links,visible):null,[active,visible])
  const nodes=detail?.nodes??overview
  const state=useMemo(()=>related(active?.subGraph.edges??visible,focus),[active,visible,focus])
  const edges=useMemo(()=>detail?.edges??visible.map((link):AssetItem=>({
    id:link.id,type:'asset',data:{link},source:link.source,target:link.target,
    sourceHandle:link.fromPort,targetHandle:link.toPort,
    zIndex:priority[link.kind]+(state.connections.includes(link)?10:0),
  })),[detail,visible,state])
  const hover=useCallback((t:Target|null)=>{if(!flight.current)point(t)},[])
  const lock=useCallback((t:Target|null,clicks?:number)=>{
    if(flight.current)return
    if(clicks===1)prevClick.current=locked
    setLock(curr=>same(curr,t)?null:t)
  },[locked])

  const navigate=useCallback((module:Module,via:'double'|'button'|'key'|'back'='key')=>{
    const entering=via!=='back'
    if(flight.current){
      if(!entering)flight.current.back()
      return
    }
    if(!root.current)return
    const current=rf.getViewport()
    if(entering){
      snapshot.current={camera:current,selection:via==='double'?prevClick.current:locked,mini,auto:auto.current,
        filters,focusButton:via==='button',size:[innerWidth,innerHeight],hint:manualHint}
    }
    const saved=snapshot.current
    if(!saved)return
    const group=detail??subGraph(module,pipeline.modules,pipeline.links,visible)
    const child=entering?fitRect(group.bounds,innerWidth,innerHeight):current
    const [w,h]=saved.size
    const parent=(w!==innerWidth||h!==innerHeight)&&saved.auto?fit(pipeline,visible,innerWidth,innerHeight):
      {...saved.camera,x:saved.camera.x+(innerWidth-w)/2,y:saved.camera.y+(innerHeight-h)/2}
    point(null)
    setLock(null)
    setOutside(false)
    showManual(false)
    const restore=(local:boolean)=>{
      setActive(local?module:null)
      auto.current=local||saved.auto
      setMini(!local&&saved.mini)
      setZoom(local?child.zoom:parent.zoom)
      setLock(local?null:saved.selection)
      if(!local){filter(saved.filters);showManual(saved.hint)}
    }
    flight.current=drill({
      root:root.current,module,bounds:group.bounds,entering,reduced,parent,child,
      swap:local=>flushSync(()=>restore(local)),
      move:view=>{void rf.setViewport(view)},
      complete:local=>{
        flushSync(()=>restore(local))
        const target=local?'#group-title':'[data-id="'+module.id+'"] '+(saved.focusButton?'.expand':'.module')
        root.current?.querySelector<HTMLElement>(target)?.focus({preventScroll:true})
        if(!local)snapshot.current=null
        flight.current=null
      },
    })
  },[detail,filters,locked,manualHint,mini,reduced,rf,visible])
  const back=useCallback(()=>{if(flight.current)flight.current.back();else if(active)navigate(active,'back')},[active,navigate])
  const context=useMemo(()=>({focus,locked,...state,visible,reduced,hover,lock,open:navigate}),
    [focus,locked,state,visible,reduced,hover,lock,navigate])

  const reframe=useCallback((instant=false)=>{
    if(flight.current)return
    auto.current=true
    showManual(false)
    const v=detail?fitRect(detail.bounds,innerWidth,innerHeight):fit(pipeline,visible,innerWidth,innerHeight)
    void rf.setViewport(v,{duration:instant||reduced?0:280})
  },[detail,rf,visible,reduced])
  useLayoutEffect(()=>{
    const resize=()=>{
      const [w,h]=size.current
      size.current=[innerWidth,innerHeight]
      if(auto.current)reframe(true)
      else{
        const v=rf.getViewport()
        void rf.setViewport({...v,x:v.x+(innerWidth-w)/2,y:v.y+(innerHeight-h)/2})
      }
    }
    window.addEventListener('resize',resize)
    if(auto.current)reframe()
    return ()=>window.removeEventListener('resize',resize)
  },[reframe,rf])
  useLayoutEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(flight.current&&e.key!=='Escape'){e.preventDefault();return}
      if(e.key!=='Escape'||e.repeat)return
      if(active||flight.current)back()
      else {setLock(null);point(null)}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[back,active])
  useLayoutEffect(()=>()=>flight.current?.cancel(),[])
  const manual=()=>{auto.current=false}
  function change(v:Viewport){
    if(flight.current)return
    setZoom(v.zoom)
    setOutside(!nodes.some(n=>{
      const x=n.position.x*v.zoom+v.x,y=n.position.y*v.zoom+v.y
      return x+n.width!*v.zoom>0&&x<innerWidth&&y+n.height!*v.zoom>0&&y<innerHeight
    }))
  }
  const density=zoom<.42?'tiny':zoom<.64?'small':zoom<.72?'compact':'full'
  return <GraphContext.Provider value={context}>
    <main ref={root} className="stage relative w-full h-dvh overflow-hidden" data-density={density}
      data-level={active?'L2':'L1'} data-module={active?.id}>
      <ReactFlow<Item,Wire> nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes}
        defaultViewport={initial} minZoom={.15} maxZoom={2} colorMode="dark"
        zoomOnDoubleClick={false} zoomOnScroll zoomOnPinch panOnDrag panOnScroll={false} preventScrolling
        nodesDraggable={false} nodesConnectable={false} edgesReconnectable={false} elementsSelectable={false}
        nodesFocusable={false} edgesFocusable={false} deleteKeyCode={null} selectionKeyCode={null}
        multiSelectionKeyCode={null} nodeClickDistance={5} paneClickDistance={5}
        onPaneClick={()=>{setLock(null);point(null)}}
        onMoveStart={()=>root.current?.classList.add('moving')}
        onMove={(event,view)=>{if(event&&!flight.current)manual();change(view)}}
        onMoveEnd={(_,view)=>{root.current?.classList.remove('moving');change(view)}}>
        {zoom>=.4&&<Background variant={BackgroundVariant.Dots} size={.85/zoom} gap={zoom<.65?48:24} color="#2B2E34" bgColor="#101114"/>}
        {active&&detail&&<GroupFrame module={active} bounds={detail.bounds}/>}
        {mini&&<MiniMap<Item> ariaLabel="模块小地图" className="overview" position="bottom-right"
          nodeColor={nodeColor} nodeBorderRadius={10}
          style={{width:176,height:112}} maskColor="#101114b0" maskStrokeColor="#cad3de" bgColor="#22252b"
          onClick={(_,p)=>{manual();void rf.setCenter(p.x,p.y,{zoom,duration:reduced?0:180})}}/>}
      </ReactFlow>
      {active?<><GroupNavigation module={active} back={back}/><LocalLegend/></>:<>
        <LayerFilter links={pipeline.links} count={visible.length} enabled={filters}
          toggle={k=>{filter({...filters,[k]:!filters[k]});if(!auto.current)showManual(true)}}
          reset={()=>{filter({...defaults});if(!auto.current)showManual(true)}}/>
        <Legend/>
      </>}
      <div className="guide">拖拽平移<span>·</span>滚轮缩放<span>·</span>{active?
        <>点选步骤查看关联<span>·</span>Esc 返回总架构</>:<>悬停查看上下游<span>·</span>点击 ↗ 展开模块逻辑</>}</div>
      {density==='tiny'&&<nav className="quick-nav glass" aria-label={active?'定位步骤':'定位模块'}>
        {nodes.map(n=>n.type==='boundary'?null:<button key={n.id} onClick={()=>{
          manual();void rf.setCenter(n.position.x+n.width!/2,n.position.y+n.height!/2,{zoom:1,duration:reduced?0:240})
        }}>{n.type==='step'?n.data.serial+' '+n.data.step.title:
          String(n.data.module.order).padStart(2,'0')+' '+n.data.module.title}</button>)}
      </nav>}
      <ViewportControls mini={mini} toggleMini={()=>setMini(!mini)} zoom={zoom} fit={()=>reframe()} manual={manual}/>
      {(outside||manualHint)&&<button className="back glass" onClick={()=>reframe()}>{outside?'回到全图':'适配新增路线'}</button>}
      <div className="morph-shell" aria-hidden="true"/>
    </main>
  </GraphContext.Provider>
}
