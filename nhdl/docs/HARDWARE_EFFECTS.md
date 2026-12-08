# NHDL 0.6 research preview — Hardware Type & Effect
CVNSS4.0 source via the existing BilaScript parser and restricted NHDL frontend, then typed acyclic operation graph, independently checked effect evidence, and VHDL-2008 emission from that graph. Inspired by Koka's type/effect separation; not a port of Koka, row polymorphism, general handlers or Perceus.
Default profile permits combinational logic only. Explicit --allow-state permits the existing single-register profile, rising clk, synchronous reset O before enable. Host I/O and arbitrary functions remain rejected. X is invalid encoding, not a fourth numeric trit. Existing RTL mapping N=10,O=00,P=01,X=11 is preserved. Existing Base27 adapter unchanged. No physical ternary claim.
Run:
    node --test nhdl/tests/effects.test.mjs
    node nhdl/tools/effectc.mjs nhdl/examples/tong.bila /tmp/nhdl-comb
    node nhdl/tools/effectc.mjs nhdl/examples/compteur.bila /tmp/nhdl-state --allow-state
Testbench reused from existing frontend evaluator, not formal equivalence. CI workflow checks emitted RTL analysis, simulation and synthesis. No new board timing evidence. No source map for new emitter yet. No CDC, resource sharing, or clock-domain proof. Future: typed vector widths, effect rows, static handler lowering, CDC protocols, scheduling and resource lifetime analysis.
References: https://koka-lang.github.io/koka/doc/book.html and https://github.com/koka-lang/koka
