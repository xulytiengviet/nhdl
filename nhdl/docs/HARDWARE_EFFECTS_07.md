# NHDL 0.7 — six hardware effects / research preview
This additive profile preserves NHDL 0.5/0.6 and CVNSS4.0/BilaScript frontend. It adds a closed declarative JSON hardware manifest, not new canonical CVNSS4.0 keywords or arbitrary effect handlers. Compiler emits real VHDL-2008 wrappers over RTL primitives; strict explicit allow set equals inferred primitive effects. A restricted strict BilaScript declaration syntax also lowers through the vendored parser to the identical manifest. Arbitrary composition and general effect handlers remain future work.
| effect | implementation | contract |
|---|---|---|
| memory.read | 16x2-bit RAM, 27-entry Base27 ROM | synchronous RAM read-first; combinational ROM invalid IDs return X triad + valid=0 |
| memory.write | RAM | write at rising edge, reset inhibits write; initialized O in RTL, reset does not clear contents; FPGA initialization target-dependent |
| clock.cross | two-flop single-bit level synchronizer | destination synchronous reset, stable level only; optional one-slot bundled Trit handshake (cdc_trit); no general bus/FIFO, independent-reset recovery, physical metastability proof or MTBF |
| stream.read | one-entry elastic trit buffer | ready/valid, hold under backpressure, replacement on simultaneous dequeue/enqueue |
| resource.share | one trit modulo-3 adder, two clients, round robin | one result slot, tag 0/1; no acceptance while blocked; fairness conditional on downstream progress |
| trit.quantize | signed 16-bit threshold | <= -T => N; >= T => P; otherwise O; T=1..32767 |
RTL uses N=10/O=00/P=01/X=11, existing Base27 numeric ID mapping. X is not a numeric trit; stream/RAM transport X as an invalid marker. No physical ternary claim. CDC constraints and independent board timing review are required before hardware deployment. The quantizer accepts digital samples, not analog signals directly.
Example: node nhdl/tools/hardware07.mjs @ram /tmp/generated_hw.vhd
Other built-ins: @rom @cdc @cdc_trit @stream @share @quantize.
JSON example: {"version":"nhdl-effects/0.2","kind":"ram","allow":["clock.tick","memory.read","memory.write","reset.sync"]}
Verify: node --test nhdl/tests/hardware07.test.mjs; GHDL analyze, elaborate, simulate tb_effects07 and synthesize every generated wrapper in CI. The testbench covers all 65,536 signed16 values at default threshold 64, 32 ROM addresses, all 16 RAM slots, read-first, CDC functional latency, backpressure, round-robin and reset. Not a formal proof, complete CDC verification, vendor timing closure or production qualification.

## CVNSS4.0 source profile (experimental)
```text
---bila:strict---
// @nhdl-effects allow=clock.tick,memory.read,memory.write,reset.sync
haml_sob module_hw() { trov_ved ram(); }
```
Run the same CLI with a .bila file rather than a manifest. Primitive names are technical intrinsic identifiers, not newly frozen CVNSS keywords. Only one zero-argument module declaration returning a primitive is supported; quantize takes one threshold literal. No host execution.
## CDC Trit handshake
One outstanding two-bit encoded Trit (including X marker), source holds payload until destination consumes and acknowledgement returns through two synchronizer stages. Requires both resets asserted together while quiescent, held through both clocks, and no traffic until reset completes. Independent reset, arbitrary clock stoppage recovery, asynchronous FIFO and MTBF not verified. Apply target-specific bundled-data max-delay/bus-skew constraints and CDC review before board use. RTL simulation does not model metastability.
