export type Point = { x: number; z: number };
export const tables = [[-5,0],[-1.8,-.2],[1.6,-.2],[5,0],[-4,3.2],[-.4,3.1],[3.5,3.2]];
const bodyRadius = .36;
// Include the tabletop, each stool's full diagonal, and room for the walker's body.
const obstacles = tables.flatMap(([x,z]) => [
  {x,z,r:.85},
  ...[0,1,2].map(n => { const a=n*Math.PI*2/3+.4; return {x:x+Math.sin(a)*1.15,z:z+Math.cos(a)*1.15,r:.37}; }),
]);
obstacles.push({x:-8.4,z:4.7,r:.51});
for (const x of [-9.1,9.1]) for (const z of [-4,0,4]) obstacles.push({x,z,r:.45});
export function isWalkable(p: Point) {
  return p.x >= -8.6 && p.x <= 8.6 && p.z >= -2.65 && p.z <= 6 &&
    obstacles.every(o => Math.hypot(p.x-o.x,p.z-o.z) > o.r+bodyRadius);
}
export function clearSegment(a: Point,b: Point) {
  const steps=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.06));
  for(let i=0;i<=steps;i++) if(!isWalkable({x:a.x+(b.x-a.x)*i/steps,z:a.z+(b.z-a.z)*i/steps})) return false;
  return true;
}
const step=.25;
const key=(p:Point)=>`${Math.round(p.x/step)},${Math.round(p.z/step)}`;
export function findPath(start:Point,goal:Point):Point[] {
  if(!isWalkable(start)||!isWalkable(goal)) return [];
  if(clearSegment(start,goal)) return [goal];
  const snapped={x:Math.round(start.x/step)*step,z:Math.round(start.z/step)*step};
  if(!clearSegment(start,snapped)) return [];
  const open=[snapped], costs=new Map([[key(snapped),0]]), previous=new Map<string,Point>();
  const closed=new Set<string>();
  while(open.length){
    open.sort((a,b)=>(costs.get(key(a))!+Math.hypot(a.x-goal.x,a.z-goal.z))-(costs.get(key(b))!+Math.hypot(b.x-goal.x,b.z-goal.z)));
    const current=open.shift()!, id=key(current);
    if(closed.has(id)) continue;
    if(Math.hypot(current.x-goal.x,current.z-goal.z)<.4 && clearSegment(current,goal)){
      const path=[goal,current]; let cursor=current;
      while(previous.has(key(cursor))){cursor=previous.get(key(cursor))!;path.unshift(cursor)}
      // Remove grid zigzags only when the entire shortcut clears the body radius.
      const smooth:Point[]=[]; let anchor=start, index=0;
      while(index<path.length){
        let farthest=index;
        for(let i=index;i<path.length;i++)if(clearSegment(anchor,path[i]))farthest=i;
        smooth.push(path[farthest]);anchor=path[farthest];index=farthest+1;
      }
      return smooth;
    }
    closed.add(id);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const next={x:current.x+dx*step,z:current.z+dz*step}, nextId=key(next);
      if(closed.has(nextId)||!clearSegment(current,next)) continue;
      const cost=costs.get(id)!+Math.hypot(dx,dz)*step;
      if(cost<(costs.get(nextId)??Infinity)){costs.set(nextId,cost);previous.set(nextId,current);open.push(next)}
    }
  }
  return [];
}
export const walkingStops:Point[]=[{x:-7.5,z:5.5},{x:-7.5,z:-2.5},{x:0,z:-2.5},{x:7.5,z:-2.5},{x:7.5,z:5.5},{x:0,z:5.5}];
