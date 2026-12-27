import { createContext, useContext } from 'react'
import type { Edge, Node } from '@xyflow/react'
import type { Module,Link,Wire } from '../data/schema'

export type ModuleItem=Node<{module:Module},'module'>
export type AssetItem=Edge<{link:Link},'asset'>
export type Target={node:string;port?:string}
export function related(edges:Wire[],focus:Target|null){
  const connections=focus ? edges.filter(e=>
    (e.source===focus.node&&(!focus.port||e.fromPort===focus.port))||
    (e.target===focus.node&&(!focus.port||e.toPort===focus.port))
  ):[]
  const nodes=new Set(connections.flatMap(e=>[e.source,e.target]))
  if(focus)nodes.add(focus.node)
  return {connections,nodes}
}
type Context={
  focus:Target|null
  locked:Target|null
  nodes:Set<string>
  connections:Wire[]
  visible:Link[]
  reduced:boolean
  hover:(target:Target|null)=>void
  lock:(target:Target|null,clicks?:number)=>void
  open:(m:Module,via?:'double'|'button'|'key')=>void
}
export const GraphContext=createContext<Context|null>(null)
export const useGraph=()=>useContext(GraphContext)!
