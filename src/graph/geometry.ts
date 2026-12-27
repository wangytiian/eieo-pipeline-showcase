import { height, width, rowY, type Link, type Module, type Pipeline } from '../data/schema'

type Pt = {x:number;y:number}
const point=(x:number,y:number)=>({x,y})
const dist=(a:Pt,b:Pt)=>Math.hypot(b.x-a.x,b.y-a.y)
const xy=({x,y}:Pt)=> x+' '+y
const toward=(a:Pt,b:Pt,t:number)=>point(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t)
export function portPosition(node:Module, key:string) {
  const port=node.ports.find(p=>p.id===key)!
  return point(node.x+(key.startsWith('out:') ? width:0),node.y+rowY[port.row-1])
}

function corners(route:string,s:Pt,t:Pt) {
  switch(route) {
    case '下方直通':return [point(276,s.y),point(276,551)]
    case '列间折回':return [point(1504,s.y),point(1504,386),point(1218,386),point(1218,t.y)]
  }
  const n=Number(route[1])
  if (route.startsWith('U')) {
    const y=-48-32*(n-1)
    // Offset vertical tracks inside the 72 px column gaps.
    const [a,b]=[[0,0],[18,18],[24,18],[20,36],[48,52],[40,22]][n]
    return [point(s.x+a,s.y),point(s.x+a,y),point(t.x-b,y),point(t.x-b,t.y)]
  }
  if (route.startsWith('B')) {
    const x=1836+(n-1)*12,y=720+(n-1)*32
    const tx=t.x-[0,16,56,22,24][n]
    return [point(x,s.y),point(x,y),point(tx,y),point(tx,t.y)]
  }
  return []
}

export function pathFor(route:string,s:Pt,t:Pt) {
  return routePath(s,t,corners(route,s,t))
}
export function routePath(s:Pt,t:Pt,via:Pt[]=[]) {
  const turns=via.filter((v,i)=>dist(v,i?via[i-1]:s)>.5&&dist(v,t)>.5)
  const line=[s,...turns,t]
  let d='M '+xy(s)
  if (!turns.length) {
    const h=Math.max(22,Math.min(84,Math.abs(t.x-s.x)*.45))
    d+=' C '+xy(point(s.x+h,s.y))+' '+xy(point(t.x-h,t.y))+' '+xy(t)
  } else {
    turns.forEach((p,i)=>{
      const a=line[i],b=line[i+2]
      const r=Math.min(18,dist(a,p)/2,dist(p,b)/2)
      const start=toward(p,a,r/dist(a,p)), end=toward(p,b,r/dist(p,b))
      d+=' L '+xy(start)+' C '+xy(toward(start,p,.552285))+' '+xy(toward(end,p,.552285))+' '+xy(end)
    })
    d+=' L '+xy(t)
  }
  const length=line.slice(1).reduce((sum,p,i)=>sum+dist(line[i],p),0)
  return {d,line,length}
}
export function endpoints(graph:Pipeline,e:Link) {
  return {s:portPosition(graph.modules.find(m=>m.id===e.source)!,e.fromPort),
    t:portPosition(graph.modules.find(m=>m.id===e.target)!,e.toPort)}
}
export function bounds(graph:Pipeline,links:Link[]) {
  const points=graph.modules.flatMap(n=>[point(n.x,n.y),point(n.x+width,n.y+height)])
  for(const edge of links) {
    const {s,t}=endpoints(graph,edge)
    points.push(...corners(edge.route,s,t))
  }
  const xs=points.map(p=>p.x), ys=points.map(p=>p.y)
  const x=Math.min(...xs)-16,y=Math.min(...ys)-16
  return {x,y,width:Math.max(...xs)+16-x,height:Math.max(...ys)+16-y}
}
export function fit(graph:Pipeline,links:Link[],w:number,h:number) {
  return fitRect(bounds(graph,links),w,h)
}
export function fitRect(b:{x:number;y:number;width:number;height:number},w:number,h:number) {
  const side=w<760?12:36,top=w<760?72:80,bottom=w<760?158:76
  const zoom=Math.max(.15,Math.min(1.1,(w-2*side)/b.width,(h-top-bottom)/b.height))
  return {zoom,x:w/2-(b.x+b.width/2)*zoom,y:(h+top-bottom)/2-(b.y+b.height/2)*zoom}
}
