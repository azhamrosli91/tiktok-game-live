import React, {useLayoutEffect,useRef} from 'react'
import {useFrame} from '@react-three/fiber'
import {Color,Object3D,type Group,type InstancedMesh} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

type Point = [number, number, number]
const noise = (n:number) => Math.sin(n * 127.1) * .5 + .5
function Shape({at,size,color,rock=false,tilt=0}:{at:Point,size:Point,color:string,rock?:boolean,tilt?:number}) {
 return <mesh position={at} scale={size} rotation={[0,.24,tilt]} castShadow receiveShadow>
  {rock ? <dodecahedronGeometry args={[1,0]}/> : <sphereGeometry args={[1,12,8]}/>}
  <meshStandardMaterial color={color} roughness={.9}/>
 </mesh>
}
function Plant({x,z,pink=false,flower=false}:{x:number,z:number,pink?:boolean,flower?:boolean}) {
 const leaves=useRef<Group>(null!)
 useFrame(({clock})=>{leaves.current.rotation.z=Math.sin(clock.elapsedTime*1.4+x+z)*.065})
 return <group position={[x,0,z]} ref={leaves}>
  {[0,1,2,3,4,5].map(i=><group key={i} rotation={[0,i*Math.PI/3,0]}><Shape at={[.15,.13,0]} size={flower?[.15,.045,.055]:[.4,.12,.16]} color={i%2?'#59892b':'#749f2f'} tilt={.5}/></group>)}
  {flower&&<group position={[0,pink?.48:.23,0]} scale={pink?1.6:.7}>
   {[0,1,2,3,4].map(i=><group key={i} rotation={[0,i*2*Math.PI/5,0]}><Shape at={[.09,0,0]} size={[.08,.036,.052]} color={pink?'#e95b81':'#fff7db'}/></group>)}
   <Shape at={[0,.025,0]} size={[.045,.04,.045]} color="#efb73e"/>
  </group>}
 </group>
}
function Flock({x,z,phase}:{x:number,z:number,phase:number}) {
 const hen=useRef<Group>(null!), chick=useRef<Group>(null!), head=useRef<Group>(null!)
 useFrame(({clock})=>{
  const t=clock.elapsedTime*.63+phase
  hen.current.position.set(x+Math.cos(t)*.34,0,z+Math.sin(t)*.22)
  chick.current.position.set(x+Math.cos(t-1.5)*.34,0,z+Math.sin(t-1.5)*.22)
  hen.current.rotation.y=Math.atan2(-Math.sin(t)*.34,Math.cos(t)*.22)
  chick.current.rotation.y=t
  head.current.rotation.x=Math.max(0,Math.sin(t*4))*.62
 })
 return <><group ref={hen}>
  <Shape at={[0,.21,0]} size={[.14,.17,.21]} color="#fff1d5"/>
  <Shape at={[0,.31,-.19]} size={[.09,.13,.11]} color="#fff8df" tilt={.2}/>
  <group ref={head} position={[0,.32,.12]}><Shape at={[0,.04,.045]} size={[.09,.11,.09]} color="#fff8df"/><Shape at={[0,.15,.045]} size={[.035,.055,.06]} color="#c74438"/><Shape at={[0,.031,.137]} size={[.045,.026,.05]} color="#ed9b32"/><Shape at={[.071,.066,.098]} size={[.019,.019,.019]} color="#38291d"/></group>
 </group><group ref={chick}><Shape at={[0,.13,0]} size={[.095,.105,.1]} color="#ffd64d"/><Shape at={[0,.2,.05]} size={[.073,.07,.065]} color="#ffe16a"/><Shape at={[0,.19,.116]} size={[.035,.022,.03]} color="#ed9b32"/></group></>
}
export const GARDEN_FENCE_Z = 4.4

const sandbagGeometry = new RoundedBoxGeometry(.49,.205,.38,2,.09)
const sandbagColors = ['#b68f58','#c5a36b','#ac8959','#d1b17a']
const wireVertices = new Float32Array(Array.from({length:15},(_,i)=>{
 const x=-1.35+i*.18
 return [x,.47,-.015,x+.18,.85,-.015,x+.18,.47,-.015,x,.85,-.015]
}).flat())

function SandbagBarrier({side}:{side:number}){
 return <group position={[side*2.45,0,GARDEN_FENCE_Z]}>
  {[0,1].map(row=>Array.from({length:6},(_,i)=>(
   <mesh key={row+':'+i} geometry={sandbagGeometry} position={[(i-2.5)*.46+(row-.5)*.17,.106+row*.169,0]} rotation={[0,(noise(i+row*7)-.5)*.12,0]} castShadow receiveShadow>
    <meshStandardMaterial color={sandbagColors[(i+row*3)%sandbagColors.length]} roughness={1}/>
   </mesh>
  )))}
  {[-1.4,0,1.4].map(x=><mesh key={x} position={[x,.63,-.02]} castShadow>
   <cylinderGeometry args={[.036,.042,.58,8]}/><meshStandardMaterial color="#585d50"/>
  </mesh>)}
  {[.47,.85].map(y=><mesh key={y} position={[0,y,-.015]} rotation={[0,0,Math.PI/2]}>
   <cylinderGeometry args={[.014,.014,2.8,6]}/><meshStandardMaterial color="#697164"/>
  </mesh>)}
  <lineSegments>
   <bufferGeometry><bufferAttribute attach="attributes-position" args={[wireVertices,3]}/></bufferGeometry>
   <lineBasicMaterial color="#59615a" transparent opacity={.84}/>
  </lineSegments>
 </group>
}

export function Garden() {
 return <group>
  {[-1,1].map(side=><SandbagBarrier key={side} side={side}/>)}
  {Array.from({length:22},(_,i)=><Shape key={i} at={[(i%2-.5)*.49+(noise(i)-.5)*.18,.034,4.65+Math.floor(i/2)*.45]} size={[.33,.074,.27]} color={i%2?'#aaa498':'#c1b7a5'} rock/>)}
  {[-1,1].flatMap(side=>Array.from({length:12},(_,i)=><Plant key={side+':'+i} x={side*(2.55+noise(i)*1.24)} z={4.65+i*.38} flower={i%3===0} pink={side===1&&i>=6}/>))}
  <Shape at={[-2.78,.18,6.8]} size={[.47,.43,.39]} color="#9c9594" rock/>
  <Shape at={[2.88,.23,7.75]} size={[.53,.54,.41]} color="#85818d" rock/>
  <group position={[-2.33,0,7.35]}><Shape at={[0,.32,0]} size={[.28,.35,.27]} color="#ab552c"/><mesh position={[0,.61,0]} rotation={[-Math.PI/2,0,0]}><torusGeometry args={[.16,.044,12,24]}/><meshStandardMaterial color="#bc6d3b"/></mesh><Shape at={[0,.586,0]} size={[.15,.024,.15]} color="#613319"/></group>
  <Flock x={1.65} z={6.05} phase={0}/><Flock x={-1.65} z={7.8} phase={3}/>
 </group>
}

export function GrassEdges() {
 const grass = useRef<InstancedMesh>(null!)
 useLayoutEffect(()=>{
  const blade = new Object3D()
  const color = new Color()
  for(let i=0;i<480;i++){
   const z=-13+noise(i*7+41)*23
   const x=(i%2===0?-1:1)*(z<3 ? 3.26+noise(i*3+14)*.95 : .72+noise(i*3+14)*3.4)
   const height=.04+noise(i*2+17)*.15
   blade.position.set(x,height*.45,z)
   blade.rotation.set(.1,noise(i*11+1)*Math.PI,(noise(i+11)-.5)*.85)
   blade.scale.set(.032,height,.024)
   blade.updateMatrix()
   grass.current.setMatrixAt(i,blade.matrix)
   grass.current.setColorAt(i,color.set(['#597d27','#739330','#8ba93e'][i%3]))
  }
  grass.current.instanceMatrix.needsUpdate=true
 },[])
 return <instancedMesh ref={grass} args={[undefined,undefined,480]} receiveShadow>
  <coneGeometry args={[1,1,3]}/><meshStandardMaterial color="#ffffff" roughness={1}/>
 </instancedMesh>
}
