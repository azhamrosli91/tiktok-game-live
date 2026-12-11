import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import ts from 'typescript';
const source=readFileSync(new URL('../src/game/navigation/walking.ts',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {tables,walkingStops,findPath,isWalkable,clearSegment}=await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
for(const [x,z] of tables){
  assert.equal(isWalkable({x,z}),false,'table must block walking');
  for(let n=0;n<3;n++){
    const a=n*Math.PI*2/3+.4;
    assert.equal(isWalkable({x:x+Math.sin(a)*1.15,z:z+Math.cos(a)*1.15}),false,'stool must block walking');
  }
}
assert.equal(isWalkable({x:0,z:-4}),false,'stall row must block walking');
assert.equal(isWalkable({x:10,z:0}),false,'restaurant boundary must block walking');
assert.deepEqual(findPath({x:0,z:-2.5},{x:tables[0][0],z:tables[0][1]}),[],'blocked destination must be rejected');
let checked=0;
for(const start of walkingStops)for(const end of walkingStops){
  if(start===end)continue;
  const route=findPath(start,end);assert.ok(route.length,'destinations must be reachable');
  let current={...start};
  for(const target of route){
    assert.ok(clearSegment(current,target),'entire path edge must clear furniture');
    // Sample frame movement at normal and triple speed, including capped long frames.
    for(const speed of [1,3,3*1.65/.85]){
      let sample={...current};
      while(Math.hypot(target.x-sample.x,target.z-sample.z)>.00001){
        const dx=target.x-sample.x,dz=target.z-sample.z,length=Math.hypot(dx,dz);
        const step=Math.min(.05*speed*.85,length);
        sample={x:sample.x+dx/length*step,z:sample.z+dz/length*step};
        assert.ok(isWalkable(sample),'walking body must remain outside furniture');checked++;
      }
    }
    current=target;
  }
}
console.log(`Passed: tables, 21 stools, boundaries, blocked goals, all 30 route pairs and ${checked} movement samples.`);

const activitySource=readFileSync(new URL('../src/game/activities.ts',import.meta.url),'utf8');
const activityJS=ts.transpileModule(activitySource,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {activityAt,poseFor}=await import(`data:text/javascript;base64,${Buffer.from(activityJS).toString('base64')}`);
assert.equal(activityAt('cook',0),'cooking');
assert.equal(activityAt('cook',14),'ordering');
assert.equal(activityAt('diner',0),'eating');
assert.equal(activityAt('diner',10),'chatting');
assert.equal(activityAt('runner',0),'running');
assert.equal(activityAt('server',0),'carrying');
assert.equal(activityAt('dancer',0),'dancing');
for(const activity of ['cooking','eating','chatting','ordering','dancing']){
  assert.notDeepEqual(poseFor(activity,0),poseFor(activity,.6),`${activity} must animate`);
  for(let t=0;t<40;t+=.1)assert.ok(Object.values(poseFor(activity,t)).every(Number.isFinite));
}
assert.ok(isWalkable({x:6.7-.16,z:4.4})&&isWalkable({x:6.7+.16,z:4.4}),'dancing steps clear furniture');
console.log('Passed: activity transitions, animated poses, dancing clearance and running at triple speed.');
