#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {compileEffects} from '../site/bridge/effects.mjs';
const [input,out,...flags]=process.argv.slice(2);
if(!input||!out)throw Error('Usage: node nhdl/tools/effectc.mjs input.bila output-dir [--allow-state]');
const r=compileEffects(fs.readFileSync(input,'utf8'),{allowState:flags.includes('--allow-state')});
if(!r.ok)throw Error(JSON.stringify(r.diagnostics));
fs.mkdirSync(out,{recursive:true});
for(const [name,value] of Object.entries({'generated.vhd':r.vhdl,'tb_generated.vhd':r.testbench,'hardware-ir.json':JSON.stringify(r.ir,null,2)}))fs.writeFileSync(path.join(out,name),value);
console.log('Static verification passed; GHDL NOT_RUN');
