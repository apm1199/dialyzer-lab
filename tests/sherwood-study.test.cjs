const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('../docs/design.js');

test('the Sherwood study uses the published equivalent-fibre baseline and recovers its resistance',()=>{
 for(const fluid of ['water','blood'])for(const qd of [42,133.33,500]){
  const p={...D.designDefaults,feedFlow_mLmin:200};
  const reference=D.predict(p,fluid,qd);
  const study=D.compareSherwood(p,fluid,qd,{feed:4.36,dialysate:3.66});
  assert.equal(study.baseline.clearance,reference.kWater);
  assert.ok(Math.abs(study.fit.clearance/reference.kWater-1)<1e-8);
  assert.ok(Math.abs(study.fit.resistance/study.baseline.resistance-1)<1e-4);
 }
});

test('constant profiles equal fixed Sherwood and an axial gradient changes the calculated clearance',()=>{
 const run=(feed,dialysate)=>D.compareSherwood(D.defaults,'water',66.67,{feed,dialysate});
 const fixed=run(4.36,9.85);
 assert.ok(fixed.fit.resistance>fixed.baseline.resistance);
 assert.deepEqual(run([[0,4.36],[1,4.36]],[[0,9.85],[1,9.85]]),fixed);
 const downwind=run(4.36,[[0,9],[1,1]]);
 const upwind=run(4.36,[[0,1],[1,9]]);
 assert.notEqual(downwind.zero.clearance,upwind.zero.clearance);
});

test('the study does not invent a negative fit or extrapolate incomplete profiles',()=>{
 const result=D.compareSherwood(D.defaults,'water',66.67,{feed:.01,dialysate:.01});
 assert.ok(result.deviationPct<0);
 assert.equal(result.fit,null);
 assert.match(result.reason,/nonnegative/);
 assert.throws(()=>D.compareSherwood(D.defaults,'water',66.67,{feed:4.36,dialysate:[[.1,9],[1,5]]}),/from 0 to 1/);
 assert.throws(()=>D.compareSherwood(D.defaults,'water',0,{feed:4.36,dialysate:9.85}),/positive dialysate flow/);
});
