// Build a test-only scene using the actual renderer and physics, without a
// running frame clock. Advance exactly to an impact and inspect the road cache.
const { chromium } = require('playwright')
const { build } = require('esbuild')
const { gzipSync } = require('node:zlib')
const fs = require('node:fs')
const assert = require('node:assert/strict')
;(async () => {
  const code = (
    await build({
      stdin: {
        contents: `
    import * as T from 'three'
    import {Race,setStage,stage} from './src/race.js'
    import {world,trackPos,disposeTrack} from './src/world.js'
    import {cars} from './src/cars.js'
    import {effects} from './src/effects.js'
    window.testTrack=async function(){
      const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
      renderer.setSize(960,480)
      document.body.style.margin=0
      document.body.appendChild(renderer.domElement)
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(58,2,.08,1500)
      scene.add(new T.HemisphereLight(0xffeeee,0x927bbb,1.6))
      const sun=new T.DirectionalLight(0xffdbab,2.75)
      sun.position.set(42,24,16);scene.add(sun)
      const spray=effects(scene,camera)
      // Keep the entire plume inside the camera frustum for both renders.
      camera.position.copy(trackPos(-18,0,7))
      camera.lookAt(trackPos(12,0,.6))
      const drift=new Race()
      drift.drift=1
      drift.v=60
      drift.flying=false
      for(let i=0;i<22;i++){
        drift.s+=1.1
        spray(drift,1/60,true)
      }
      renderer.render(scene,camera)
      const smokeCalls=renderer.info.render.calls
      const smokeCount=scene.children.find(o=>o.geometry?.attributes.cloud).geometry.instanceCount
      spray(drift,1/60,false)
      renderer.render(scene,camera)
      const idleCalls=renderer.info.render.calls
      const fleet=await cars(scene)
      let maxSections=0,checks=0,trimmed=0
      for(const level of [99,80,50,49,32,25,21,0]){
        setStage(level)
        const group=new T.Group()
        scene.add(group)
        const draw=world(group)
        scene.fog=group.fog
        const r=new Race()
        // Visit the finish and then reverse to the start, as on a retry.
        const positions=Array.from({length:Math.ceil(stage.length/128)},(_,i)=>i*128)
        for(const s of [...positions,stage.length,0]){
          draw(camera,s,0,s%3===0?640:380,r)
          const roads=group.children.flatMap(c=>c.children.filter(o=>o.material?.uniforms?.surfaceMap))
          maxSections=Math.max(maxSections,roads.length)
          const omitted=group.children.reduce((n,g)=>n+(g.userData.details||[]).reduce((n,d)=>n+d.total-d.m.count,0),0)
          trimmed=Math.max(trimmed,omitted)
          if(!roads.some(o=>{
             const uv=o.geometry.attributes.uv
             return uv.getY(0)<=s&&uv.getY(uv.count-1)>=s
          }))throw new Error('missing road section at '+s)
          checks++
        }
        if(level){disposeTrack(group);continue}
        Object.assign(r,{s:58,v:59})
        r.bots.length=1
        Object.assign(r.bots[0],{s:62.54,x:1.3,base:1.3-Math.sin(62.54*.014),v:36})
        for(let j=0;j<16;j++){
          r.step(1/60,{gas:true,boost:true})
          spray(r,1/60,true)
        }
        const b=r.bots[0]
        for(let i=0;i<fleet.length;i++)fleet[i](i?b:r,1/60,i<2,false,i?b.s-r.s:0)
        camera.position.copy(trackPos(r.s-9,1,3.55))
        camera.lookAt(trackPos(r.s+5,2,1.4))
        draw(camera,r.s,r.time,480,r)
        renderer.render(scene,camera)
        return {smokeCalls,smokeCount,idleCalls,maxSections,checks,trimmed,takedowns:r.takedowns,rank:r.rank,spin:b.stun}
      }
    }`,
        resolveDir: process.cwd(),
      },
      loader: { '.webp': 'dataurl', '.jpg': 'dataurl' },
      bundle: true,
      write: false,
      plugins: [
        {
          name: 'models',
          setup(ctx) {
            ctx.onLoad({ filter: /\.glb$/ }, ({ path }) => ({
              loader: 'binary',
              contents: gzipSync(fs.readFileSync(path)),
            }))
          },
        },
      ],
    })
  ).outputFiles[0].text
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 960, height: 480 },
    })
    const errors = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.addScriptTag({ content: code })
    const stats = await page.evaluate(() => window.testTrack())
    console.log(stats)
    assert.ok(
      stats.smokeCalls === 1 && stats.smokeCount >= 40 && stats.idleCalls === 0,
    )
    assert.ok(stats.maxSections <= 7 && stats.checks > 230 && stats.trimmed > 0)
    assert.ok(stats.takedowns === 1 && stats.rank === 1 && stats.spin > 1)
    await page.screenshot({ path: 'test-output/takedown.png' })
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
