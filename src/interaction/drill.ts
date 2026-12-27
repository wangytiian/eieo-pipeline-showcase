import { spring } from 'framer-motion'
import type { Rect,Viewport } from '@xyflow/react'
import {height,width,palette,type Module} from '../data/schema'

export type Flight={cancel:()=>void;back:()=>void}
type Options={
  root:HTMLElement; module:Module; bounds:Rect; entering:boolean; reduced:boolean
  parent:Viewport; child:Viewport
  swap:(detail:boolean)=>void
  move:(v:Viewport)=>void
  complete:(detail:boolean)=>void
}
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const ramp=(value:number,start:number,end:number)=>Math.max(0,Math.min(1,(value-start)/(end-start)))
const project=(b:Rect,v:Viewport)=>({x:v.x+b.x*v.zoom,y:v.y+b.y*v.zoom,width:b.width*v.zoom,height:b.height*v.zoom})
function focus(v:Viewport,b:Rect,factor:number,travel:number):Viewport{
  const z=Math.min(2,Math.max(.15,v.zoom*factor))
  const centerX=b.x+b.width/2,centerY=b.y+b.height/2
  return {zoom:z,x:mix(v.x+centerX*v.zoom,innerWidth/2,travel)-centerX*z,
    y:mix(v.y+centerY*v.zoom,innerHeight/2,travel)-centerY*z}
}

// One reversible clock controls React Flow and the single screen-space shell.
// Only the scene swap commits a new node tree. No second graph or static screenshot.
export function drill(o:Options):Flight{
  const {root,module,parent,child,bounds,reduced}=o
  const shell=root.querySelector<HTMLElement>('.morph-shell')!
  const rect={x:module.x,y:module.y,width,height}
  const group={x:bounds.x+9,y:bounds.y+9,width:bounds.width-18,height:bounds.height-18}
  const physical=spring({keyframes:[0,1],stiffness:o.entering?260:320,damping:o.entering?32:36,mass:1})
  const norm=physical.next(335).value
  const settle=(t:number)=>physical.next(t*335).value/norm
  const ease=(t:number)=>o.entering?settle(t):1-settle(1-t)
  let local=!o.entering,direction=o.entering?1:-1
  let frame=0,last=performance.now(),p=local?1:0
  const markEntry=()=>root.querySelector<HTMLElement>('.react-flow__node[data-id="'+module.id+'"]')
  let entry=markEntry()
  entry?.setAttribute('data-entry','')
  root.dataset.transition='active'
  root.setAttribute('aria-busy','true')
  shell.style.borderColor=palette[module.accent][0]+'82'
  shell.dataset.shared='module:'+module.id
  function cleanup(){
    cancelAnimationFrame(frame)
    entry?.removeAttribute('data-entry')
    delete root.dataset.transition
    root.removeAttribute('aria-busy')
    root.classList.remove('moving')
    for(const key of ['--chrome','--scene','--reveal'])root.style.removeProperty(key)
    shell.style.cssText=''
    delete shell.dataset.shared
  }
  function tick(now:number){
    const duration=reduced?80:direction===1?490:400
    p=ramp(p+direction*Math.max(0,now-last)/duration,0,1)
    last=Math.max(now,last)
    const isLocal=p>=.48
    if(local!==isLocal){
      local=isLocal
      o.swap(local)
      if(!local){entry=markEntry();entry?.setAttribute('data-entry','')}
    }
    const push=reduced?0:ease(ramp(p,0,.52))
    const release=reduced?1:ease(ramp(p,.48,1))
    const a=focus(parent,rect,1+.26*push,.54*push)
    const b=focus(child,group,.84+.16*release,0)
    o.move(local?b:a)
    const reveal=local?ramp(p,.49,1):ramp(p,.47,.06)
    root.style.setProperty('--scene',String(local?ramp(p,.48,.78):ramp(p,.48,.12)))
    root.style.setProperty('--chrome',String(local?ramp(p,.5,.83):ramp(p,.46,.14)))
    root.style.setProperty('--reveal',String(reduced?reveal*2:reveal))
    if(!reduced){
      const from=project(rect,a),to=project(group,b)
      const blend=ease(ramp(p,.16,.91))
      shell.style.transform='translate3d('+mix(from.x,to.x,blend)+'px,'+mix(from.y,to.y,blend)+'px,0)'
      shell.style.width=mix(from.width,to.width,blend)+'px'
      shell.style.height=mix(from.height,to.height,blend)+'px'
      shell.style.borderRadius=mix(12*a.zoom,18*b.zoom,blend)+'px'
      shell.style.opacity=String(ramp(p,0,.16)*ramp(p,1,.69))
    }
    if((p===1&&direction===1)||(p===0&&direction===-1)){
      o.move(local?child:parent)
      cleanup()
      o.complete(local)
    }else frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
  return {cancel:cleanup,back:()=>{direction=-1}}
}
