import test from 'node:test';
import assert from 'node:assert/strict';
import {compileEffects,verifyIR,emitVhdl} from '../site/bridge/effects.mjs';
const comb='---bila:strict---\nhaml_sob tong(a: trit, b: trit): trit { trov_ved a + b; }';
const clock='---bila:strict---\n// @nhdl clocked reset=O\nhaml_sob dem(q: trit): trit { trov_ved inc(q); }';
test('CVNSS frontend -> typed graph -> RTL',()=>{const r=compileEffects(comb);assert.equal(r.ok,true);assert.deepEqual(verifyIR(r.ir),['port.read','port.write']);assert.match(r.vhdl,/y <= \(p0 \+ p1\)/);});
test('clocked effects explicitly permitted',()=>{assert.throws(()=>compileEffects(clock),/state effect forbidden/);const r=compileEffects(clock,{allowState:true});assert.equal(r.ok,true);assert.ok(r.ir.effects.includes('register.write'));assert.match(r.vhdl,/rising_edge/);});
test('tampered effects, types, nodes and clock rejected',()=>{const r=compileEffects(comb);for(const mutate of [i=>i.effects=[],i=>i.nodes[0].type='number',i=>i.nodes[0].args=[0],i=>i.clock={}]){const i=structuredClone(r.ir);mutate(i);assert.throws(()=>emitVhdl(i),/NHDL-EFFECT/);}});
test('unsupported host effect rejected',()=>{const r=compileEffects('---bila:strict---\nhaml_sob f(a: trit): trit { trov_ved fetch(a); }');assert.equal(r.ok,false);});
