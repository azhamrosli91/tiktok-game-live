export type Activity = 'walking'|'running'|'carrying'|'cooking'|'eating'|'chatting'|'ordering'|'dancing';
export function activityAt(role: 'cook'|'diner'|'walker'|'runner'|'server'|'dancer',time:number):Activity {
  if(role==='cook')return time%18<13?'cooking':'ordering';
  if(role==='diner')return time%16<9?'eating':'chatting';
  if(role==='runner')return 'running';
  if(role==='server')return 'carrying';
  if(role==='dancer')return 'dancing';
  return 'walking';
}
export function poseFor(activity:Activity,t:number){
  const wave=Math.sin(t*3);
  switch(activity){
    case 'cooking':return {left:-1.25+Math.sin(t*5)*.3,right:-1.1+Math.cos(t*5)*.25,twist:Math.sin(t*2)*.07,lean:-.09,bob:0};
    case 'eating':return {left:-1.65+Math.sin(t*2)*.65,right:-.65,twist:0,lean:.05+Math.sin(t*2)*.03,bob:0};
    case 'chatting':return {left:-.7+wave*.4,right:-.9-wave*.3,twist:Math.sin(t*1.4)*.12,lean:0,bob:0};
    case 'ordering':return {left:-1.15,right:-1.4+Math.sin(t*6)*.16,twist:Math.sin(t)*.04,lean:-.03,bob:0};
    case 'dancing':return {left:-1.6+wave*.9,right:-1.6-wave*.9,twist:Math.sin(t*3)*.22,lean:Math.cos(t*3)*.08,bob:Math.abs(Math.sin(t*3))*.08};
    default:return {left:0,right:0,twist:0,lean:0,bob:0};
  }
}
