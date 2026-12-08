// NHDL research extension; GPL-3.0-or-later. Inspired by Koka, no Koka code copied.
import {compile} from './frontend.mjs';
import {parse} from '../vendor/bilascript/parser.js';
export const VERSION='nhdl-hardware-ir/0.1';
const OPS=Object.freeze({add:2,sub:2,mul:2,sti:1,buf:1,inc:1,dec:1,tmin:2,tmax:2,tcmp:2,mux:4});
const LITS=['N','O','P','X'];
const check=(ok,msg)=>{if(!ok)throw Error('NHDL-EFFECT: '+msg)};
const exact=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function verifyIR(ir){
 check(ir?.version===VERSION,'version');
 check(['comb','clocked'].includes(ir.kind),'profile');
 check(Number.isInteger(ir.inputs)&&ir.inputs>=1&&ir.inputs<=3,'input count');
 const state=ir.kind==='clocked';
 check(!state||ir.inputs===1,'state arity');
 check(Array.isArray(ir.nodes)&&ir.nodes.length>0&&ir.nodes.length<=128,'node budget');
 const effects=new Set();
 for(const [i,n] of ir.nodes.entries()){
  check(n.id===i&&n.type==='trit'&&Array.isArray(n.args),'node shape');
  check(n.args.every(x=>Number.isInteger(x)&&x>=0&&x<i),'non-topological edge');
  if(n.op==='input'){
   check(!state&&n.args.length===0&&Number.isInteger(n.index)&&n.index>=0&&n.index<ir.inputs,'input');
   effects.add('port.read');
  }else if(n.op==='state'){
   check(state&&n.args.length===0,'state');effects.add('register.read');
  }else if(n.op==='literal')check(n.args.length===0&&LITS.includes(n.value),'literal');
  else check(Object.hasOwn(OPS,n.op)&&n.args.length===OPS[n.op],'opcode/arity');
 }
 check(Number.isInteger(ir.output)&&ir.output>=0&&ir.output<ir.nodes.length,'output');
 if(state){effects.add('clock.tick');effects.add('register.write');effects.add('reset.sync');effects.add('enable.read')}
 else effects.add('port.write');
 // v0.1 emits an expression tree, not shared DAGs: bound expansion and reject dead nodes.
 const uses=Array(ir.nodes.length).fill(0);uses[ir.output]++;
 for(const n of ir.nodes)for(const arg of n.args)uses[arg]++;
 check(uses.every(n=>n===1),'shared or unreachable expression node');
 const inferred=[...effects].sort();
 check(exact(ir.effects,inferred),'effect evidence mismatch');
 check(exact(ir.clock,state?{domain:'clk',edge:'rising',reset:'O',priority:'reset>enable'}:null),'clock contract');
 return inferred;
}
function lower(source,reference){
 const fn=parse(source).ast.body[0], state=reference.kind==='clocked', nodes=[];
 const index=new Map(fn.params.map((p,i)=>[p.name,i]));
 const emit=(op,args=[],rest={})=>{const id=nodes.length;nodes.push({id,op,type:'trit',args,...rest});return id};
 function visit(n){
  if(n.type==='Identifier'){
   if(index.has(n.name))return state?emit('state'):emit('input',[],{index:index.get(n.name)});
   return emit('literal',[],{value:n.name});
  }
  if(n.type==='Literal')return emit('literal',[],{value:n.value===0?'O':'P'});
  if(n.type==='UnaryExpression')return emit('sti',[visit(n.argument)]);
  if(n.type==='BinaryExpression')return emit(({'+':'add','-':'sub','*':'mul'})[n.operator],[visit(n.left),visit(n.right)]);
  if(n.type==='CallExpression')return emit(n.callee.name,n.arguments.map(visit));
  throw Error('unsupported AST');
 }
 const output=visit(fn.body.body[0].argument);
 const effects=new Set(nodes.flatMap(n=>n.op==='input'?['port.read']:n.op==='state'?['register.read']:[]));
 for(const e of state?['clock.tick','register.write','reset.sync','enable.read']:['port.write'])effects.add(e);
 return {version:VERSION,kind:state?'clocked':'comb',inputs:fn.params.length,nodes,output,effects:[...effects].sort(),clock:state?{domain:'clk',edge:'rising',reset:'O',priority:'reset>enable'}:null};
}
export function emitVhdl(ir){
 verifyIR(ir);
 const state=ir.kind==='clocked', expr=[];
 for(const n of ir.nodes){
  const a=n.args.map(i=>expr[i]), op=({add:'+',sub:'-',mul:'*'})[n.op];
  expr.push(n.op==='input'?'p'+n.index:n.op==='state'?'state':n.op==='literal'?n.value:op?'('+a.join(' '+op+' ')+')':n.op+'('+a.join(', ')+')');
 }
 const y=expr[ir.output], ports=Array.from({length:ir.inputs},(_,i)=>'p'+i).join(', ');
 return (state?[
 'library ieee; use ieee.std_logic_1164.all;', 'use work.nhdl_ternary.all;', 'entity generated is',
 'port(clk, reset, enable : in std_logic; y : out FakeTrit);','end;',
 'architecture rtl of generated is','signal state : FakeTrit;','begin','y <= state;',
 "process(clk) begin","if rising_edge(clk) then","if reset = '1' then state <= O;",
 "elsif enable = '1' then state <= "+y+";","end if;","end if;","end process;","end;"
 ]:['use work.nhdl_ternary.all;','entity generated is','port('+ports+' : in FakeTrit; y : out FakeTrit);','end;','architecture rtl of generated is','begin','y <= '+y+';','end;']).join('\n')+'\n';
}
export function compileEffects(source,{allowState=false}={}){
 const reference=compile(source);
 if(!reference.ok)return reference;
 const ir=lower(source,reference);verifyIR(ir);
 check(allowState===true||ir.kind==='comb','state effect forbidden by policy');
 return {ok:true,ir,vhdl:emitVhdl(ir),testbench:reference.testbench,verification:'NOT_RUN'};
}
