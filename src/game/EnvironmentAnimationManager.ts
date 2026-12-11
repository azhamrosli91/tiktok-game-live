import {Container, Graphics, MeshPlane, Sprite, Texture} from 'pixi.js';
export type AnimationCategory='continuous'|'state'|'event'|'ambient';
export type EnvironmentObject={id:string;type:string;category:AnimationCategory;node:Container;speed:number;offset:number;windInfluence:number;lightingInfluence:number;state:string;update:(dt:number,time:number,wind:number)=>void};
export class EnvironmentAnimationManager {
 readonly objects=new Map<string,EnvironmentObject>();time=0;wind=0;fanSpeed=2.8;private heat=0;
 register(object:EnvironmentObject){if(this.objects.has(object.id))throw new Error('Duplicate environment object '+object.id);this.objects.set(object.id,object)}
 constructor(background:Texture,fan:Texture,backLayer:Container,frontLayer:Container){
  const plane=new MeshPlane({texture:background,verticesX:45,verticesY:27});plane.width=1600;plane.height=900;backLayer.addChild(plane);
  const buffer=plane.geometry.getAttribute('aPosition').buffer;const rest=new Float32Array(buffer.data as Float32Array);
  this.register({id:'foliage-and-blinds',type:'mesh',category:'continuous',node:plane,speed:1,offset:.4,windInfluence:1,lightingInfluence:1,state:'wind',update:(_dt,t,w)=>{const data=buffer.data as Float32Array;for(let i=0;i<data.length;i+=2){const x=rest[i]/background.width*1600,y=rest[i+1]/background.height*900;const leaves=x>340&&x<880&&y>230&&y<455;const blinds=x>370&&x<1400&&y>140&&y<235;const edge=leaves?Math.sin((y-230)/225*Math.PI):blinds?Math.sin((y-140)/95*Math.PI):0;data[i]=rest[i]+edge*w*Math.sin(t*1.2+x*.017)*2.6;data[i+1]=rest[i+1]+edge*Math.sin(t*.8+x*.02)*1.3;}buffer.update()}});
  const fanFrame=new Container();fanFrame.position.set(830,79);fanFrame.scale.y=.42;backLayer.addChild(fanFrame);
  const shadow=new Sprite(fan);shadow.anchor.set(.5,.59);shadow.width=340;shadow.height=340;shadow.tint=0x24180e;shadow.alpha=.15;shadow.position.set(8,16);fanFrame.addChild(shadow);
  const rotor=new Sprite(fan);rotor.anchor.set(.5,.59);rotor.width=330;rotor.height=330;fanFrame.addChild(rotor);
  this.register({id:'ceiling-fan',type:'rotor',category:'continuous',node:fanFrame,speed:1,offset:0,windInfluence:0,lightingInfluence:1,state:'running',update:(dt,t)=>{rotor.rotation+=dt*this.fanSpeed;shadow.rotation=rotor.rotation;fanFrame.x=830+Math.sin(t*13)*.35}});
  const light=new Graphics().ellipse(0,0,230,45).fill({color:0xffdb89,alpha:.055});light.position.set(700,535);frontLayer.addChild(light);
  this.register({id:'sun-dapple',type:'light',category:'continuous',node:light,speed:1,offset:2,windInfluence:.3,lightingInfluence:1,state:'sunny',update:(_dt,t,w)=>{light.x=690+Math.sin(t*.07)*80+w*5;light.alpha=.5+Math.sin(t*.13)*.2}});
  // Reuse bounded particles at physical equipment locations. No allocations in update.
  const sources=[{x:260,y:600,hot:true},{x:1040,y:560,hot:false},{x:1380,y:500,hot:true},{x:210,y:680,hot:true}];
  sources.forEach((source,index)=>{for(let n=0;n<5;n++){const particle=new Graphics().ellipse(0,0,8,12).fill({color:0xfff9e8,alpha:.25});frontLayer.addChild(particle);this.register({id:`steam-${index}-${n}`,type:'steam',category:'state',node:particle,speed:.23,offset:n/5+index*.17,windInfluence:1,lightingInfluence:0,state:'hot',update:(_dt,t,w)=>{const phase=(t*.23+n/5+index*.17)%1;particle.position.set(source.x+w*phase*22+Math.sin(t+n)*5,source.y-phase*95);particle.scale.set(.35+phase);particle.alpha=Math.sin(phase*Math.PI)*(source.hot?.28:this.heat*.5)}})}});
 }
 setCookingStation(station:string|undefined){this.heat=station==='wok'?1:0}
 update(dt:number){this.time+=dt;const gust=Math.pow(Math.max(0,Math.sin(this.time*.11)),5);this.wind=Math.sin(this.time*.24)*.35+gust*.8;for(const object of this.objects.values())object.update(dt,this.time+object.offset,this.wind*object.windInfluence)}
 destroy(){this.objects.clear()}
}
