import fs from 'node:fs';
import {compileHardware,example} from '../site/bridge/hardware07.mjs';
const [input,out]=process.argv.slice(2);
if(!input||!out)throw Error('node nhdl/tools/hardware07.mjs <manifest.json|@ram|@rom|@cdc|@cdc_trit|@stream|@share|@quantize> output.vhd');
const r=compileHardware(input.startsWith('@')?example(input.slice(1)):fs.readFileSync(input,'utf8'));
fs.writeFileSync(out,r.vhdl);console.log(JSON.stringify({effects:r.effects,verification:r.verification}));
