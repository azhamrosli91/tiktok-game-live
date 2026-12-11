import { giftTier } from '../gift-tiers.mjs'
import { Garden, GrassEdges, GARDEN_FENCE_Z } from './Garden'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import './style.css'

type Kind = 'normal'|'fast'|'cap'|'helmet'|'armored'|'giant'|'boss'
type Spawn = {kind:Kind; username?:string; viewerId?:string; tint?:string; bot?:boolean}
type Enemy = Spawn & {id:number; lane:number; z:number; hp:number; phase:number; hit:number}
const FRONTLINE_Z = 3.48
const FINISH_Z = 9.15
const MAX_ACTIVE_ZOMBIES = 100
const BOT_NAMES = ["Ash","Bramble","Clove","Dusk","Fern","Flint","Hazel","Moss","Pepper","Reed","Rust","Thistle"]
const LANE_CLEAR_Z = GARDEN_FENCE_Z + .16
const LANE_CLEAR_DURATION = .8
const ROUND_RESTART_SECONDS = 10
const VOLLEY_INTERVAL = 60
const VOLLEY_DURATION = 8
const MUZZLE_REACH = .77
const defenderAim = [0,0,0,0,0,0]
type Shot = {id:number; x:number; z:number; target:number; powered:boolean; damage:number; color:string}
type DefenderOwner = {viewerId:string; username:string; bonusDamage:number; shotColor?:string; since:number}
type OwnerRecord = {viewerId:string; username:string; seconds:number}
const OWNER_ACTION_DAMAGE = {reaction:5, comment:10, gift:50}
const OWNER_ACTION_COLOR = {reaction:'#3891ff', comment:'#ff4343', gift:'#ffd135'}
const VOLLEY_COLOR = '#65e9ff'
const MAX_OWNER_BONUS = 150
const stats:Record<Kind,[number,number]> = {normal:[100,1],fast:[80,1.8],cap:[150,1],helmet:[300,.8],armored:[600,.6],giant:[1500,.5],boss:[5000,.4]}
const lanes=[-2.4,-1.2,0,1.2,2.4]
const defenders = lanes.map((x,i)=>({x,z:FRONTLINE_Z,i})).concat([{x:0,z:6.45,i:5}])
const game={ owner:null as DefenderOwner|null, pendingOwner:null as DefenderOwner|null, ownerRecords:new Map<string,OwnerRecord>(), enemies:[] as Enemy[], shots:[] as Shot[], queue:[] as Spawn[], next:1, laneClearAt:Array<number|null>(lanes.length).fill(null), ownerClearUsed:false, visualRevision:0, kills:0, round:1, clock:0, nextVolley:VOLLEY_INTERVAL, volleyUntil:0, boost:0, fire:[0,0,0,0,0,0], shotFlashUntil:[0,0,0,0,0,0], shotColors:Array<string>(6).fill("#ffdf55"), running:true, restart:0 }
const simulatorChannel = 'homestead-simulator'
type SimulatorEvent = {type:string; count:number; coins:number; source?:string; username?:string; viewerId?:string}
const simulatorMode = new URLSearchParams(location.search).get('mode') === 'simulator'
function enqueue(kind:Kind,count=1){
 for(let i=0;i<count;i++) game.queue.push({kind})
}
function applyTikTokEvent(data: SimulatorEvent){
 const username = typeof data.username === 'string' ? data.username.trim().slice(0,32) : undefined
 const viewerId = typeof data.viewerId === 'string' ? data.viewerId : undefined
 const defenderOwner = viewerId && (
  game.pendingOwner?.viewerId === viewerId ? game.pendingOwner :
  game.owner?.viewerId === viewerId ? game.owner : null
 )
 if(defenderOwner){
  if(data.type==='reaction' || data.type==='comment' || data.type==='gift'){
   defenderOwner.shotColor=OWNER_ACTION_COLOR[data.type]
   defenderOwner.bonusDamage=Math.min(MAX_OWNER_BONUS,defenderOwner.bonusDamage+OWNER_ACTION_DAMAGE[data.type])
  }
  return
 }
 const matchesViewer = (spawn: Spawn) => Boolean(viewerId && spawn.viewerId === viewerId)
 const active = game.enemies.find(enemy => enemy.hp > 0 && matchesViewer(enemy))
 const queued = game.queue.find(matchesViewer)
 const zombie = active ?? queued
 if(data.type==='join'){
  if(!zombie && username) game.queue.push({kind:'normal', username, viewerId})
  return
 }
 if(data.type==='gift'){
  if(zombie){
   if(active && active.kind !== 'boss') active.hp = stats.boss[0]
   zombie.kind = 'boss'
   zombie.tint = '#ffcf32'
   game.visualRevision++
  } else {
   game.queue.push({kind:'boss',username,viewerId,tint:'#ffcf32'})
  }
  game.boost=4
 } else if(zombie && (data.type==='reaction' || data.type==='comment')){
  zombie.tint = data.type==='reaction' ? '#3891f5' : '#ef4949'
  game.visualRevision++
 }
}
function applySimulatorEvent(data: SimulatorEvent){
 if(data.source==='tiktok'){
  applyTikTokEvent(data)
  return
 }
 if(!simulatorMode) return
 if(data.type==='join') enqueue('normal',data.count||1); if(data.type==='comment'){enqueue('fast',data.count||1);game.boost=3} if(data.type==='gift'){const tier=giftTier(Number(data.coins)||1);enqueue(tier.kind,tier.count*(data.count||1));game.boost=4} if(data.type==='reset'){game.enemies=[];game.shots=[];game.queue=[];game.pendingOwner=null;game.restart=0;game.running=true;game.round++;resetRoundAbilities();game.kills=0} if(data.type==='toggle') game.running=!game.running}

function Box({position,scale,color,rotation=[0,0,0]}:any){return <mesh position={position} scale={scale} rotation={rotation} castShadow receiveShadow><boxGeometry/><meshStandardMaterial color={color}/></mesh>}
function Ball({position,scale,color}:any){return <mesh position={position} scale={scale} castShadow receiveShadow><sphereGeometry args={[1,12,10]}/><meshStandardMaterial color={color}/></mesh>}
function Tree({x,z}:any){const ref=useRef<THREE.Group>(null!);useFrame(({clock})=>{ref.current.rotation.z=Math.sin(clock.elapsedTime*.7+x)*.025});return <group position={[x,0,z]}><mesh position={[0,.65,0]} castShadow><cylinderGeometry args={[.15,.22,1.3,7]}/><meshStandardMaterial color="#82502d"/></mesh><group ref={ref} position={[0,1.55,0]}>{[[-.38,0,0],[.34,.1,0],[0,.38,0],[0,0,.3]].map((p,i)=><Ball key={i} position={p} scale={[.63,.52,.58]} color={['#598a30','#77a63a','#88b83e','#6a9e32'][i]}/>)}</group></group>}
function resetRoundAbilities(){
 game.laneClearAt.fill(null)
 game.ownerClearUsed=false
 game.visualRevision++
 game.nextVolley=game.clock+VOLLEY_INTERVAL
 game.volleyUntil=0
}
function tryLaneClear(enemy:Enemy, previousZ:number){
 if(enemy.hp<=0 || previousZ>=LANE_CLEAR_Z || enemy.z<LANE_CLEAR_Z) return false
 if(game.laneClearAt[enemy.lane]!==null){
  if(game.ownerClearUsed) return false
  game.ownerClearUsed=true
 }
 game.laneClearAt[enemy.lane]=game.clock
 game.visualRevision++
 enemy.hp=0
 return true
}

function LaneClearEffects(){
 const rings=useRef<THREE.Group>(null!)
 useFrame(()=>{
  for(const [lane, child] of rings.current.children.entries()){
   const ring=child as THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>
   const triggered=game.laneClearAt[lane]
   const progress=triggered===null ? 1 : (game.clock-triggered)/LANE_CLEAR_DURATION
   ring.visible=game.restart<=0 && progress<1
   if(ring.visible){
    ring.scale.setScalar(.18+progress*1.2)
    ring.material.opacity=1-progress
   }
  }
 })
 return <group ref={rings}>
  {lanes.map(x=><mesh key={x} position={[x,.16,LANE_CLEAR_Z]} rotation={[-Math.PI/2,0,0]} visible={false}>
   <ringGeometry args={[.7,1,32]}/>
   <meshBasicMaterial color="#ffc34f" transparent depthWrite={false}/>
  </mesh>)}
 </group>
}

function volleyActiveNow(){
 return game.restart<=0 && game.clock<game.volleyUntil
}

function shotSettings(defenderIndex:number, volley:boolean){
 const owner=defenderIndex===5 ? game.owner : null
 const bonus=owner?.bonusDamage ?? 0
 return {
  damage:(50+bonus)*(volley?2:1),
  color:owner?.shotColor ?? (volley ? VOLLEY_COLOR : '#ffdf55'),
 }
}

function VolleyPulse(){
 const waves=useRef<THREE.Group>(null!)
 useFrame(()=>{
  const age=game.clock-(game.volleyUntil-VOLLEY_DURATION)
  for(let i=0;i<waves.current.children.length;i++){
   const ring=waves.current.children[i] as THREE.Mesh<THREE.RingGeometry,THREE.MeshBasicMaterial>
   const progress=(age-i*.18)/1.05
   ring.visible=volleyActiveNow() && progress>=0 && progress<1
   if(ring.visible){
    ring.scale.setScalar(.45+progress*2.9)
    ring.material.opacity=(1-progress)*.72
   }
  }
 })
 return <group ref={waves} position={[0,.066,FRONTLINE_Z]}>
  {[0,1,2].map(i=><mesh key={i} rotation={[-Math.PI/2,0,0]} visible={false}>
   <ringGeometry args={[.85,1,64]}/>
   <meshBasicMaterial color={VOLLEY_COLOR} transparent depthWrite={false}/>
  </mesh>)}
 </group>
}

function CowboyHat(){
 return <group position={[0,.33,0]} rotation={[.06,0,-.06]}>
  <Ball position={[0,.01,0]} scale={[.53,.048,.39]} color="#57351f"/>
  <Ball position={[-.42,.038,0]} scale={[.14,.07,.27]} color="#57351f"/>
  <Ball position={[.42,.038,0]} scale={[.14,.07,.27]} color="#57351f"/>
  <Ball position={[0,.12,0]} scale={[.28,.21,.245]} color="#70482d"/>
  <mesh position={[0,.089,0]} scale={[1,1,.9]} castShadow>
   <cylinderGeometry args={[.277,.285,.054,24]}/>
   <meshStandardMaterial color="#352015"/>
  </mesh>
 </group>
}

function RoyalCrown({clearReady}:{clearReady:boolean}){
 const gold=clearReady ? '#ffca46' : '#c49a55'
 return <group position={[0,.34,0]}>
  <mesh position={[0,.05,0]} castShadow>
   <cylinderGeometry args={[.325,.285,.14,24]}/>
   <meshStandardMaterial color={gold}/>
  </mesh>
  {Array.from({length:6},(_,i)=>{
   const angle=i*Math.PI/3
   return <mesh key={i} position={[Math.sin(angle)*.253,.155,Math.cos(angle)*.253]} castShadow>
    <coneGeometry args={[.085,.19,4]}/>
    <meshStandardMaterial color={gold}/>
   </mesh>
  })}
  <Ball position={[0,.062,-.31]} scale={[.07,.063,.034]} color={clearReady?'#48d1ee':'#6f2136'}/>
 </group>
}

function Defender({position,phase,main,hasLaneClear}:any){
 const flashMaterial=useRef<THREE.MeshBasicMaterial>(null!)
 const body=useRef<THREE.Group>(null!),arms=useRef<THREE.Group>(null!),head=useRef<THREE.Group>(null!), upper=useRef<THREE.Group>(null!), flash=useRef<THREE.Mesh>(null!)
 useFrame(({clock},dt)=>{const t=clock.elapsedTime+phase;const shoot=game.restart<=0 && game.clock<game.shotFlashUntil[phase];flash.current.visible=shoot;if(shoot)flashMaterial.current.color.set(game.shotColors[phase]);upper.current.rotation.y=THREE.MathUtils.damp(upper.current.rotation.y,defenderAim[phase],10,dt);body.current.position.y=Math.sin(t*2)*.012;head.current.rotation.z=Math.sin(t*.9)*.025;arms.current.rotation.x=THREE.MathUtils.damp(arms.current.rotation.x,shoot?-.16:game.fire[phase]>.1&&game.fire[phase]<.23?.23:0,16,dt)})
 const skin='#eeb786'
 return <group position={position} scale={main?1.15:1} rotation={[0,Math.PI,0]}>
  <group ref={body}>
  {/* Rounded shoes, trousers and the white tank top. */}
  <Ball position={[-.14,.12,.025]} scale={[.15,.12,.21]} color="#2d3330"/><Ball position={[.14,.12,.025]} scale={[.15,.12,.21]} color="#2d3330"/>
  <group ref={upper}><Ball position={[0,.35,0]} scale={[.28,.24,.19]} color="#303632"/><Ball position={[0,.65,0]} scale={[.29,.31,.19]} color={main?'#822543':'#fff9e9'}/>
  {main ? <>
   <Ball position={[0,.51,-.195]} scale={[.34,.37,.083]} color="#a7223d"/>
   <Ball position={[0,.25,-.203]} scale={[.31,.07,.085]} color="#e3af55"/>
   <Ball position={[0,.84,-.135]} scale={[.33,.079,.143]} color="#fff1d2"/>
  </> : <>
   <Ball position={[0,.49,-.18]} scale={[.19,.105,.055]} color="#343c35"/><Box position={[0,.49,-.228]} scale={[.09,.035,.016]} color="#c5ae79"/>
  </>}
  <Ball position={[0,.95,0]} scale={[.13,.13,.13]} color={skin}/>
  <group ref={head} position={[0,1.25,0]}>
   {main ? <RoyalCrown clearReady={hasLaneClear}/> : hasLaneClear&&<CowboyHat/>}
   <Ball position={[0,0,0]} scale={[.39,.37,.35]} color={skin}/><Ball position={[-.375,-.06,0]} scale={[.075,.105,.07]} color={skin}/><Ball position={[.375,-.06,0]} scale={[.075,.105,.07]} color={skin}/>
   <Ball position={[-.135,-.01,.326]} scale={[.04,.045,.022]} color="#49352a"/><Ball position={[.135,-.01,.326]} scale={[.04,.045,.022]} color="#49352a"/>
   <Ball position={[0,-.09,.345]} scale={[.06,.045,.045]} color="#d79769"/>
   <Ball position={[-.23,-.12,.27]} scale={[.07,.035,.02]} color="#e7a394"/><Ball position={[.23,-.12,.27]} scale={[.07,.035,.02]} color="#e7a394"/>
   {[-.14,.14].map(x=><mesh key={x} position={[x,.005,.336]}><torusGeometry args={[.085,.012,8,20]}/><meshStandardMaterial color="#eee1c5"/></mesh>)}
   <Box position={[0,.01,.34]} scale={[.105,.018,.018]} color="#eee1c5"/>
   <Box position={[-.14,.12,.31]} scale={[.14,.025,.025]} color="#75503a"/><Box position={[.14,.12,.31]} scale={[.14,.025,.025]} color="#75503a"/>
   {/* Glasses arms remain visible from the fixed rear camera. */}
   <Box position={[-.37,0,.04]} scale={[.018,.018,.46]} color="#eee1c5"/><Box position={[.37,0,.04]} scale={[.018,.018,.46]} color="#eee1c5"/>
  </group>
  <group ref={arms}>
   <Ball position={[-.31,.73,.13]} scale={[.12,.19,.12]} color={skin}/><Ball position={[.31,.73,.13]} scale={[.12,.19,.12]} color={skin}/>
   <Ball position={[-.21,.65,.28]} scale={[.1,.1,.13]} color={skin}/><Ball position={[.21,.65,.28]} scale={[.1,.1,.13]} color={skin}/>
   {[-1,1].flatMap(side=>[0,1,2].map(i=><Ball key={side+':'+i} position={[side*(.401-i*.009),.77-i*.044,.15+i*.026]} scale={[.013,.026,.026]} color="#976541"/>))}
   <mesh ref={flash} visible={false} position={[0,.72,.83]} scale={[.14,.105,.2]}><octahedronGeometry/><meshBasicMaterial ref={flashMaterial} color="#ffbe4d"/></mesh>
   {/* A compact blaster, held across both hands and pointing forward. */}
   <Box position={[0,.7,.34]} scale={[.19,.14,.38]} color="#46504b"/><Box position={[0,.72,.61]} scale={[.075,.075,.32]} color="#303b38"/>
   <Box position={[0,.58,.3]} scale={[.08,.18,.1]} color="#76573c"/><Box position={[0,.79,.34]} scale={[.08,.04,.14]} color="#a4a991"/>
  </group>
 </group></group></group>
}
function ZombieNameplate({name,bot}:{name:string;bot?:boolean}){
 const sprite=useRef<THREE.Sprite>(null!)
 useLayoutEffect(()=>{
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d')
  if(!ctx) return
  const label=bot ? 'BOT · '+name : '@'+name
  const font='600 23px system-ui, sans-serif'
  ctx.font=font
  canvas.width=Math.ceil(ctx.measureText(label).width)+24
  canvas.height=38
  ctx.font=font
  ctx.fillStyle=bot ? '#303641' : '#241a12'
  ctx.beginPath()
  ctx.roundRect(1,1,canvas.width-2,36,12)
  ctx.fill()
  ctx.fillStyle=bot ? '#bfe0ff' : '#fff4d9'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(label,canvas.width/2,19)
  const texture=new THREE.CanvasTexture(canvas)
  texture.colorSpace=THREE.SRGBColorSpace
  const material=sprite.current.material
  material.map=texture
  material.needsUpdate=true
  sprite.current.scale.set(Math.min(2.05,canvas.width/155),.245,1)
  return ()=>texture.dispose()
 },[name,bot])
 return <sprite ref={sprite} position={[0,1.88,0]} renderOrder={10}>
  <spriteMaterial transparent depthWrite={false} toneMapped={false}/>
 </sprite>
}

function Person({enemy,zombie=false,kind='normal',position=[0,0,0],phase=0,shoot=false,main=false,hit=0}:any){const g=useRef<THREE.Group>(null!),left=useRef<THREE.Group>(null!),right=useRef<THREE.Group>(null!),leg1=useRef<THREE.Group>(null!),leg2=useRef<THREE.Group>(null!); useFrame(({clock})=>{const t=clock.elapsedTime+phase; if(!g.current)return;if(enemy)g.current.position.set(lanes[enemy.lane]+Math.sin(enemy.phase+game.clock)*.08,0,enemy.z);if(game.restart>0)return;g.current.rotation.z=zombie?Math.sin(t*4)*.08+(enemy?.hit??hit)*.55:Math.sin(t*1.6)*.015;left.current.rotation.x=zombie?-.75+Math.sin(t*5)*.3:shoot?-.9: -.4;right.current.rotation.x=zombie?-.75-Math.sin(t*5)*.3:shoot?-.9: -.4;leg1.current.rotation.x=zombie?Math.sin(t*5)*.45:0;leg2.current.rotation.x=-leg1.current.rotation.x}); const skin=zombie?(enemy?.tint ?? '#acb98a'):'#e9ad72';const size=kind==='boss'?1.65:kind==='giant'?1.35:main?1.15:1;return <group position={position} scale={size} ref={g} rotation={[0,zombie?0:Math.PI,0]}>
{enemy?.username&&<ZombieNameplate name={enemy.username} bot={enemy.bot}/>}
<Ball position={[0,.72,0]} scale={[.25,.31,.17]} color={zombie?(kind==='armored'?'#666f65':'#866453'):'#f9f6e7'}/><Ball position={[0,1.23,0]} scale={[.36,.36,.33]} color={skin}/><Ball position={[-.14,1.25,.3]} scale={[.055,.065,.035]} color={zombie?'#f1efd8':'#362d25'}/><Ball position={[.14,1.25,.3]} scale={[.055,.065,.035]} color={zombie?'#f1efd8':'#362d25'}/><Ball position={[0,1.075,.305]} scale={[.105,.071,.025]} color="#4b302a"/>
<Ball position={[0,1.103,.328]} scale={[.049,.013,.014]} color="#e7dcc5"/>
{[-1,1].map(side=><Box key={side} position={[side*.135,1.347,.299]} rotation={[0,0,side*.17]} scale={[.103,.029,.03]} color="#504536"/>)}
{Math.floor(phase)%6!==0&&<group position={[0,1.46,0]}>
 <Ball position={[0,.045,0]} scale={[.365,.14,.34]} color={['#8a7857','#b43b35','#343637','#765245','#bda382','#404848'][Math.floor(phase)%6]}/>
 {Math.floor(phase)%6>=2&&Math.floor(phase)%6<=4&&<Ball position={[0,-.06,.047]} scale={[.385,.037,.38]} color={['','#b43b35','#343637','#765245','#bda382'][Math.floor(phase)%6]}/>}
</group>}
<Box position={[0,.63,.164]} scale={[.05,.27,.025]} color="#b39b7d"/>
<Ball position={[-.12,.085,.09]} scale={[.12,.09,.16]} color="#4b392f"/><Ball position={[.12,.085,.09]} scale={[.12,.09,.16]} color="#4b392f"/>
<group ref={left} position={[-.29,.9,0]}><Ball position={[-.04,-.14,0]} scale={[.1,.22,.1]} color={skin}/></group><group ref={right} position={[.29,.9,0]}><Ball position={[.04,-.14,0]} scale={[.1,.22,.1]} color={skin}/>{!zombie&&<Box position={[-.1,-.2,.27]} scale={[.12,.12,.48]} color="#343a35"/>}</group><group ref={leg1} position={[-.12,.46,0]}><Ball position={[0,-.19,0]} scale={[.11,.22,.12]} color="#383c35"/></group><group ref={leg2} position={[.12,.46,0]}><Ball position={[0,-.19,0]} scale={[.11,.22,.12]} color="#383c35"/></group></group>}
function Projectile({shot}:{shot:Shot}) {
 const mesh=useRef<THREE.Mesh>(null!)
 useFrame(()=>{
  mesh.current.visible=shot.z>-50
  mesh.current.position.set(shot.x,.9,shot.z)
 })
 return <mesh ref={mesh} position={[shot.x,.9,shot.z]} scale={shot.damage>50?[.077,.077,.31]:[.047,.047,.22]}>
  <sphereGeometry args={[1,8,6]}/><meshBasicMaterial color={shot.color}/>
 </mesh>
}
function GroundTiles(){
 const tiles=useRef<THREE.InstancedMesh>(null!)
 useLayoutEffect(()=>{
  const tile=new THREE.Object3D()
  const color=new THREE.Color()
  tile.scale.set(1.349,.016,.839)
  for(let i=0;i<120;i++){
   const row=Math.floor(i/5), z=-15.7+row*.84
   const palette=z<2.25?['#ad7941','#b68145','#b98349']:['#779833','#81a338','#749631']
   tile.position.set((i%5-2)*1.35,.012,z)
   tile.updateMatrix()
   tiles.current.setMatrixAt(i,tile.matrix)
   tiles.current.setColorAt(i,color.set(palette[Math.floor((Math.sin(i*127.1+row*31.7)*.499+.5)*3)]))
  }
  tiles.current.instanceMatrix.needsUpdate=true
  tiles.current.computeBoundingSphere()
 },[])
 return <instancedMesh ref={tiles} args={[undefined,undefined,120]} receiveShadow>
  <boxGeometry/><meshStandardMaterial/>
 </instancedMesh>
}
function selectTarget(defender: (typeof defenders)[number]) {
 let ownLane: Enemy | undefined
 let otherLane: Enemy | undefined
 let nearestDistance = Infinity
 const isFrontline = defender.i < lanes.length
 for (const enemy of game.enemies) {
  const forward = defender.z - enemy.z
  if (enemy.hp <= 0 || forward <= .3) continue
  if (isFrontline && enemy.lane === defender.i) {
   if (!ownLane || enemy.z > ownLane.z) ownLane = enemy
   continue
  }
  if (forward >= 7.2) continue
  // The garden defender prioritizes the zombie closest to the home.
  const distance = isFrontline ? Math.hypot(lanes[enemy.lane] - defender.x, forward) : forward
  if (distance < nearestDistance) {
   nearestDistance = distance
   otherLane = enemy
  }
 }
 // Reserve the lane even while its first zombie is still approaching firing range.
 if (ownLane) return defender.z - ownLane.z < 7.2 ? ownLane : undefined
 return otherLane
}

function recordOwnerTenure(records:Map<string,OwnerRecord>, owner:DefenderOwner, activeClock:number){
 const seconds=Math.floor(Math.max(0,activeClock-owner.since))
 if(seconds>(records.get(owner.viewerId)?.seconds ?? -1)){
  records.set(owner.viewerId,{viewerId:owner.viewerId,username:owner.username,seconds})
 }
}
function topOwners(){
 const records = new Map(game.ownerRecords)
 if(game.owner) recordOwnerTenure(records,game.owner,game.clock)
 return [...records.values()].sort((a,b)=>b.seconds-a.seconds).slice(0,5)
}
function ownerDuration(seconds:number){
 const minutes=Math.floor(seconds/60)
 return minutes>0 ? minutes+'m '+seconds%60+'s' : seconds+'s'
}

function canWinRound(zombie:Spawn, testMode:boolean){
 return !zombie.bot && (testMode || Boolean(zombie.viewerId && zombie.username))
}

function spawnNextZombie(){
 const viewerSpawn=game.queue[0]
 if(game.enemies.length>=MAX_ACTIVE_ZOMBIES){
  if(!viewerSpawn) return
  // Give a viewer the slot of the bot furthest from the defenders.
  let furthestBot=-1
  for(let i=0;i<game.enemies.length;i++){
   const enemy=game.enemies[i]
   if(enemy.bot && (furthestBot<0 || enemy.z<game.enemies[furthestBot].z)) furthestBot=i
  }
  if(furthestBot<0) return
  game.enemies.splice(furthestBot,1)
 }
 if(!viewerSpawn && simulatorMode) return
 const id=game.next++
 const spawn=game.queue.shift() ?? {kind:'normal' as const,bot:true,username:BOT_NAMES[id%BOT_NAMES.length]+' '+id}
 const lane=Math.floor(Math.random()*lanes.length)
 const z=game.enemies.reduce((entry,enemy)=>enemy.lane===lane ? Math.min(entry,enemy.z-.82) : entry,-10.8)
 game.enemies.push({...spawn,id,hp:stats[spawn.kind][0],lane,z,phase:Math.random()*6,hit:0})
}

function Scene({onRoundResult,onRestartCountdown,onVolleyCountdown}:{onRoundResult:(winner:string|null)=>void;onRestartCountdown:(seconds:number)=>void;onVolleyCountdown:(seconds:number)=>void}){const [,render]=useState(0); const previous=useRef('')
const resultVisible=useRef(false)
const lastRestartCountdown=useRef(ROUND_RESTART_SECONDS)
const lastCountdown=useRef(VOLLEY_INTERVAL)
function updateSceneMembership(){
 const revision=game.visualRevision+':'+game.next+':'+game.enemies.length+':'+game.shots.length
 if(game.restart<=0 && resultVisible.current){
  resultVisible.current=false
  onRoundResult(null)
 }
 if(revision!==previous.current){previous.current=revision;render(n=>n+1)}
}
useFrame((_,delta)=>{const dt=Math.min(delta,.05);if(!game.running){updateSceneMembership();return;}game.boost=Math.max(0,game.boost-dt);if(game.restart>0){
 game.restart=game.restart-delta>1e-6 ? game.restart-delta : 0
 const seconds=Math.ceil(game.restart)
 if(seconds!==lastRestartCountdown.current){
  lastRestartCountdown.current=seconds
  onRestartCountdown(seconds)
 }
 if(game.restart<=0){
  if(game.pendingOwner){
   if(game.owner?.viewerId!==game.pendingOwner.viewerId){
    if(game.owner) recordOwnerTenure(game.ownerRecords,game.owner,game.clock)
    game.owner={...game.pendingOwner,since:game.clock}
   }
   game.pendingOwner=null
   game.queue=game.queue.filter(spawn=>spawn.viewerId!==game.owner?.viewerId)
   game.visualRevision++
  }
  game.enemies=[]
  game.shots=[]
  game.round++
  resetRoundAbilities()
  lastCountdown.current=VOLLEY_INTERVAL
  onVolleyCountdown(VOLLEY_INTERVAL)
 }
 updateSceneMembership()
 return
}
 game.clock+=dt
 if(game.clock>=game.nextVolley){
  game.volleyUntil=game.clock+VOLLEY_DURATION
  game.nextVolley+=VOLLEY_INTERVAL
 }
 const volleyActive=volleyActiveNow()
 const countdown=volleyActive
  ? -Math.ceil(game.volleyUntil-game.clock)
  : Math.ceil(game.nextVolley-game.clock)
 if(countdown!==lastCountdown.current){
  lastCountdown.current=countdown
  onVolleyCountdown(countdown)
 }
 const spawnRate=simulatorMode ? 3 : 6
 if(Math.floor(game.clock*spawnRate)!==Math.floor((game.clock-dt)*spawnRate)) spawnNextZombie()
 for(const e of game.enemies){const previousZ=e.z;e.hit=Math.max(0,e.hit-dt);let ahead=game.enemies.some(o=>o!==e&&o.hp>0&&o.lane===e.lane&&o.z>e.z&&o.z-e.z<.7);if(!ahead)e.z+=dt*.85*stats[e.kind][1]*(game.boost>0?1.15:1);if(tryLaneClear(e,previousZ))continue;if(e.hp>0 && e.z>=FINISH_Z){
 e.z=FINISH_Z
 if(!canWinRound(e,simulatorMode)){
  e.hp=0
  continue
 }
 game.pendingOwner=e.viewerId && e.username ? {viewerId:e.viewerId,username:e.username,bonusDamage:0,since:game.clock} : null
 game.restart=ROUND_RESTART_SECONDS
 lastRestartCountdown.current=ROUND_RESTART_SECONDS
 onRestartCountdown(ROUND_RESTART_SECONDS)
 game.shots=[]
 game.fire.fill(0)
 resultVisible.current=true
 onRoundResult(e.username ? '@'+e.username : '')
 updateSceneMembership()
 return
}}for(const d of defenders){game.fire[d.i]-=dt;const target=selectTarget(d);if(target){
const yaw=Math.atan2(d.x-lanes[target.lane],d.z-target.z);
defenderAim[d.i]=yaw;
if(game.fire[d.i]<=0){const reach=MUZZLE_REACH*(d.i===5?1.15:1);const shot=shotSettings(d.i,volleyActive);game.shotColors[d.i]=shot.color;game.shots.push({id:game.next++,x:d.x-Math.sin(yaw)*reach,z:d.z-Math.cos(yaw)*reach,target:target.id,powered:volleyActive,...shot});game.fire[d.i]=(volleyActive?.24:.45)+Math.random()*.2;game.shotFlashUntil[d.i]=game.clock+.09}}else{defenderAim[d.i]=(2-d.i)*.16}}for(const s of game.shots){const e=game.enemies.find(e=>e.id===s.target);if(!e){s.z=-100;continue}const dx=lanes[e.lane]-s.x,dz=e.z-s.z,dist=Math.hypot(dx,dz),step=dt*(s.powered?13:9);if(dist<step+.2){e.hp-=s.damage;e.hit=.15;s.z=-100}else{s.x+=dx/dist*step;s.z+=dz/dist*step}}game.shots=game.shots.filter(s=>s.z>-50);const dead=game.enemies.filter(e=>e.hp<=0);game.kills+=dead.length;game.enemies=game.enemies.filter(e=>e.hp>0);updateSceneMembership()},-1);return <><hemisphereLight args={["#fff4dd","#78704b",1.45]}/><directionalLight position={[-5,12,4]} color="#ffe2b6" intensity={2.1} castShadow shadow-normalBias={.035} shadow-radius={3} shadow-mapSize={[1024,1024]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={12} shadow-camera-bottom={-12}/><color attach="background" args={['#cfdfb0']}/><Box position={[0,-.17,-1]} scale={[50,.3,70]} color="#78a83d"/><Box position={[0,-.01,-9]} scale={[6.8,.04,21]} color="#b98a4f"/><GroundTiles/><VolleyPulse/><LaneClearEffects/>{[-3.65,3.65].map(x=><group key={x}>{Array.from({length:14},(_,i)=><Box key={i} position={[x,.32,-9+i*1.05]} scale={[.12,.65,.12]} color="#b47b4c"/>)}<Box position={[x,.4,-2.2]} scale={[.09,.12,14]} color="#d09a64"/></group>)}{[-4.1,4.1].flatMap(x=>[-12,-8,-4,0,8.8].map(z=><Tree key={x+','+z} x={x} z={z}/>))}<Garden/><GrassEdges/>{lanes.map(x=><mesh key={x} position={[x,.012,FRONTLINE_Z]} scale={[.51,.025,.43]} receiveShadow><sphereGeometry args={[1,20,8]}/><meshStandardMaterial color="#946039"/></mesh>)}{defenders.map(d=><Defender key={d.i} position={[d.x,0,d.z]} main={d.i===5} phase={d.i} hasLaneClear={d.i===lanes.length ? !game.ownerClearUsed : game.laneClearAt[d.i]===null}/>)}{game.enemies.map(e=><Person key={e.id} zombie enemy={e} kind={e.kind} position={[lanes[e.lane]+Math.sin(e.phase+game.clock)*.08,0,e.z]} phase={e.phase}/>)}{game.shots.map(s=><Projectile key={s.id} shot={s}/>)}{Array.from({length:28},(_,i)=><Ball key={i} position={[Math.sin(i*73)*3.3,.06,3+((i*1.77)%5)]} scale={[.06,.05,.06]} color={i%3?'#fff5ce':'#f0b5a3'}/>)}</>}
const simulatorGiftGuide = [
 ['1–4', '1 Fast'],
 ['5–19', '2 Cap'],
 ['20–99', '3 Helmet'],
 ['100–499', '2 Armoured'],
 ['500–999', '1 Giant'],
 ['1,000–4,999', '3 Giants'],
 ['5,000+', '1 Boss'],
]

function OwnerRanking({leaders}:{leaders:OwnerRecord[]}){
 return leaders.length ? <ol className="owner-ranking">
  {leaders.map(owner=><li key={owner.viewerId}>
   <span title={'@'+owner.username}>@{owner.username}</span>
   <span className="owner-duration">{ownerDuration(owner.seconds)}</span>
  </li>)}
 </ol> : <span>No owner wins yet</span>
}

function LiveGiftGuide(){
 const [tick,setTick]=useState(0)
 useEffect(()=>{
  if(simulatorMode) return
  const timer=setInterval(()=>setTick(value=>(value+1)%6),1000)
  return ()=>clearInterval(timer)
 },[])
 const showOwners=!simulatorMode && tick>=3
 const leaders=showOwners ? topOwners() : []
 return <aside className="gift-guide" aria-label={showOwners ? 'Longest owner reigns' : 'Gift zombie types'}>
  {showOwners ? <>
   <strong>Top 5 owners · longest reign</strong>
   <OwnerRanking leaders={leaders}/>
  </> : <>
   {!simulatorMode&&<><strong>LIVE gifts → Yellow Boss</strong><span>Owner gifts boost defender damage</span></>}
   <strong>{simulatorMode ? 'Gift tiers' : 'Simulator gift tiers'}</strong>
   <dl>{simulatorGiftGuide.map(([coins,zombies])=><div key={coins}><dt>{coins} coins</dt><dd>{zombies}</dd></div>)}</dl>
  </>}
 </aside>
}

function App(){
 const [winner,setWinner]=useState<string|null>(null)
 const [restartCountdown,setRestartCountdown]=useState(ROUND_RESTART_SECONDS)
 const [totalGiftCoins,setTotalGiftCoins]=useState(0)
 const [volleyCountdown,setVolleyCountdown]=useState(VOLLEY_INTERVAL)
 useEffect(()=>{
  function receiveEvent(event: SimulatorEvent){
   applySimulatorEvent(event)
   if(event.type==='gift' || event.type==='gift-coins'){
    const coins=event.source==='tiktok' ? event.coins : event.coins*event.count
    if(Number.isSafeInteger(coins) && coins>0) setTotalGiftCoins(total=>total+coins)
   }
  }
  if(simulatorMode){
   const channel = new BroadcastChannel(simulatorChannel)
   channel.onmessage = ({data}) => receiveEvent(data)
   return () => channel.close()
  }

  let stopped = false
  let socket: WebSocket
  let retry: ReturnType<typeof setTimeout>
  function connect(){
   socket = new WebSocket('ws://127.0.0.1:5174')
   socket.onmessage = ({data}) => {
    try {
     const event = JSON.parse(data)
     if(event?.source === 'tiktok') receiveEvent(event)
    } catch {
     // Ignore malformed messages.
    }
   }
   socket.onclose = () => {
    if(!stopped) retry = setTimeout(connect,2000)
   }
  }
  connect()
  return () => {
   stopped = true
   clearTimeout(retry)
   socket.close()
  }
 },[])

 return <main className="stream">
  <Canvas shadows camera={{position:[0,15,18],fov:39,near:.1,far:100}} onCreated={({camera})=>camera.lookAt(0,0,1.1)}>
   <Scene onRoundResult={setWinner} onRestartCountdown={setRestartCountdown} onVolleyCountdown={setVolleyCountdown}/>
  </Canvas>
  <div className="owner-label"><span className="viewer-bubble owner-bubble">{game.owner ? '@'+game.owner.username : 'Owner'}</span></div>
  <div className="gift-total">Gift coins <strong>{totalGiftCoins.toLocaleString()}</strong></div>
  <div className={volleyCountdown<0?'volley-clock is-active':'volley-clock'}>
   <span>{volleyCountdown<0?'Power Volley active':'Power Volley'}</span>
   <strong>{volleyCountdown<0 ? Math.abs(volleyCountdown)+'s' : Math.floor(volleyCountdown/60)+':'+String(volleyCountdown%60).padStart(2,'0')}</strong>
  </div>
  <LiveGiftGuide/>
  {winner!==null&&<div className="round-result-layer">
   <div className="round-result" role="status">
    <strong>Zombies win!</strong>
    <span>{winner ? winner+' reached the end.' : 'The homeowner lost.'}</span>
    <span>Next round in {restartCountdown}s</span>
    <div className="round-owner-rankings">
     <b>Top 5 longest owner reigns</b>
     <OwnerRanking leaders={topOwners()}/>
    </div>
   </div>
  </div>}
 </main>
}
function Controls(){
 const [name,setName]=useState('Viewer')
 const [coins,setCoins]=useState(1)
 const [count,setCount]=useState(1)
 const [status,setStatus]=useState('')
 function send(type:string,n=count,giftCoins=coins){
  const channel = new BroadcastChannel(simulatorChannel)
  channel.postMessage({type,username:name,coins:giftCoins,count:n})
  channel.close()
  setStatus('Event sent to the test game.')
 }
 return <div className="panel"><a href="/?mode=simulator" target="_blank" rel="noopener">Open test game</a><h1>LIVE event simulator</h1><p>Open the test game in another tab in this browser before sending events.</p><label>Username<input value={name} onChange={e=>setName(e.target.value)}/></label><label>Number of events<input type="number" min="1" max="100" value={count} onChange={e=>setCount(Math.max(1,Math.min(100,+e.target.value)))}/></label><label>Gift coins<input type="number" min="1" value={coins} onChange={e=>setCoins(+e.target.value)}/></label><div className="buttons"><button onClick={()=>send('join',1)}>Viewer joins</button><button onClick={()=>send('join',10)}>10 viewers</button><button onClick={()=>send('join',100)}>100 viewers</button><button onClick={()=>send('comment')}>Send comments</button><button onClick={()=>send('gift')}>Send gift</button><button onClick={()=>{send('gift',1,500)}}>Giant gift</button><button onClick={()=>{send('gift',1,5000)}}>Boss gift</button><button onClick={()=>send('toggle',1,0)}>Pause / resume</button><button onClick={()=>send('reset',1,0)}>Restart round</button></div><p role="status">{status}</p></div>}
createRoot(document.getElementById('root')!).render(location.pathname==='/simulator'||location.pathname==='/admin'?<Controls/>:<App/> )
