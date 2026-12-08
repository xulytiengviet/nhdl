// GPL-3.0-or-later. Closed hardware primitive manifest, not arbitrary JS execution.
import {parse} from '../vendor/bilascript/parser.js';
export const VERSION='nhdl-effects/0.2';
const defs={
 ram:{entity:'nhdl_ram',effects:['clock.tick','memory.read','memory.write','reset.sync'],ports:'clk,rst,rd_en,wr_en: in std_logic; rd_addr,wr_addr: in unsigned(3 downto 0); wr_data: in FakeTrit; rd_data: out FakeTrit; rd_valid: out std_logic',map:'clk,rst,rd_en,wr_en,rd_addr,wr_addr,wr_data,rd_data,rd_valid'},
 rom:{entity:'nhdl_rom',effects:['memory.read'],ports:'addr: in unsigned(4 downto 0); data: out FakeTriad; valid: out bit',map:'addr,data,valid'},
 cdc:{entity:'nhdl_cdc_level',effects:['clock.cross','clock.tick','reset.sync'],ports:'dst_clk,dst_rst,async_level: in std_logic; synced_level: out std_logic',map:'dst_clk,dst_rst,async_level,synced_level'},
 cdc_trit:{entity:'nhdl_cdc_trit',effects:['clock.cross','clock.tick','reset.sync','stream.read','stream.write'],ports:'src_clk,src_rst,dst_clk,dst_rst,in_valid,out_ready: in std_logic; in_data: in FakeTrit; in_ready,out_valid: out std_logic; out_data: out FakeTrit',map:'src_clk,src_rst,dst_clk,dst_rst,in_valid,out_ready,in_data,in_ready,out_valid,out_data'},
 stream:{entity:'nhdl_stream',effects:['clock.tick','reset.sync','stream.read','stream.write'],ports:'clk,rst,in_valid,out_ready: in std_logic; in_data: in FakeTrit; in_ready,out_valid: out std_logic; out_data: out FakeTrit',map:'clk,rst,in_valid,out_ready,in_data,in_ready,out_valid,out_data'},
 share:{entity:'nhdl_shared_alu',effects:['clock.tick','reset.sync','resource.share','stream.read','stream.write'],ports:'clk,rst,v0,v1,out_ready: in std_logic; a0,b0,a1,b1: in FakeTrit; ready0,ready1,out_valid,tag: out std_logic; result: out FakeTrit',map:'clk,rst,v0,v1,out_ready,a0,b0,a1,b1,ready0,ready1,out_valid,tag,result'},
 quantize:{entity:'nhdl_quantizer',effects:['trit.quantize'],ports:'sample: in signed(15 downto 0); trit_out: out FakeTrit',map:'sample,trit_out'}
};
const fail=(m)=>{throw Error('NHDL-HW07: '+m)};
export function compileHardware(source){
 if(typeof source!=='string'||source.length>4096)fail('source limit');
 let m;if(source.startsWith('---bila:strict---'))m=parseHardwareBila(source);else try{m=JSON.parse(source)}catch{fail('expected JSON hardware manifest or strict Bila hardware profile')}
 if(!m||typeof m!=='object'||Array.isArray(m)||m.version!==VERSION||typeof m.kind!=='string'||!Object.hasOwn(defs,m.kind))fail('schema/kind');
 if(Object.keys(m).some(k=>!['version','kind','allow','threshold'].includes(k)))fail('unknown field');
 const d=defs[m.kind], effects=[...d.effects];
 if(!Array.isArray(m.allow)||m.allow.some(e=>typeof e!=='string')||new Set(m.allow).size!==m.allow.length||m.allow.length!==effects.length||!effects.every(e=>m.allow.includes(e)))fail('effect policy mismatch');
 if(m.kind!=='quantize'&&Object.hasOwn(m,'threshold'))fail('threshold only for quantize');
 const t=Object.hasOwn(m,'threshold')?m.threshold:64;
 if(m.kind==='quantize'&&(!Number.isInteger(t)||t<1||t>32767))fail('threshold out of range');
 const generic=m.kind==='quantize'?' generic map(threshold => '+t+')':'';
 const vhdl=['library ieee; use ieee.std_logic_1164.all; use ieee.numeric_std.all;','use work.nhdl_ternary.all;',
 'entity generated_hw is port('+d.ports+'); end;',
 'architecture rtl of generated_hw is begin',
 'u: entity work.'+d.entity+generic+' port map('+d.map+');','end;'].join('\n')+'\n';
 return {version:VERSION,kind:m.kind,effects,entity:'generated_hw',vhdl,verification:'NOT_RUN'};
}
export function example(kind){
 if(!Object.hasOwn(defs,kind))fail('kind');
 return JSON.stringify({version:VERSION,kind,allow:[...defs[kind].effects],...(kind==='quantize'?{threshold:64}:{})},null,2);
}

function parseHardwareBila(source){
 const lines=source.split(/\r?\n/);
 const p=lines.filter(l=>l.includes('@nhdl-effects'));
 if(p.length!==1||!/^\/\/ @nhdl-effects allow=[a-z.]+(?:,[a-z.]+)*$/.test(p[0]))fail('explicit effect pragma required');
 const ast=parse(source).ast, fn=ast.body[0], ret=fn?.body?.body?.[0], call=ret?.argument;
 if(ast.body.length!==1||fn?.type!=='FunctionDeclaration'||fn.async||fn.generator||fn.params.length!==0||fn.returnType||fn.body.body.length!==1||ret.type!=='ReturnStatement'||call?.type!=='CallExpression'||call.optional||call.callee.type!=='Identifier'||!Object.hasOwn(defs,call.callee.name))fail('hardware declaration subset');
 const kind=call.callee.name, args=call.arguments;
 if(kind==='quantize'?(args.length!==1||args[0].type!=='Literal'||!/^([1-9][0-9]{0,4})$/.test(args[0].raw||'')):args.length!==0)fail('hardware primitive arity');
 return {version:VERSION,kind,allow:p[0].split('allow=')[1].split(','),...(kind==='quantize'?{threshold:Number(args[0].raw)}:{})};
}
export function exampleBila(kind){
 const m=JSON.parse(example(kind));
 return '---bila:strict---\n// @nhdl-effects allow='+m.allow.join(',')+'\nhaml_sob module_hw() { trov_ved '+kind+'('+(kind==='quantize'?m.threshold:'')+'); }\n';
}
