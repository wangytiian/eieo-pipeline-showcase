export const palette = {
  T: ['#F2BE72', '时轴'], D: ['#55D4CA', '空间'], I: ['#9BADFF', '图像'],
  V: ['#68BAFF', '视频'], A: ['#D8A6F6', '音频'], R: ['#BAC8D7', '记录'], F: ['#FF8F77', '返修'],
} as const
export const layers = { main: '画面', parallel: '配音', check: '核对', support: '复用', feedback: '返修' } as const
export type Payload = keyof typeof palette
export type Kind = keyof typeof layers
export const defaults: Record<Kind, boolean> = { main: true, parallel: true, check: true, support: false, feedback: false }
export type Port = {
  id: string; row: number; label: string; type: Payload; external: boolean
}
export const statuses = {
  case:'案例有记录', parallel:'独立样例', current:'现行配置', test:'试验中', unknown:'待核对',
} as const
export type Step = {
  id:string; title:string; output:string; status:keyof typeof statuses; col:number; row:number
}
export type Socket = {key:string; label:string; type:Payload; port:string|null}
export type Wire = {id:string; source:string; target:string; type:Payload; fromPort:string; toPort:string}
export type LocalLink = Wire & {optional:boolean; lane?:number; label?:string}
export type SubGraph = {note:string; inputs:Socket[]; outputs:Socket[]; edges:LocalLink[]}
export type Module = {
  id: string; order: number; title: string; role: string; tags: string[]; accent: Payload
  x: number; y: number; titleWrap?:number; roleWrap?:number; steps:Step[]; ports: Port[]; subGraph:SubGraph
}
export type Link = Wire & {
  kind: Kind; secondary?: Payload; caption: string; route: string
  style: 'return' | 'review' | 'transfer' | 'solid'
}
export type Pipeline = { modules: Module[]; links: Link[] }
export const width = 240, height = 272
export const rowY = [122, 151, 180, 209]
