import { useMemo, useRef, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { RoundedBox, OrbitControls, ContactShadows } from '@react-three/drei';
import * as T from 'three';
import { stalls } from '../config/stalls';
import { useGame } from '../stores/game';
import { CharacterHead, CharacterClothes, characterSkin } from './characters/Appearance';
import { activityAt, poseFor } from './activities';
import { tables, walkingStops, findPath, clearSegment } from './navigation/walking';
const cream='#fff1cc', metal='#a6aaa2';
function Box({p=[0,0,0],s=[1,1,1],c=cream,r=.04,...props}:any){return <RoundedBox position={p} args={s} radius={r} smoothness={2} castShadow receiveShadow {...props}><meshStandardMaterial color={c} roughness={.85}/></RoundedBox>}
function Ball({p=[0,0,0],s=[1,1,1],c=cream}:any){return <mesh position={p} scale={s} castShadow><sphereGeometry args={[1,16,12]}/><meshStandardMaterial color={c} roughness={.9}/></mesh>}
function Cyl({p=[0,0,0],r=.2,h=.3,c=cream,rt}:any){return <mesh position={p} rotation={rt} castShadow receiveShadow><cylinderGeometry args={[r,r,h,24]}/><meshStandardMaterial color={c} roughness={.8}/></mesh>}
function Sign({text,p,w=2.5,h=.38,color=cream,bg='#784e35'}:any){const texture=useMemo(()=>{const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=160;const ctx=canvas.getContext('2d')!;ctx.fillStyle=bg;ctx.fillRect(0,0,1024,160);ctx.fillStyle=color;ctx.font='bold 78px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,512,85,970);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t},[text,color,bg]);useEffect(()=>()=>texture.dispose(),[texture]);return <mesh position={p}><planeGeometry args={[w,h]}/><meshStandardMaterial map={texture} roughness={1}/></mesh>}
function Food({kind,scale=1}:any){return <group scale={scale}>{kind==='burger'?<><Cyl r={.49} h={.13} c="#d9913c"/><Cyl p={[0,.12,0]} r={.48} h={.12} c="#693d26"/><Cyl p={[0,.21,0]} r={.5} h={.05} c="#76a445"/><Box p={[0,.26,0]} s={[.77,.035,.77]} c="#f2c94c"/><Ball p={[0,.32,0]} s={[.49,.26,.49]} c="#ecab50"/>{Array.from({length:12},(_,i)=><Ball key={i} p={[Math.sin(i*2.4)*.3,.53-Math.abs(Math.sin(i))*.06,Math.cos(i*2.4)*.3]} s={[.025,.012,.012]} />)}</>:kind==='drinks'?<>{['#b77c43','#e597ad','#9cb65b'].map((c,i)=><group key={c} position={[(i-1)*.48,0,0]}><Cyl p={[0,.25,0]} r={.2} h={.52} c={c}/><Cyl p={[0,.52,0]} r={.21} h={.035}/><Cyl p={[.07,.68,0]} r={.018} h={.4} c="#6d4f38"/></group>)}</>:<><Cyl r={.61} h={.06} c={kind==='nasi'?'#527d34':'#fff4dd'}/><Ball p={[0,.12,0]} s={[.42,.19,.4]} c={kind==='nasi'?'#fff3cf':kind==='roti'?'#e6b868':kind==='rice'?'#cda14d':'#98613a'}/>{kind==='roti'?<><Cyl p={[.38,.13,.25]} r={.19} h={.15} c="#b66c27"/><Cyl p={[.38,.22,.25]} r={.16} h={.01} c="#db9b3b"/></>:<><Ball p={[.18,.25,.14]} s={[.21,.045,.16]} c="#fff5d5"/><Ball p={[.18,.29,.14]} s={[.085,.04,.08]} c="#f1ae2b"/>{Array.from({length:10},(_,i)=><Ball key={i} p={[Math.sin(i*3)*.4,.16,Math.cos(i*3)*.4]} s={[.065,.04,.05]} c={i%2?'#6f923c':'#b34e2d'}/>)}</>}</>}</group>}
function Person({p=[0,0,0],color='#799255',hat=false,hijab=false,seated=false,walk=false,phase=0,role=hat?'cook':seated?'diner':'walker',seed=phase+1}:any){
const ref=useRef<T.Group>(null), arm=useRef<T.Group>(null), rightArm=useRef<T.Group>(null), leftLeg=useRef<T.Group>(null), rightLeg=useRef<T.Group>(null), body=useRef<T.Group>(null);
const utensil=useRef<T.Group>(null), tray=useRef<T.Group>(null), notebook=useRef<T.Group>(null);
const leftKnee=useRef<T.Group>(null),rightKnee=useRef<T.Group>(null);
const skin=characterSkin(seed);
const pace=.88+(Math.sin(seed*73.17)*.5+.5)*.24;
const reaction=useRef(0), velocity=useRef(0), gaitWeight=useRef(0);
const wait=useRef(0);
const elapsed=useRef(seed*2.73), distance=useRef(0), stop=useRef(phase>1?3:phase>0?5:0);
const route=useRef<ReturnType<typeof findPath>>([]);
useFrame((_,dt)=>{
  if(!ref.current)return;
  const state=useGame.getState(); if(state.paused)return;
  const delta=Math.min(dt,.05)*state.speed; elapsed.current+=delta;
  const activity=walk&&wait.current>0?'ordering':activityAt(role,elapsed.current*(.85+pace*.15));
  const pose=poseFor(activity,elapsed.current);
  if(utensil.current)utensil.current.visible=activity==='cooking'||activity==='eating';
  if(tray.current)tray.current.visible=activity==='carrying';
  if(notebook.current)notebook.current.visible=activity==='ordering';
  let moved=0;
  if(walk){
    const position=ref.current.position;
    if(!route.current.length){
      const next=(stop.current+1)%walkingStops.length;
      route.current=findPath(position,walkingStops[next]);
      if(route.current.length)stop.current=next;
    }
    wait.current=Math.max(0,wait.current-delta);
    const last=route.current[route.current.length-1];
    const toGoal=last?Math.hypot(last.x-position.x,last.z-position.z):0;
    const cruise=(role==='runner'?1.65:.85)*pace;
    const desired=wait.current>0||reaction.current>0?0:Math.min(cruise,Math.sqrt(2*1.8*toGoal));
    velocity.current=T.MathUtils.damp(velocity.current,desired,5,delta);
    let remaining=wait.current>0?0:delta*velocity.current;
    while(remaining>0 && route.current.length){
      const target=route.current[0], dx=target.x-position.x,dz=target.z-position.z;
      const length=Math.hypot(dx,dz);
      if(length<.001){route.current.shift();continue}
      const step=Math.min(remaining,length), next={x:position.x+dx/length*step,z:position.z+dz/length*step};
      if(!clearSegment(position,next)){route.current=[];break}
      position.x=next.x;position.z=next.z;moved+=step;remaining-=step;
      const angle=Math.atan2(dx,dz), difference=Math.atan2(Math.sin(angle-ref.current.rotation.y),Math.cos(angle-ref.current.rotation.y));
      ref.current.rotation.y+=difference*(1-Math.exp(-delta*5));
      if(step>=length-.0001){route.current.shift();if(!route.current.length){wait.current=(role==='server'?3:1)*pace;remaining=0}}
    }
    distance.current+=moved;
    gaitWeight.current=T.MathUtils.damp(gaitWeight.current,moved>0?Math.min(1,velocity.current/.6):0,8,delta);
    const weight=gaitWeight.current;
    const stride=distance.current*Math.PI*2/(role==='runner'?1:.72);
    const swing=Math.sin(stride)*(role==='runner'?.68:.44)*weight;
    const blend=1-Math.exp(-delta*12);
    if(leftLeg.current)leftLeg.current.rotation.x=T.MathUtils.lerp(leftLeg.current.rotation.x,swing,blend);
    if(rightLeg.current)rightLeg.current.rotation.x=T.MathUtils.lerp(rightLeg.current.rotation.x,-swing,blend);
    if(leftKnee.current)leftKnee.current.rotation.x=-Math.max(0,-Math.sin(stride))*.55*weight;
    if(rightKnee.current)rightKnee.current.rotation.x=-Math.max(0,Math.sin(stride))*.55*weight;
    if(arm.current)arm.current.rotation.x=T.MathUtils.lerp(arm.current.rotation.x,activity==='carrying'?-1.4:activity==='ordering'?pose.left:-swing*.65,blend);
    if(rightArm.current)rightArm.current.rotation.x=T.MathUtils.lerp(rightArm.current.rotation.x,activity==='carrying'?-1.4:activity==='ordering'?pose.right:swing*.65,blend);
    if(body.current){
      body.current.position.y=T.MathUtils.damp(body.current.position.y,(1-Math.cos(stride*2))*(role==='runner'?.025:.012)*weight,12,delta);
      body.current.rotation.z=Math.sin(stride)*.025*weight;
      body.current.rotation.y=Math.sin(stride)*.035*weight;
      body.current.rotation.x=T.MathUtils.damp(body.current.rotation.x,role==='runner'?-.1*weight:0,8,delta);
    }
  }else{
    const blend=1-Math.exp(-delta*9);
    if(arm.current)arm.current.rotation.x=T.MathUtils.lerp(arm.current.rotation.x,pose.left,blend);
    if(rightArm.current)rightArm.current.rotation.x=T.MathUtils.lerp(rightArm.current.rotation.x,pose.right,blend);
    if(body.current){body.current.position.y=(seated?-.32:0)+pose.bob;body.current.rotation.y=T.MathUtils.lerp(body.current.rotation.y,pose.twist,blend);body.current.rotation.x=pose.lean;body.current.rotation.z=activity==='dancing'?Math.sin(elapsed.current*3)*.12:0;}
    if(activity==='dancing'){
      ref.current.position.x=p[0]+Math.sin(elapsed.current*3)*.16;
      if(leftLeg.current)leftLeg.current.rotation.x=Math.sin(elapsed.current*3)*.25;
      if(rightLeg.current)rightLeg.current.rotation.x=-Math.sin(elapsed.current*3)*.25;
    }
  }
  if(reaction.current>0){
    reaction.current=Math.max(0,reaction.current-delta);
    if(rightArm.current){rightArm.current.rotation.x=T.MathUtils.damp(rightArm.current.rotation.x,-2.5,10,delta);rightArm.current.rotation.z=Math.sin(elapsed.current*10)*.23;}
    if(body.current)body.current.rotation.y=T.MathUtils.damp(body.current.rotation.y,.3*Math.sin(seed),6,delta);
  }else if(rightArm.current)rightArm.current.rotation.z=T.MathUtils.damp(rightArm.current.rotation.z,-.15,8,delta);
});
return <group onClick={e=>{e.stopPropagation();reaction.current=2+pace*.3}} ref={ref} position={walk?[walkingStops[phase>1?3:phase>0?5:0].x,0,walkingStops[phase>1?3:phase>0?5:0].z]:p} rotation={[0,phase,0]}><group ref={body} position={[0,seated?-.32:0,0]}>{[-1,1].map((side,i)=><group key={side} ref={i===0?leftLeg:rightLeg} position={[side*.12,.48,0]}><Box p={[0,-.105,0]} s={[.18,.23,.23]} c="#514b41"/><group ref={i===0?leftKnee:rightKnee} position={[0,-.22,0]}><Box p={[0,-.105,0]} s={[.17,.23,.22]} c="#514b41"/><Box p={[0,-.2,.05]} s={[.2,.13,.32]} c="#44392f"/></group></group>)}<CharacterClothes hat={hat} color={color} seed={seed}/><CharacterHead seed={seed} hat={hat} hijab={hijab} color={color}/><group position={[-.29,.86,0]} ref={arm}><Ball p={[0,-.15,.04]} s={[.105,.23,.11]} c={hat?'#fff0da':color}/><Ball p={[0,-.33,.08]} s={[.09,.105,.09]} c={skin}/><group ref={utensil} visible={false} position={[0,-.35,.08]}><Cyl p={[0,-.08,0]} r={.012} h={.22} c="#b8b7a4"/><Ball p={[0,-.22,0]} s={[.045,.065,.018]} c="#a6aaa2"/></group></group><group ref={rightArm} position={[.29,.85,0]} rotation={[-.6,0,-.15]}><Ball p={[0,-.15,0]} s={[.105,.23,.11]} c={hat?'#fff0da':color}/><Ball p={[0,-.33,0]} s={[.09,.105,.09]} c={skin}/></group><group ref={tray} visible={false} position={[0,.78,.49]}><Box s={[.78,.045,.44]} c="#7b5b3f"/><group position={[-.12,.04,0]}><Food kind="rice" scale={.34}/></group><Cyl p={[.25,.16,0]} r={.065} h={.26} c="#b98350"/></group><group ref={notebook} visible={false} position={[-.15,.89,.4]} rotation={[-.35,0,0]}><Box s={[.23,.3,.035]} c="#5e7959"/><Box p={[0,0,.022]} s={[.19,.25,.008]} c="#fff0cb"/></group></group></group>}
function Stall({i}: {i:number}){const data=stalls[i];const x=(i-2.5)*3;return <group position={[x,0,-3.9]} onClick={e=>{e.stopPropagation();useGame.getState().set({selected:i})}}><Box p={[0,.55,0]} s={[2.82,1.1,1.35]} c={data.color}/>{Array.from({length:8},(_,n)=><Box key={n} p={[(n-3.5)*.34,.55,.69]} s={[.012,.91,.012]} c="#ffffff"/>)}<Box p={[0,1.13,.03]} s={[2.95,.13,1.6]} c={metal}/>{[-1.32,1.32].map(x=><group key={x}><Cyl p={[x,1.8,.55]} r={.035} h={2.5} c={metal}/><Cyl p={[x,1.8,-.58]} r={.035} h={2.5} c={metal}/></group>)}<Box p={[0,2.63,0]} s={[2.97,.29,1.9]} c={data.color}/>{Array.from({length:8},(_,j)=><Box key={j} p={[(j-3.5)*.37,2.47,.95]} s={[.365,.17,.2]} c={j%2?cream:data.color}/>)}<Box p={[0,2.67,1.01]} s={[2.83,.44,.075]} c={data.color}/><Sign text={data.name} p={[0,2.67,1.052]} w={2.7} h={.35} bg={data.color}/><group position={[0,2.89,0]}><Food kind={data.food} scale={1.1}/></group><Box p={[0,2.35,.15]} s={[2.2,.045,.1]} c="#ffe4a4"/><Person p={[.15,.18,-.35]} hat color={data.color} phase={i*.6} seed={i+20} role="cook"/><Box p={[-.78,1.45,.05]} s={[.72,.58,.6]} c="#c9c4aa"/><Box p={[-.78,1.47,.37]} s={[.66,.43,.018]} c="#d4e2d5"/>{[0,1,2].map(n=><group key={n}><Food kind={data.food==='drinks'?'roti':data.food} scale={.22}/><Cyl p={[.45+n*.2,1.32,.58]} r={.065} h={.29} c={['#af4f35','#e6b33e','#e5d9b8'][n]}/></group>)}<Cyl p={[.15,1.24,.2]} r={.31} h={.08} c="#41443e"/><Cyl p={[.85,1.38,-.32]} r={.18} h={.43} c={metal}/><group position={[-.7,1.79,.05]}><Food kind={data.food} scale={.34}/></group><Steam x={.15}/></group>}
function Steam({x=0}:any){const ref=useRef<T.Group>(null);useFrame(({clock})=>{if(ref.current)ref.current.children.forEach((c,i)=>{c.position.y=1.4+(clock.elapsedTime*.3+i*.2)% .9;c.scale.setScalar(.05+c.position.y*.02)})});return <group ref={ref}>{[0,1,2].map(i=><mesh key={i} position={[x+i*.08,1.4,.2]}><sphereGeometry args={[1,8,8]}/><meshStandardMaterial color="#fff6dc" transparent opacity={.25}/></mesh>)}</group>}

function Table({x,z,i}:any){return <group position={[x,0,z]}><Cyl p={[0,.94,0]} r={.85} h={.11} c="#f3ead9"/><Cyl p={[0,.47,0]} r={.065} h={.9} c="#6c756b"/><Cyl p={[0,.07,0]} r={.4} h={.07} c="#6c756b"/><Cyl p={[0,1.09,0]} r={.085} h={.22} c="#b64635"/>{[0,1,2,3].map(n=><Cyl key={n} p={[(n-1.5)*.025,1.26,0]} r={.009} h={.25} c="#e1b071"/>)}{[0,1,2].map(n=>{const a=n*Math.PI*2/3+.4;return <group key={n} position={[Math.sin(a)*1.15,0,Math.cos(a)*1.15]} rotation={[0,a,0]}><Box p={[0,.48,0]} s={[.49,.12,.49]} c="#ba4c3b"/>{[-1,1].flatMap(l=>[-1,1].map(k=><Box key={`${l}${k}`} p={[l*.18,.23,k*.18]} s={[.075,.45,.075]} c="#b74938"/>))}{(i+n)%3!==0&&<><Person p={[0,.48,0]} seated phase={Math.PI} seed={i*3+n+40} color={['#879655','#d89b80','#688e9f','#bb7789'][(i+n)%4]} hijab={i===4&&n===1}/><group position={[0,1.02,-.63]} rotation={[0,Math.PI,0]}><Cyl r={.24} h={.035} c="#fff5df"/><group position={[0,.022,0]}><Food kind={['rice','nasi','roti','burger','noodles'][(i+n)%5]} scale={.35}/></group></group><group position={[.27,1.015,-.76]}><Cyl p={[0,.105,0]} r={.064} h={.2} c={(i+n)%2?'#bb8252':'#dc91a3'}/><Cyl p={[.015,.255,0]} r={.006} h={.13} c="#6c513d"/></group></>}</group>})}</group>}
function Plant({p,tree=false}:any){return <group position={p}>{!tree&&<Cyl r={.28} h={.42} p={[0,.21,0]} c="#b77e55"/>}<Cyl r={tree?.14:.04} h={tree?2.4:.8} p={[0,tree?1.2:.65,0]} c="#846d45"/>{[0,1,2,3,4].map(i=><Ball key={i} p={[Math.sin(i*2)* (tree?.55:.22),(tree?2.3:.9)+i*.12,Math.cos(i*2)*(tree?.45:.2)]} s={tree?[.85,.75,.8]:[.27,.35,.25]} c={['#82994e','#98aa5e','#637d43'][i%3]}/>)}</group>}
function Fan({x}:any){const ref=useRef<T.Group>(null);useFrame((_,dt)=>{if(ref.current&&!useGame.getState().paused)ref.current.rotation.z+=dt*5});return <group position={[x,2.55,-5]}><Cyl r={.35} h={.09} c="#676b5c" rt={[Math.PI/2,0,0]}/><group ref={ref} position={[0,0,.08]}>{[0,1,2].map(i=><group key={i} rotation={[0,0,i*2.094]}><Ball p={[0,.17,0]} s={[.09,.17,.035]} c="#929582"/></group>)}</group></group>}
function World(){const night=useGame(s=>s.night);return <><color attach="background" args={[night?'#303e49':'#e8e4d3']}/><fog attach="fog" args={[night?'#303e49':'#e8e4d3',30,65]}/><ambientLight intensity={night?.65:1.3}/><hemisphereLight args={['#fff2d5','#a5b095',1.6]}/><directionalLight position={[-8,14,8]} intensity={night?.35:2.5} color="#ffe3b1" castShadow shadow-mapSize={[2048,2048]} shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-normalBias={.04}/><Box p={[0,-.28,0]} s={[20,.5,14]} c="#b6a383" r={.15}/><Box p={[0,-.035,0]} s={[19.6,.12,13.6]} c="#d9c7af"/>{Array.from({length:21},(_,i)=><Box key={`x${i}`} p={[(i-10)*.94,.03,0]} s={[.012,.005,13.5]} c="#baa994"/>)}{Array.from({length:15},(_,i)=><Box key={`z${i}`} p={[0,.031,(i-7)*.94]} s={[19.5,.005,.012]} c="#baa994"/>)}<Box p={[0,1.5,-5.5]} s={[19.5,3,.17]} c="#e0cbb1"/><Box p={[0,3.06,-5.5]} s={[19.8,.18,.32]} c="#65665a"/>{[-7.5,-1.5,4.5].map(x=><Fan key={x} x={x}/>)}{stalls.map((_,i)=><Stall key={i} i={i}/>)}{tables.map(([x,z],i)=><Table key={i} x={x} z={z} i={i}/>)}{[-9.1,9.1].flatMap(x=>[-4,0,4].map(z=><Plant key={`${x}${z}`} p={[x,0,z]}/>))}{[-11,11].flatMap(x=>[-7,-2,5].map(z=><Plant key={`${x}${z}`} p={[x,-.5,z]} tree/>))}<Person walk phase={0} color="#849b57"/><Person walk phase={3.14} seed={4} color="#c59a6c" role="runner"/><Person walk phase={.5} seed={8} color="#688e9f" role="server"/><Person p={[6.7,0,4.4]} phase={.7} color="#bc788c" role="dancer"/><Box p={[-8.4,.45,4.7]} s={[.65,.9,.65]} c="#647e6a"/><Box p={[-8.4,.94,4.7]} s={[.72,.12,.72]} c="#485d4d"/><Sign text="SELAMAT DATANG" p={[0,.5,6.83]} w={3.5} h={.4}/><ContactShadows position={[0,.04,0]} opacity={.24} scale={25} blur={2.5} far={4} resolution={256}/></>}
function Controls(){const ref=useRef<any>(null);const keys=useRef(new Set<string>());const {camera}=useThree();const cinematic=useGame(s=>s.cinematic);useEffect(()=>{camera.zoom=cinematic?65:46;camera.updateProjectionMatrix()},[cinematic,camera]);useEffect(()=>{const down=(e:KeyboardEvent)=>keys.current.add(e.key.toLowerCase());const up=(e:KeyboardEvent)=>keys.current.delete(e.key.toLowerCase());window.addEventListener('keydown',down);window.addEventListener('keyup',up);return()=>{window.removeEventListener('keydown',down);window.removeEventListener('keyup',up)}},[]);useFrame((_,dt)=>{const c=ref.current;if(!c)return;const k=keys.current;const x=Number(k.has('d')||k.has('arrowright'))-Number(k.has('a')||k.has('arrowleft'));const z=Number(k.has('s')||k.has('arrowdown'))-Number(k.has('w')||k.has('arrowup'));if(x||z){const delta=new T.Vector3(x,0,z).multiplyScalar(dt*5);camera.position.add(delta);c.target.add(delta)}if(k.has('q')||k.has('e')){const offset=camera.position.clone().sub(c.target);offset.applyAxisAngle(new T.Vector3(0,1,0),dt*(k.has('q')?1:-1));camera.position.copy(c.target).add(offset)}useGame.getState().tick(dt)});return <OrbitControls ref={ref} makeDefault target={[0,.3,0]} enableDamping dampingFactor={.08} minZoom={25} maxZoom={110} minPolarAngle={.3} maxPolarAngle={1.35} mouseButtons={{LEFT:undefined as any,MIDDLE:T.MOUSE.PAN,RIGHT:T.MOUSE.ROTATE}}/>}
export default function Scene(){return <Canvas shadows orthographic camera={{position:[14,17,22],zoom:46,near:.1,far:100}} dpr={[1,1.75]} onPointerMissed={()=>useGame.getState().set({selected:null})}><World/><Controls/></Canvas>}


