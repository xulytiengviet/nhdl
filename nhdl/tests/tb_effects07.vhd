-- Independent functional checks for primitives; GPL-3.0-or-later.
library ieee;
use ieee.std_logic_1164.all;
use ieee.numeric_std.all;
use work.nhdl_ternary.all;
entity tb_effects07 is end;
architecture test of tb_effects07 is
 signal clk:std_logic:='0';
 signal rst:std_logic:='1';
 signal re,we,rv:std_logic:='0';
 signal ra,wa:unsigned(3 downto 0):=(others=>'0');
 signal wd,rd:FakeTrit:=O;
 signal addr:unsigned(4 downto 0):=(others=>'0');
 signal romdata:FakeTriad; signal romvalid:bit;
 signal async_level,sync_level:std_logic:='0';
 signal iv,oready,ir,ov:std_logic:='0';signal idata,odata:FakeTrit:=O;
 signal v0,v1,r0,r1,av,tag,ar:std_logic:='0';signal result:FakeTrit;
 signal sclk,dclk,cv,cr,dr,dv:std_logic:='0';
 signal cdin,cdout:FakeTrit:=O;
 signal sample:signed(15 downto 0):=(others=>'0');signal q:FakeTrit;
begin
 ram:entity work.nhdl_ram port map(clk,rst,re,we,ra,wa,wd,rd,rv);
 rom:entity work.nhdl_rom port map(addr,romdata,romvalid);
 cdc:entity work.nhdl_cdc_level port map(clk,rst,async_level,sync_level);
 stream:entity work.nhdl_stream port map(clk,rst,iv,oready,idata,ir,ov,odata);
 alu:entity work.nhdl_shared_alu port map(clk,rst,v0,v1,ar,P,P,N,N,r0,r1,av,tag,result);
 crossing:entity work.nhdl_cdc_trit port map(sclk,rst,dclk,rst,cv,dr,cdin,cr,dv,cdout);
 quant:entity work.nhdl_quantizer port map(sample,q);
 process
  procedure tick is begin clk<='0';wait for 5 ns;clk<='1';wait for 5 ns;end;
  procedure st is begin sclk<='0';wait for 3 ns;sclk<='1';wait for 3 ns;end;
  procedure dt is begin dclk<='0';wait for 7 ns;dclk<='1';wait for 7 ns;end;
 begin
  st;dt;tick;rst<='0';wait for 1 ns;
  assert ov='0' and av='0' and rv='0' and sync_level='0' severity failure;
  for i in 0 to 15 loop wa<=to_unsigned(i,4);wd<=to_trit((i mod 3)-1);we<='1';tick;end loop;
  we<='0';re<='1';
  for i in 0 to 15 loop ra<=to_unsigned(i,4);tick;assert rv='1' and rd=to_trit((i mod 3)-1) severity failure;end loop;
  ra<=to_unsigned(0,4);wa<=to_unsigned(0,4);wd<=P;we<='1';tick;
  assert rd=N report "RAM read-first" severity failure;
  we<='0';tick;assert rd=P severity failure;re<='0';tick;assert rv='0' severity failure;
  for i in 0 to 31 loop addr<=to_unsigned(i,5);wait for 1 ns;
   if i<=26 then assert romvalid='1' and triad_to_id(romdata)=i severity failure;
   else assert romvalid='0' and romdata="111111" severity failure;end if;
  end loop;
  async_level<='1';tick;assert sync_level='0' severity failure;tick;assert sync_level='1' severity failure;
  async_level<='0';tick;assert sync_level='1' severity failure;tick;assert sync_level='0' severity failure;
  iv<='1';idata<=P;wait for 1 ns;assert ir='1' severity failure;tick;
  idata<=N;wait for 1 ns;assert ir='0' and ov='1' and odata=P severity failure;
  tick;assert odata=P and ov='1' severity failure;
  oready<='1';tick;assert odata=N and ov='1' severity failure;
  iv<='0';tick;assert ov='0' severity failure;oready<='0';
  v0<='1';v1<='1';ar<='1';wait for 1 ns;assert r0='1' and r1='0' severity failure;tick;
  assert av='1' and tag='0' and result=N severity failure;
  tick;assert av='1' and tag='1' and result=P severity failure;
  ar<='0';tick;assert av='1' and tag='1' and result=P and r0='0' and r1='0' severity failure;
  ar<='1';tick;assert tag='0' and result=N severity failure;
  v0<='0';v1<='0';tick;assert av='0' severity failure;
  -- Distinct clocks: transfer all four encodings with destination stall and acknowledgement.
  for j in 0 to 3 loop
   case j is when 0=>cdin<=N; when 1=>cdin<=O; when 2=>cdin<=P; when others=>cdin<=X; end case;
   cv<='1';dr<='0';wait for 1 ns;assert cr='1' severity failure;st;cv<='0';
   assert cr='0' severity failure;
   dt;dt;dt;assert dv='1' and cdout=cdin severity failure;
   dt;st;assert dv='1' and cdout=cdin and cr='0' severity failure;
   dr<='1';dt;assert dv='0' severity failure;st;st;assert cr='1' severity failure;
   dt;assert dv='0' severity failure;
  end loop;
  for i in -32768 to 32767 loop sample<=to_signed(i,16);wait for 1 ns;
   if i<=-64 then assert q=N severity failure;
   elsif i>=64 then assert q=P severity failure;
   else assert q=O severity failure;end if;
  end loop;
  report "PASS all six hardware effects";std.env.stop;wait;
 end process;
end;
