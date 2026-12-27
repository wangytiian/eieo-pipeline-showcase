import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {preview} from 'vite'
import {mkdirSync} from 'node:fs'

const server=await preview({preview:{host:'127.0.0.1',port:0,open:false}})
const url=server.resolvedUrls!.local[0]
const browser=await chromium.launch({channel:'chrome',headless:true})
const media:string[]=[],external:string[]=[],errors:string[]=[]
const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1})
page.setDefaultTimeout(4200)
page.on('request',r=>{
  if(['image','media'].includes(r.resourceType())||/\.(jpg|jpeg|webp|png|svg|gif|mp4|mp3|wav|flac|mov|webm)(\?|$)/i.test(r.url())) media.push(r.url())
  if(!r.url().startsWith(url)&&!r.url().startsWith('data:'))external.push(r.url())
})
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const el=(s:string)=>page.locator(s)
const layer=(k:string)=>el('[data-layer="'+k+'"]')
const control=(s:string)=>el('[aria-label="'+s+'"]')
const node=(s:string)=>el('[data-id="'+s+'"] .module')
const port=(s:string,k:string)=>node(s).locator('[data-key="'+k+'"]')
const count=async(s:string,n:number)=>assert.equal(await el(s).count(),n,s)
const wait=(ms=440)=>page.waitForTimeout(ms)
mkdirSync('screenshots',{recursive:true})
const snap=async(name:string)=>page.screenshot({path:'screenshots/'+name+'.png'})
async function verifyView() {
  const result=await page.evaluate(()=>{
    const cards=Array.from(document.querySelectorAll('.module,.step-node,.boundary-node')).map(el=>el.getBoundingClientRect())
    let worst=0,hits=0,clipped=0
    const step=document.querySelector('.step-node')
    const zoom=step?step.getBoundingClientRect().width/208:cards[0].width/240
    for(const card of cards){
      if(card.x<0||card.right>innerWidth||card.y<0||card.bottom>innerHeight)clipped++
      if(!step&&Math.abs(card.height-272*zoom)>1)throw Error('Card dimensions changed')
    }
    const pins=Array.from(document.querySelectorAll('.pin,.detail-dot')).map(pin=>pin.getBoundingClientRect())
    for(const path of document.querySelectorAll<SVGPathElement>('path.route')){
      const mat=path.getScreenCTM()!
      const len=path.getTotalLength()
      for(const at of [0,len]){
        const pt=path.getPointAtLength(at).matrixTransform(mat)
        worst=Math.max(worst,Math.min(...pins.map(p=>Math.hypot(pt.x-p.x-p.width/2,pt.y-p.y-p.height/2))))
      }
      for(let i=0;i<=len;i+=3){
        const {x,y}=path.getPointAtLength(i).matrixTransform(mat)
        if(cards.some(c=>x>c.x+1&&x<c.right-1&&y>c.y+1&&y<c.bottom-1))hits++
        if(x<0||x>innerWidth||y<0||y>innerHeight)clipped++
      }
    }
    return {zoom,worst,hits,clipped}
  })
  console.log('viewport',page.viewportSize(),result)
  assert(result.worst<=1)
  assert.equal(result.hits+result.clipped,0)
}
async function settled(level:'L1'|'L2'){
  await el('.stage[data-level='+level+']:not([data-transition])').waitFor()
  await wait(65)
}
const view=()=>el('.react-flow__viewport').evaluate(e=>(e as HTMLElement).style.transform)
async function openModule(id:string){
  await node(id).locator('.expand').click()
  await settled('L2')
  await count('.stage[data-module="'+id+'"] #group-title:focus',1)
}
try{
  await page.goto(url,{waitUntil:'networkidle'})
  await el('.route').first().waitFor({state:'attached'})
  await wait()
  await count('.module',7);await count('.asset',8);await count('.port',33)
  await count('img,video,audio,source,picture',0)
  assert.equal(await el('.tally .meter').textContent(),'8/17')
  await verifyView()
  await snap('01-default')
  await node('previs').locator('h2').hover()
  await wait(220)
  await count('.asset[data-hot=true]',2);await count('.asset',8)
  await count('.module[data-dim=true]',4)
  await count('.spark',2)
  await snap('02-hover')
  await port('previs','out:depth').hover()
  await count('.asset[data-hot=true]',0)
  await count('.asset',8)
  await layer('support').click();await wait()
  await count('.asset',13)
  await layer('feedback').click();await wait()
  await count('.asset',17)
  await page.mouse.move(100,100)
  await verifyView();await snap('03-all')
  await port('review','out:revision').click()
  await page.mouse.move(50,90)
  await wait(220)
  await count('.asset[data-hot=true]',4);await count('.spark',4)
  await snap('04-feedback')
  await page.keyboard.press('Escape')
  await count('.asset[data-hot=true]',0)
  await node('motion').locator('h2').hover()
  await count('.spark',4)
  await page.mouse.move(80,100)
  await layer('support').click();await wait()
  await count('.asset',12)
  for(const k of ['main','parallel','check','feedback'])await layer(k).click()
  await wait();await count('.asset',0);await count('.module',7)
  await control('恢复默认').click();await wait()
  await count('.asset',8)
  const examples=['story','assets','previs','keyframes','motion','voice','review']
  const baseView=await view()
  for(const [i,m] of examples.entries()){
    console.log('L2',m)
    await openModule(m)
    await page.mouse.move(80,120);await wait(170)
    await count('.step-node',i===4?5:4);await count('.boundary-node',2)
    await count('.local-wire .route',[8,8,9,7,11,8,9][i]);await count('.layerbar,.module',0)
    await verifyView()
    await snap('l2-'+m)
    const issues=await el('.step-node').evaluateAll(nodes=>nodes.filter(n=>{
      const {height,width}=n.getBoundingClientRect()
      return Math.abs(width/height-208/128)>.01 ||
        Array.from(n.querySelectorAll('strong,.step-output')).some(t=>t.scrollWidth>t.clientWidth+1||t.scrollHeight>t.clientHeight+1)
    }).map(n=>n.textContent))
    assert.deepEqual(issues,[])
    for(const step of await el('.step-node').all()){
      await step.click()
      await count('.step-node[aria-pressed=true]',1)
      assert(await el('.local-wire[data-hot=true]').count()>=2)
      await count('aside,[role=dialog]',0)
    }
    if(m==='keyframes'){
      await count('.socket[data-hidden=true]',2)
      await el('[data-socket=reference]').hover()
      assert((await el('.socket-tip').innerText()).includes('总图已隐藏'))
      await count('.local-wire[data-hot=true]',1)
    }
    if(m==='voice')await count('[data-local="local:voice:voice-3>voice-4"]',0)
    if(i%3===0)await el('.group-back').click()
    else if(i%3===1)await el('.group-navigation .brand button').click()
    else await page.keyboard.press('Escape')
    await settled('L1')
    assert.equal(await view(),baseView)
    await count('[data-id="'+m+'"] .expand:focus',1)
    await count('.asset',8)
  }
  for(const time of [90,310]){
    await node('voice').locator('.expand').click()
    await wait(time);await page.keyboard.press('Escape');await settled('L1')
    assert.equal(await view(),baseView)
    await count('.module',7);await count('[aria-busy=true]',0)
  }
  await control('小地图').click();await count('.react-flow__minimap',1);await snap('05-minimap')
  await control('小地图').click();await count('.react-flow__minimap',0)
  await control('重置为 100%').click();await wait()
  assert.equal(await el('.percent').textContent(),'100%')
  await control('放大').click();await wait()
  assert.equal(await el('.percent').textContent(),'120%')
  await control('缩小').click();await wait()
  await control('适配全图').click();await wait()
  const before=await node('assets').boundingBox()
  await page.mouse.move(740,120);await page.mouse.down();await page.mouse.move(835,135,{steps:8});await page.mouse.up()
  assert((await node('assets').boundingBox())!.x>before!.x+65)
  await page.mouse.wheel(0,-180);await wait()
  assert((await node('assets').boundingBox())!.width>before!.width)
  await control('适配全图').click();await wait()
  await node('keyframes').locator('h2').dblclick()
  await settled('L2');await count('[data-group=keyframes]',1)
  await page.keyboard.press('Delete');await count('.step-node',4)
  await page.keyboard.press('Escape');await settled('L1')
  await count('[data-id=keyframes] .module:focus',1)
  await page.keyboard.press('Delete')
  assert(Math.abs((await node('assets').boundingBox())!.width-before!.width)<1)
  await count('.module',7)
  await page.keyboard.press('Escape')
  await page.emulateMedia({reducedMotion:'reduce'})
  await layer('support').click();await wait(80)
  await control('小地图').click()
  await control('重置为 100%').click();await wait(80)
  await page.mouse.move(635,85);await page.mouse.down();await page.mouse.move(700,100,{steps:6});await page.mouse.up()
  await node('previs').locator('h2').click()
  const manual=await view()
  for(let i=0;i<10;i++){
    await node('keyframes').focus();await page.keyboard.press('Enter');await settled('L2')
    await count('.react-flow__minimap',0);await count('.socket[data-hidden=true]',1)
    await control('放大').click();await wait(35)
    await el('.step-node').first().focus();await page.keyboard.press('Enter')
    await count('.step-node[aria-pressed=true]',1);await count('.spark',0)
    await page.keyboard.press('Escape');await settled('L1')
    assert.equal(await view(),manual)
    await count('[data-id=previs] [data-selected=true]',1)
    await count('.asset',13);await count('.react-flow__minimap',1)
    await count('[data-id=keyframes] .module:focus',1)
  }
  await control('小地图').click();await control('恢复默认').click()
  await control('适配全图').click();await wait(100);await page.keyboard.press('Escape')
  await node('story').locator('h2').hover();await wait(160);await count('.spark',0)
  await page.mouse.move(30,90)
  for(const [width,height] of [[1920,1080],[1280,720],[390,844]]){
    await page.setViewportSize({width,height});await wait()
    await verifyView();await snap('06-'+width)
    if(width<760)await el('.mobile-toggle').click()
    await layer('feedback').click();await layer('support').click()
    await wait();await verifyView()
    await control('恢复默认').click()
    if(width<760)await el('.mobile-toggle').click()
    await node('motion').focus();await page.keyboard.press('Enter');await settled('L2')
    await verifyView();await snap('l2-motion-'+width)
    if(width<760){
      await count('.quick-nav button',5)
      await el('.quick-nav button').nth(2).click();await wait(70)
      assert.equal(await el('.percent').textContent(),'100%')
      await snap('l2-mobile-focus')
    }
    await page.keyboard.press('Escape');await settled('L1')
  }
  assert.deepEqual(errors,[]);assert.deepEqual(media,[]);assert.deepEqual(external,[])
  console.log('PASS · layers, focus, ports, particles, controls, zoom, pan, 7 subgraphs, 29 steps, 60 local routes, early Esc, 10 snapshot restores, reduced motion · zero errors/media/external requests')
}finally{
  await browser.close()
  server.httpServer.close()
}
