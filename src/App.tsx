import { useEffect, useRef } from 'react';
import { Application, Assets, Container, Graphics, Rectangle, Sprite, Text, Texture } from 'pixi.js';
import './autonomous.css';
import {api} from './live';
import {EnvironmentAnimationManager} from './game/EnvironmentAnimationManager';
import type {Order as RemoteOrder, Snapshot} from './live';

type CustomerState = 'walking'|'queue'|'ordering'|'waiting'|'receiving'|'table'|'eating'|'leaving';
type Customer = { id:number; sprite:Container; leftLeg:Sprite; rightLeg:Sprite; body:Sprite; stride:number; bubble:Container; bubbleTimer:number; state:CustomerState; x:number; y:number; targetX:number; targetY:number; speed:number; timer:number; phase:number; seat:number; side:number; slot:number };
type Step = { station:'prep'|'griddle'|'wok'|'drink'|'serve'; duration:number; action:string };
type Recipe = { food:string; drink:string; steps:Step[] };
type Order = { id:number; customerId:number; recipe:Recipe; step:number; elapsed:number };
const recipes: Recipe[] = [
 {food:'roti canai',drink:'teh tarik',steps:[{station:'prep',duration:3,action:'dough'},{station:'griddle',duration:8,action:'cook'},{station:'griddle',duration:4,action:'flip'},{station:'drink',duration:7,action:'pour'},{station:'serve',duration:3,action:'serve'}]},
 {food:'nasi lemak',drink:'kopi',steps:[{station:'prep',duration:4,action:'leaf'},{station:'prep',duration:7,action:'rice'},{station:'prep',duration:5,action:'sambal'},{station:'drink',duration:6,action:'pour'},{station:'serve',duration:3,action:'serve'}]},
 {food:'mee goreng',drink:'sirap ais',steps:[{station:'wok',duration:4,action:'oil'},{station:'wok',duration:8,action:'noodles'},{station:'wok',duration:6,action:'toss'},{station:'drink',duration:6,action:'pour'},{station:'serve',duration:3,action:'serve'}]},
 {food:'char kuey teow',drink:'teh ais',steps:[{station:'wok',duration:4,action:'oil'},{station:'wok',duration:8,action:'noodles'},{station:'wok',duration:6,action:'toss'},{station:'drink',duration:6,action:'pour'},{station:'serve',duration:3,action:'serve'}]},
];
const W=1600,H=900, serviceSpots=[{x:480,y:710},{x:800,y:710},{x:1120,y:710}], queueSpots=[{x:1320,y:520},{x:1470,y:500}], seats=[{x:240,y:535},{x:1360,y:535}];
const random=(a:number,b:number)=>a+Math.random()*(b-a);
const approach=(v:number,t:number,amount:number)=>v<t?Math.min(t,v+amount):Math.max(t,v-amount);

export default function App(){
 const host=useRef<HTMLDivElement>(null);
 useEffect(()=>{let disposed=false; let app:Application|undefined; let resize:()=>void=()=>{}; let poll=0;
  async function start(){
   const renderer=new Application(); app=renderer; await renderer.init({resizeTo:window,background:'#795b3a',antialias:true,autoDensity:true,resolution:Math.min(devicePixelRatio,2)}); if(disposed){renderer.destroy(true);return} host.current?.appendChild(renderer.canvas);
   const [background,counter,woman,man,handTexture,rotiTexture,fanTexture]=await Promise.all(['/art/architecture-no-fan.png','/art/counter-redesign.png','/art/customer-woman-full.png','/art/customer-man.png','/art/hand-spatula.png','/art/roti.png','/art/fan-rotor.png'].map(p=>Assets.load<Texture>(p))); if(disposed)return;
   const scene=new Container();renderer.stage.addChild(scene);const sceneMask=new Graphics().rect(0,0,W,H).fill(0xffffff);scene.addChild(sceneMask);scene.mask=sceneMask;const environmentBack=new Container();scene.addChild(environmentBack);
   const diners=new Container();const people=new Container();scene.addChild(diners,people);
   const counterSprite=new Sprite(counter);counterSprite.width=W;counterSprite.height=500;counterSprite.y=400;scene.addChild(counterSprite);
   const effects=new Container();scene.addChild(effects);const environment=new EnvironmentAnimationManager(background,fanTexture,environmentBack,effects);const bubbles=new Container();scene.addChild(bubbles);
   const roti=new Sprite(rotiTexture);roti.anchor.set(.5);roti.x=260;roti.y=625;roti.width=105;roti.height=52;roti.visible=false;scene.addChild(roti);
   const hand=new Sprite(handTexture);hand.anchor.set(.5,1);hand.width=220;hand.height=340;hand.x=750;hand.y=1040;scene.addChild(hand);

   const customers:Customer[]=[];let nextId=1;let arrival=1;let order:Order|null=null;const pending:Order[]=[];let orderId=1;let clock=0;let idle=0;let remote:RemoteOrder|null=null;let networkBusy=false;
   function spawn(){
    // Each full-body illustration is split at the hips into individually hinged legs.
    const side=1;const texture=Math.random()<.5?woman:man;
    const frame=(x:number,y:number,w:number,h:number)=>new Texture({source:texture.source,frame:new Rectangle(x,y,w,h)});
    const sprite=new Container();const body=new Sprite(frame(0,0,1024,790));body.position.set(-512,-1536);
    const leftLeg=new Sprite(frame(0,790,512,746));leftLeg.pivot.set(400,0);leftLeg.position.set(-112,-746);
    const rightLeg=new Sprite(frame(512,790,512,746));rightLeg.pivot.set(112,0);rightLeg.position.set(112,-746);
    sprite.addChild(leftLeg,rightLeg,body);people.addChild(sprite);
    const bubble=new Container();const shape=new Graphics().roundRect(0,0,310,110,16).fill({color:0xfff8e9,alpha:.96}).stroke({color:0xcda982,width:2}).moveTo(130,110).lineTo(150,124).lineTo(166,110).fill({color:0xfff8e9,alpha:.96});
    const comment=remote?.comment||remote?.items.map(item=>`${item.name} ×${item.quantity}`).join(', ')||'';
    const username=remote?.username||'Guest';
    const name=new Text({text:username.length>28?username.slice(0,27)+'…':username,style:{fontFamily:'Arial, sans-serif',fontSize:17,fontWeight:'bold',fill:0x9a5c3c}});name.position.set(15,10);
    const text=new Text({text:comment.length>70?comment.slice(0,67)+'…':comment,style:{fontFamily:'Arial, sans-serif',fontSize:19,fill:0x513627,wordWrap:true,wordWrapWidth:280,breakWords:true}});text.position.set(15,35);bubble.addChild(shape,name,text);bubbles.addChild(bubble);
    customers.push({id:nextId++,sprite,leftLeg,rightLeg,body,bubble,bubbleTimer:4,stride:random(0,6),state:'walking',x:1800,y:550,targetX:0,targetY:0,speed:random(65,90),timer:0,phase:random(0,6),seat:-1,side,slot:-1});
   }
   function setState(c:Customer,state:CustomerState,time=0){c.state=state;c.timer=time}
   function update(dt:number){clock+=dt;arrival-=dt;environment.setCookingStation(order?.recipe.steps[order.step]?.station);environment.update(dt);
    // A slot remains reserved until its customer has received the matching order.
    const line=customers.filter(c=>['walking','queue'].includes(c.state));
    for(const c of [...customers]){const previousX=c.x, previousY=c.y;
     if((c.state==='walking'||c.state==='queue')&&c.slot<0){const free=serviceSpots.findIndex((_,i)=>!customers.some(other=>other!==c&&other.slot===i));if(free>=0)c.slot=free}
     if(c.state==='walking'||c.state==='queue'){
      const waiting=line.filter(other=>other.slot<0);const index=waiting.indexOf(c);
      const spot=c.slot>=0?serviceSpots[c.slot]:queueSpots[Math.max(0,Math.min(index,queueSpots.length-1))];
      c.targetX=spot.x;c.targetY=spot.y;c.x=approach(c.x,c.targetX,c.speed*dt);c.y=approach(c.y,c.targetY,c.speed*.35*dt);
      if(Math.abs(c.x-c.targetX)<1&&Math.abs(c.y-c.targetY)<1){if(c.slot>=0)setState(c,'ordering',random(2,4));else setState(c,'queue')}
     }
     if(c.state==='ordering'){c.timer-=dt;if(c.timer<=0){if(!remote){setState(c,'leaving');continue}const mapped=remote.items.flatMap(item=>Array.from({length:item.quantity},()=>{const station=item.recipeId.startsWith('roti')?'griddle':item.recipeId.startsWith('nasi_lemak')?'prep':['teh','kopi','sirap','milo','limau','air_'].some(x=>item.recipeId.startsWith(x))?'drink':'wok';const base=station==='griddle'?recipes[0]:station==='prep'?recipes[1]:station==='wok'?recipes[2]:null;return base?base.steps.filter(s=>s.station===station):[{station:'drink' as const,duration:6,action:'pour'}]})).flat();const recipe:Recipe={food:remote.items[0]?.name.toLowerCase()||'',drink:'',steps:[...mapped,{station:'serve',duration:3,action:'serve'}]};pending.push({id:orderId++,customerId:c.id,recipe,step:0,elapsed:0});setState(c,'waiting')}}
     if(c.state==='waiting')c.bubbleTimer-=dt;
     if(c.state==='receiving'){c.timer-=dt;if(c.timer<=0){c.slot=-1;const free=seats.findIndex((_,i)=>!customers.some(o=>o!==c&&o.seat===i&&['table','eating'].includes(o.state)));if(free>=0&&Math.random()>.2){c.seat=free;setState(c,'table')}else setState(c,'leaving')}}
     if(c.state==='table'){const target=seats[c.seat];c.x=approach(c.x,target.x,c.speed*dt);c.y=approach(c.y,target.y,c.speed*.35*dt);if(Math.abs(c.x-target.x)<1&&Math.abs(c.y-target.y)<1){setState(c,'eating',random(30,60));diners.addChild(c.sprite)}}
     if(c.state==='eating'){c.timer-=dt;if(c.timer<=0){people.addChild(c.sprite);setState(c,'leaving')}}
     if(c.state==='leaving'){c.x=approach(c.x,c.side<0?-200:1800,c.speed*dt);if(c.x<=-190||c.x>=1790){c.sprite.destroy({children:true});c.bubble.destroy({children:true});customers.splice(customers.indexOf(c),1);continue}}
     // Drive the stride by actual distance travelled, so it stops when the person stops.
     const distance=Math.hypot(c.x-previousX,c.y-previousY);const moving=distance>.01;
     c.stride+=distance*.07;const swing=moving?Math.sin(c.stride)*.18:0;
     c.leftLeg.rotation+=(swing-c.leftLeg.rotation)*Math.min(1,dt*12);
     c.rightLeg.rotation+=(-swing-c.rightLeg.rotation)*Math.min(1,dt*12);
     const scale=c.state==='eating'?.13:Math.max(.15,Math.min(.32,.15+(c.y-550)*.00081));
     c.sprite.scale.set(scale);c.sprite.x=c.x;c.sprite.y=c.y;
     c.bubble.visible=false&&c.x>=0&&c.x<=W&&(c.state==='walking'||c.state==='queue'||c.state==='ordering'||(c.state==='waiting'&&c.bubbleTimer>0));c.bubble.x=Math.max(5,Math.min(W-315,c.x-155));c.bubble.y=Math.max(4,c.y-1536*scale-132);
     c.body.y=-1536+(moving?Math.abs(Math.sin(c.stride))*8:Math.sin(clock*1.4+c.phase)*2);
     c.body.rotation=moving?Math.sin(c.stride)*.008:Math.sin(clock+c.phase)*.003;
    }
    idle+=dt;if(!order&&pending.length)order=pending.shift()!;let target=790;let targetY=1160;let handAngle=0;roti.visible=false;
    if(order){const step=order.recipe.steps[order.step];order.elapsed+=dt*2.5;const progress=Math.min(1,order.elapsed/step.duration);target=step.station==='prep'?650:step.station==='griddle'?260:step.station==='wok'?1040:step.station==='drink'?1430:(customers.find(c=>c.id===order?.customerId)?.x??800);targetY=step.station==='serve'?820:940;handAngle=Math.sin(clock*2.4)*.12;roti.visible=order.recipe.food==='roti canai'&&(step.station==='griddle'||step.station==='serve');if(roti.visible){roti.x=step.station==='serve'?(customers.find(c=>c.id===order?.customerId)?.x??800):260;roti.tint=progress<.4?0xffe1a6:0xffffff;roti.height=step.action==='flip'?Math.max(8,Math.abs(Math.cos(progress*Math.PI))*52):52;roti.y=625-(step.action==='flip'?Math.sin(progress*Math.PI)*35:0)}if(order.elapsed>=step.duration){order.step++;order.elapsed=0;if(order.step>=order.recipe.steps.length){const c=customers.find(c=>c.id===order?.customerId);if(c)setState(c,'receiving',2);const finished=remote;remote=null;networkBusy=true;if(finished)void api('/api/simulation/complete/'+encodeURIComponent(finished.orderId),{}).catch(console.error).finally(()=>{networkBusy=false});else networkBusy=false;order=null}}}else{target=600;targetY=1200;handAngle=0}
    hand.visible=Boolean(order);hand.x+=(target-hand.x)*Math.min(1,dt*1.3);hand.y+=(targetY-hand.y)*Math.min(1,dt*1.4);hand.rotation+=(handAngle-hand.rotation)*Math.min(1,dt*2);

   }
   // A renderer claims work only while it is connected and idle. The server keeps
   // accepted orders across browser refreshes; a recovered active order restarts visually.
   async function syncOrders(){if(disposed||networkBusy)return;networkBusy=true;try{const state=await api<Snapshot>('/api/simulation/state');if(remote){if(!state.orders.some(o=>o.orderId===remote?.orderId&&o.status==='PREPARING')){for(const c of customers){c.sprite.destroy({children:true});c.bubble.destroy({children:true})}customers.length=0;pending.length=0;order=null;remote=null}return}let next=state.orders.find(o=>o.status==='PREPARING')||null;if(!next)next=await api<RemoteOrder|null>('/api/simulation/claim',{});if(next&&!disposed){remote=next;spawn()}}catch{/* Backend may be temporarily offline; retry on the next poll. */}finally{networkBusy=false}}
   poll=window.setInterval(()=>void syncOrders(),2000);void syncOrders();
   resize=()=>{const s=Math.min(window.innerWidth/W,window.innerHeight/H);scene.scale.set(s);scene.x=(window.innerWidth-W*s)/2;scene.y=(window.innerHeight-H*s)/2};window.addEventListener('resize',resize);resize();
   let accumulated=0;renderer.ticker.add(t=>{accumulated+=Math.min(.1,t.deltaMS/1000);while(accumulated>=1/30){update(1/30);accumulated-=1/30}});
  }
  void start().catch(console.error);return()=>{disposed=true;clearInterval(poll);window.removeEventListener('resize',resize);if(app?.renderer)app.destroy(true,{children:true})};
 },[]);
 return <div ref={host} className="simulation" aria-label="An autonomous Malaysian kopitiam scene"/>;
}
