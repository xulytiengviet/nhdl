-- NHDL 0.7 research primitives. GPL-3.0-or-later.
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use work.nhdl_ternary.all;
entity nhdl_ram is
 port(clk,rst,rd_en,wr_en: in std_logic; rd_addr,wr_addr: in unsigned(3 downto 0);
      wr_data: in FakeTrit; rd_data: out FakeTrit; rd_valid: out std_logic);
end;
architecture rtl of nhdl_ram is
 type ram_t is array(0 to 15) of FakeTrit;
 signal mem:ram_t := (others=>O);
begin
 process(clk) begin
  if rising_edge(clk) then
   if rst='1' then rd_valid<='0'; rd_data<=O;
   else
    rd_valid<=rd_en;
    if rd_en='1' then rd_data<=mem(to_integer(rd_addr)); end if;
    if wr_en='1' then mem(to_integer(wr_addr))<=wr_data; end if;
   end if;
  end if;
 end process;
end;

library ieee;
use ieee.numeric_std.all;
use work.nhdl_ternary.all;
entity nhdl_rom is
 port(addr:in unsigned(4 downto 0); data:out FakeTriad; valid:out bit);
end;
architecture rtl of nhdl_rom is
 type rom_t is array(0 to 26) of FakeTriad;
 function init return rom_t is variable r:rom_t; begin
  for i in r'range loop r(i):=id_to_triad(i); end loop; return r;
 end;
 constant rom:rom_t:=init;
begin
 process(all) begin
  if to_integer(addr)<=26 then data<=rom(to_integer(addr)); valid<='1';
  else data<=(others=>'1'); valid<='0'; end if;
 end process;
end;

library ieee;
use ieee.std_logic_1164.all;
entity nhdl_cdc_level is
 port(dst_clk,dst_rst,async_level:in std_logic; synced_level:out std_logic);
end;
architecture rtl of nhdl_cdc_level is
 signal stage1,stage2:std_logic:='0';
 attribute ASYNC_REG:string;
 attribute ASYNC_REG of stage1,stage2:signal is "TRUE";
begin
 process(dst_clk) begin
  if rising_edge(dst_clk) then
   if dst_rst='1' then stage1<='0';stage2<='0';
   else stage1<=async_level;stage2<=stage1;end if;
  end if;
 end process;
 synced_level<=stage2;
end;

library ieee;
use ieee.std_logic_1164.all;
use work.nhdl_ternary.all;
entity nhdl_stream is
 port(clk,rst,in_valid,out_ready:in std_logic; in_data:in FakeTrit;
      in_ready,out_valid:out std_logic; out_data:out FakeTrit);
end;
architecture rtl of nhdl_stream is
 signal full:std_logic:='0';
 signal data:FakeTrit:=O;
 signal ready_i:std_logic;
begin
 ready_i<='1' when rst='0' and (full='0' or out_ready='1') else '0';
 in_ready<=ready_i;
 out_valid<=full when rst='0' else '0';
 out_data<=data;
 process(clk) begin
  if rising_edge(clk) then
   if rst='1' then full<='0';data<=O;
   elsif ready_i='1' then
    full<=in_valid;
    if in_valid='1' then data<=in_data;end if;
   end if;
  end if;
 end process;
end;

library ieee;
use ieee.std_logic_1164.all;
use work.nhdl_ternary.all;
entity nhdl_shared_alu is
 port(clk,rst,v0,v1,out_ready:in std_logic; a0,b0,a1,b1:in FakeTrit;
      ready0,ready1,out_valid,tag:out std_logic; result:out FakeTrit);
end;
architecture rtl of nhdl_shared_alu is
 signal turn,full,tag_i:std_logic:='0';
 signal g0,g1,space_i:std_logic;
 signal aa,bb,data:FakeTrit:=O;
begin
 space_i<='1' when rst='0' and (full='0' or out_ready='1') else '0';
 g0<='1' when space_i='1' and v0='1' and (v1='0' or turn='0') else '0';
 g1<='1' when space_i='1' and v1='1' and g0='0' else '0';
 ready0<=g0;ready1<=g1;
 aa<=a0 when g0='1' else a1;
 bb<=b0 when g0='1' else b1;
 out_valid<=full when rst='0' else '0';
 tag<=tag_i;result<=data;
 process(clk) begin
  if rising_edge(clk) then
   if rst='1' then turn<='0';full<='0';tag_i<='0';data<=O;
   elsif space_i='1' then
    full<=g0 or g1;
    if g0='1' or g1='1' then
     data<=aa+bb;tag_i<=g1;turn<=not g1;
    end if;
   end if;
  end if;
 end process;
end;

library ieee;
use ieee.numeric_std.all;
use work.nhdl_ternary.all;
entity nhdl_quantizer is
 generic(threshold:integer range 1 to 32767:=64);
 port(sample:in signed(15 downto 0); trit_out:out FakeTrit);
end;
architecture rtl of nhdl_quantizer is
begin
 trit_out<=N when sample<=to_signed(-threshold,16) else
           P when sample>=to_signed(threshold,16) else O;
end;

-- One-slot bundled-data CDC handshake. Requires coordinated reset and target timing constraints.
library ieee;
use ieee.std_logic_1164.all;
use work.nhdl_ternary.all;
entity nhdl_cdc_trit is
 port(src_clk,src_rst,dst_clk,dst_rst,in_valid,out_ready:in std_logic; in_data:in FakeTrit;
      in_ready,out_valid:out std_logic;out_data:out FakeTrit);
end;
architecture rtl of nhdl_cdc_trit is
 signal req,ack,req1,req2,ack1,ack2,full:std_logic:='0';
 signal held,data:FakeTrit:=O;
 signal ready_i:std_logic;
 attribute ASYNC_REG:string;
 attribute ASYNC_REG of req1,req2,ack1,ack2:signal is "TRUE";
begin
 ready_i<='1' when src_rst='0' and req=ack2 else '0';
 in_ready<=ready_i;out_valid<=full when dst_rst='0' else '0';out_data<=data;
 process(src_clk) begin
  if rising_edge(src_clk) then
   if src_rst='1' then req<='0';ack1<='0';ack2<='0';held<=O;
   else
    ack1<=ack;ack2<=ack1;
    if ready_i='1' and in_valid='1' then held<=in_data;req<=not req;end if;
   end if;
  end if;
 end process;
 process(dst_clk) begin
  if rising_edge(dst_clk) then
   if dst_rst='1' then req1<='0';req2<='0';ack<='0';full<='0';data<=O;
   else
    req1<=req;req2<=req1;
    if full='1' then
     if out_ready='1' then full<='0';ack<=req2;end if;
    elsif req2/=ack then data<=held;full<='1';end if;
   end if;
  end if;
 end process;
end;
