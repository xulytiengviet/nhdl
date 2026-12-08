import test from 'node:test';
import assert from 'node:assert/strict';
import {compileHardware,example,exampleBila} from '../site/bridge/hardware07.mjs';
const kinds=['ram','rom','cdc','cdc_trit','stream','share','quantize'];
test('all six requested effects represented by executable RTL wrappers',()=>{
 const expected=['memory.read','memory.write','clock.cross','stream.read','resource.share','trit.quantize'];
 const all=new Set(kinds.flatMap(k=>{const r=compileHardware(example(k));assert.match(r.vhdl,/entity work\.nhdl_/);return r.effects}));
 for(const e of expected)assert.ok(all.has(e));
});
for(const k of kinds)test('fail closed '+k,()=>{
 const m=JSON.parse(example(k));m.allow=[];assert.throws(()=>compileHardware(JSON.stringify(m)),/policy/);
 m.allow=['network'];assert.throws(()=>compileHardware(JSON.stringify(m)),/policy/);
});
test('quantizer limits and injection rejection',()=>{
 const m=JSON.parse(example('quantize'));
 for(const threshold of [0,-1,32768,null,1.5,'1); end;'])assert.throws(()=>compileHardware(JSON.stringify({...m,threshold})));
 for(const threshold of [1,32767])assert.match(compileHardware(JSON.stringify({...m,threshold})).vhdl,new RegExp('threshold => '+threshold));
 assert.throws(()=>compileHardware(JSON.stringify({...m,extra:'x'})));
 assert.throws(()=>compileHardware('{"version":"nhdl-effects/0.2","kind":"__proto__","allow":[]}'));
});

test('strict CVNSS declaration produces same VHDL as JSON',()=>{
 for(const k of kinds)assert.deepEqual(compileHardware(exampleBila(k)),compileHardware(example(k)));
 assert.throws(()=>compileHardware(exampleBila('ram').replace('memory.write,','')),/policy/);
 assert.throws(()=>compileHardware(exampleBila('ram').replace('ram()','fetch()')),/subset/);
});
