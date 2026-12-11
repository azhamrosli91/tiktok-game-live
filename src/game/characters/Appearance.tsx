import { useMemo } from 'react';
import * as T from 'three';
import { RoundedBox } from '@react-three/drei';
const hairColors=['#38271f','#503029','#241f20','#6c4933','#aca39a'];
const skinColors=['#ffc490','#edac76','#d89460','#b77750','#f1bb91'];
export function characterSkin(seed:number){return skinColors[Math.abs(Math.floor(seed))%skinColors.length]}
function Ellipsoid({p,s,c}:any){return <mesh position={p} scale={s} castShadow><sphereGeometry args={[1,20,16]}/><meshStandardMaterial color={c} roughness={.92}/></mesh>}
function Rounded({p,s,c,r=.065}:any){return <RoundedBox position={p} args={s} radius={r} smoothness={3} castShadow><meshStandardMaterial color={c} roughness={.9}/></RoundedBox>}
function Curve({points,color,radius=.012}:any){const geometry=useMemo(()=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p:number[])=>new T.Vector3(...p as [number,number,number]))),16,radius,6,false),[points,radius]);return <mesh geometry={geometry}><meshStandardMaterial color={color} roughness={.9}/></mesh>}
// Facial details follow the curved head surface rather than a flat front plane.
function faceZ(x:number,y:number){return .025+.285*Math.sqrt(Math.max(.05,1-(x/.335)**2-((y-1.215)/.315)**2))}
function Glasses(){return <group>{[-1,1].map(side=><mesh key={side} position={[side*.12,1.25,faceZ(side*.12,1.25)+.024]} rotation={[0,side*.2,0]}><torusGeometry args={[.083,.011,8,28]}/><meshStandardMaterial color="#45352c" roughness={.8}/></mesh>)}<Curve points={[[-.04,1.25,.326],[0,1.265,.334],[.04,1.25,.326]]} color="#45352c" radius={.01}/></group>}
export function CharacterHead({seed,hat,hijab,color}:any){
const i=Math.abs(Math.floor(seed)),skin=characterSkin(seed),elder=i%7===0&&!hat,hair=elder?'#b3aaa1':hairColors[i%4];
return <group>
{/* Continuous oval head: no box geometry or flat facial insert. */}
{hijab&&<><Ellipsoid p={[0,1.25,-.075]} s={[.37,.39,.29]} c={color}/><Ellipsoid p={[0,.96,-.09]} s={[.34,.23,.26]} c={color}/></>}
<Ellipsoid p={[0,1.215,.025]} s={[.335,.315,.285]} c={skin}/>
{!hijab&&[-1,1].map(side=><Ellipsoid key={side} p={[side*.327,1.19,.015]} s={[.067,.083,.06]} c={skin}/>)}
<Ellipsoid p={[0,1.19,.312]} s={[.031,.037,.03]} c={skin}/>
{[-1,1].map(side=><group key={side}>
<Ellipsoid p={[side*.114,1.25,faceZ(side*.114,1.25)+.006]} s={[.024,.037,.016]} c="#2d211d"/>
<Ellipsoid p={[side*.108,1.263,faceZ(side*.114,1.25)+.02]} s={[.007,.009,.004]} c="#fff5e6"/>
<Ellipsoid p={[side*.187,1.15,faceZ(side*.187,1.15)+.003]} s={[.044,.02,.008]} c="#e7a087"/>
<Curve points={[[side*.078,1.332,faceZ(side*.078,1.332)+.005],[side*.114,1.345,faceZ(side*.114,1.345)+.006],[side*.151,1.334,faceZ(side*.151,1.334)+.005]]} color={hair} radius={.009}/>
</group>)}
<Curve points={[[-.057,1.133,faceZ(-.057,1.133)+.006],[-.025,1.112,faceZ(-.025,1.112)+.006],[.025,1.112,faceZ(.025,1.112)+.006],[.057,1.133,faceZ(.057,1.133)+.006]]} color="#984b36" radius={.009}/>
{hijab?<>
{[-1,1].map(side=><Ellipsoid key={side} p={[side*.302,1.24,-.01]} s={[.062,.265,.21]} c={color}/>)}
<Ellipsoid p={[0,1.505,-.005]} s={[.29,.1,.23]} c={color}/>
<Curve points={[[.27,1.43,.08],[.34,1.2,.09],[.25,.99,.12],[.07,.88,.14]]} color="#f6d5bb" radius={.009}/>
</>:<>
{/* A curved hair cap and swept fringe follow the skull. */}
<mesh position={[0,1.315,-.035]} scale={[.344,.245,.292]} castShadow><sphereGeometry args={[1,28,20,0,Math.PI*2,0,Math.PI*.56]}/><meshStandardMaterial color={hair} roughness={.94}/></mesh>
{[0,1,2].map(n=><group key={n} position={[(n-1)*.133,1.447-n*.027,.17]} rotation={[0,0,-.45]}><Ellipsoid p={[0,0,0]} s={[.12,.075,.095]} c={hair}/></group>)}
{[-1,1].map(side=><Ellipsoid key={side} p={[side*.29,1.32,-.025]} s={[.048,.105,.16]} c={hair}/>)}
{i%3===1&&!hat&&<Ellipsoid p={[0,1.15,-.185]} s={[.325,.28,.14]} c={hair}/>}
</>}
{i%4===0&&<Glasses/>}
{elder&&!hijab&&<><Ellipsoid p={[0,1.114,faceZ(0,1.114)+.008]} s={[.072,.025,.018]} c="#e5ded2"/><Ellipsoid p={[0,1.045,.23]} s={[.085,.065,.04]} c="#e5ded2"/></>}
{hat&&<><mesh position={[0,1.52,-.015]} castShadow><cylinderGeometry args={[.285,.305,.15,32]}/><meshStandardMaterial color="#fff4e9" roughness={.95}/></mesh><Ellipsoid p={[0,1.6,-.015]} s={[.287,.065,.255]} c="#fff9f0"/></>}
{!hat&&!hijab&&i%5===2&&<mesh position={[0,1.575,-.025]} castShadow><cylinderGeometry args={[.25,.27,.24,32]}/><meshStandardMaterial color="#302b29" roughness={.95}/></mesh>}
{!hat&&!hijab&&i%5===3&&<group position={[.27,1.42,.16]}>{[0,1,2,3,4].map(n=><Ellipsoid key={n} p={[Math.cos(n*1.257)*.046,Math.sin(n*1.257)*.046,0]} s={[.035,.035,.016]} c="#ee9099"/>)}<Ellipsoid p={[0,0,.02]} s={[.021,.021,.017]} c="#f4bf4e"/></group>}
</group>}
export function CharacterClothes({hat,color,seed}:any){const apron=hat?'#ad574e':color;return <group><Rounded p={[0,.73,0]} s={[.5,.49,.37]} r={.1} c={hat?'#fff0da':color}/><Ellipsoid p={[0,.53,0]} s={[.25,.13,.19]} c={hat?'#fff0da':color}/>{hat?<><Rounded p={[0,.68,.2]} s={[.38,.46,.04]} c={apron}/>{[-1,1].map(side=><Rounded key={side} p={[side*.145,.89,.175]} s={[.055,.27,.035]} c={apron}/>)}<Rounded p={[0,.65,.231]} s={[.19,.13,.025]} c="#98483f"/><Rounded p={[0,.57,.23]} s={[.4,.05,.025]} c="#874639"/><Ellipsoid p={[.08,.57,.26]} s={[.07,.035,.018]} c="#874639"/></>:<>{[0,1,2].map(n=><Ellipsoid key={n} p={[0,.87-n*.12,.197]} s={[.012,.012,.009]} c="#fff1d6"/>)}{Math.floor(seed)%3===0&&<><Rounded p={[-.2,.77,.16]} s={[.045,.42,.045]} c="#775548"/><Rounded p={[.2,.77,.16]} s={[.045,.42,.045]} c="#775548"/></>}</>}</group>}
