// Readable source. `node scripts/build-reflex.mjs` minifies it to cosm-reflex.js.
// COSM Reflex: deterministic L0 classifier, zero deps. A few structural rules catch things no honest frame contains (escape codes,
// look-alike letters, prototype keys, unsigned PASS receipts). Everything about wording is judged by a small quantized MLP over hashed
// words, trained by scripts/train-reflex-weights.mjs. Heuristics, not proof: signatures are NOT checked here, so 'verified' needs the
// caller to check one and pass { signatureVerified: true }. Nothing inside the input can set that.
const P = (h, i, t, b) => `set #aura hue=${h} intensity=${i} tempo=${t} bleed=${b}`;
// bleed is in lock-aura pixels (2-24), so an alert visibly flares
export const REFLEX_PATCH = { security: P(12, 0.95, 1.8, 22), caution: P(38, 0.72, 1.25, 12), drift: P(38, 0.75, 1.3, 12), verified: P(145, 0.35, 0.65, 4), normal: null };

// The model, written by the trainer. Each of 65,536 hashed buckets names one of K vectors of DIM INT8 weights (the first layer, as a
// codebook); then ReLU and one INT8 row each for caution, drift and hostile. Clean is the zero reference.
// PACK is the bucket table, range coded: most buckets hold code 0, the zero vector, and cost a fraction of a bit.
const DIM = 8, PACK = "%B]_bakwGIMF{8}aN/b+y|X1;$)(_jse5MX7R^U0xcqS=pUu~%fu|&u<;='v'#,X90{,-Y/7=JjS:h-m{iL:Za{_|5I3'}k{J0`F8hQfAchscnlTJA0`e7P*FkD[n~'3L55HjTP&f;Sha%x.{hdiYG/vA=j6r{K6TS25{>+<F8JUv2.REuLbaX+8eUq#S<U5CacUFP;Y{q5=~qN2[6<nVsq#=L^',iB2jVh.5j;%@G=Bl(*KHKJ4:mW'jdIc:nW<b#s,Lqt'D]-]C#&J>>q}f(t3%1d$8HDj##7>T@y!BZVID9kjeNsIQ],/=/wBPqQK0Ko:oE'9tk!IhIt|tqG520nf?}a'zI_g~0?;6Qo`_z!*x-K,|.LMxTgw7d1`oE`9vZj0~n}V!9[}.3,6@0`4^gslL.:^-<]L0f?+l;'3S2;@}w%u77al2?)iJw56@#@hWDyd5AP5jeM`&n[EE69;kh[xaKR!h#n/*x!ZSgWh^hnBleR/=fS7Y7~DnhbS@Bu^V7VR=6m;o%kQs3KLM2g<_z.YJe5hm@RlZ&jde357gW7)[LzM^=z}G$oT{E[+=<Hy~~515^^G7ugp)8i>wLq%S2Di0@]B(/^bb)CN9_-4j`QVd?f?:)h2KAq`OfTi):;-zBD-X)~ZWW*S92~9&/WntlFum4kgW;O~9G23oxD%3uSqrhK-=#nWFfD<n:,Lz[LuC[o9qM-xY,>8SB/3b+{CF4fk)8l[EbG[_/Q==0GTpD9B.-6Qh=aeYHz)dK5DVa'fuacL'y5[Qe&XQ<^x~v{@f$~ZL*E0Ye@WiW?E]!=V#[|gVeg9?r8seSqj+8rf?jO'Ep]rrEgWrZsZ/4'tNn>2g^3]aBgIJZS1CaVpF>te>Pju_MHPOR[>dBadrk_i3d!mXJo+V#Tz:-:C46t8'6,1B]|!pQFH.)rlU*u<yXq(Y,?`63}qfC*vC-FYTLsY5](t`c5$I;&:Cusu:NN}~RVH#[aw.^'~*3~e?8h27lCffHair)v/AlQBnJI+e^F~ntC+IqoCSEf$>y-65.{$q;%L**VWmZ,+IZ@}(IZUf&m-[TY;Q/.58xsu2|D8*rHRZI&%y^3kh=/FCZT6O*Z4([%rfV@Yr@Eaf{h<i.t;7-+4Ylisg[Q_z0M4#TQ)K`}sY?y(42AWkwY~{}xUPJ?({{udHcL}U|Au6/,D,jB5aP,HjtRn6X79'AM(VRBf$F,Z~J>I)E;D*ndAHFp{G?(rY6bu;`e|5=}R;[Q9|gn?R}_96^D4UFUtzc|so=(6lJX~AQfJ4n,^^F:a=+z.%Q+r&ezLo2s9E1HV?`1'Vwp$s3?rXpo2]l}yKS`e?_7}wwk(s0jbF8C'5/KD4E(;IPGJ8`lo~[}TFBMcVu($v`=W+v%WnrD$X2cDl:ULNY~1-rPC+1`h1Yt-j80ur@xXs?8V0$D[/woaUqE,*|}5%NX<{F`7y$tY6c2M|0|{?I5!<jx8r[V=R-1>9:#/;yos.TPc<B~1mmqLP:ADgiWtxAYRV~w;@6j@lS$K0?`7,:uQgp|%H]^hYBSU';MN,Xq}r_kJ6z,PY>[R~K9a8%c'BX.H~]tiNuE=AYY}=})[pm~I'KIM-BASS:Dtu6K^'h3-J:|%|Q1=39$c77=tD}Epzz52/tR&ksQy^o(;ng&^uL[upO7Q'hb0]q-9}um5VQFO>)M}u':JHm5PY_<iR_.:JxLSy}N}pJJ0QzOIrDMs5dw.CANOcDKP&]q1~Xd'<*=`Ga>[@^y~?o|Z6Cw1ch<MJ.fGmrM<'Z-5lqW`($r_5;>/+u0SKYh]{&|3;+9ME&t6CCDDAS&I!,VuVV#7whb4v8K-IxP8[]n~yj@8yAd#QN=V|_3DNxC0:M;7=Ovf}c_bOJ]3CSzU'~E(@rP|Oo/(=S%ijdk}@b*9]4NjmL(c]DcZ&!0kse)8ynB$mg[JT63w#IJ*FDWqQ6ie=&-ESB9OvIBI{U%vbvg[MmQHh6!|WkHW8cN.X=g-DkBH/0+1;b~CMj0Yl{$[Y@BI3(KT/aP('U~o#)f*Bg%eWyHKAXtuyneY-9$z5T7.Y#=%'Z{g@PkeF?tx`p<du_'ay$+b,xO'Kg<;4ko.W4>ORHOz63Z^AZ0o+]5WBP06jD]AlFoTW,P*Fx+*gK!EZ-mt<ID0k,:3zW>8q(V*!bS=C.40y%Ej5jaIs&A_4-$N#xK9![CL!@%o[pwIc')5:pWrXSFY#Fv?esac8eM{Aw{HjM3DtT+pg`@2XQ.hQ3IG;/Ahw[IwAoy11}x#{9E;3a.T:$1I<O8q^r4T^PRb/|bg/ZLZ47z^waP:wbSyg*}D/,FQ;8u/n]M4(USkJCWW:*1=o^6xz$NyE~L[Zc<{fJRr8'e@?:8e$M?b#<kjg+<@D^?`sbA'[fa6B}u#'~r@x=Is*JQR^6)FWUvAq8?$l@na%Ft,taU%Z3Nw=A41xlTU*g5{.bU*`^O&_*<z%ilvbamyg$u}(|6@[`dH,8GKgT~CM,hm&QIGse'7msws2aKZ(cU|3OnH7l.5er@ulWd-'0,FD7LFXO&jbeMeh$$+`vh>hU{kmi?'m~CtyCIc?$v)K-S+@/|s$?_[F$MHhEJ4uh<+7@20=Vp8^o(3P'k2td{[:<_wOs0T$Y$r#BmuQ0XMIM?KHBN(DI:t.pV7AY>yOeEAXi~i]ITugs1F6Ms/:piWUU)6]%q`8L#R'F;ADl?JhDEI=I01;STC-MTIIz,F-/)9:xR<K?>>+ht0LlG16qu:*?aA)eT<:7:F|$C^oy&:;@t40a.-@`E/S_m+<lgx5ue@2:uk%H<QAfo~L0~+#}[R{zh-)$OC]7%+9AaUc-DK>UJO<n.K:5z:?!T[baSk_U+47Pg()<qx-gH@G#4*(dnv&U&7$]6/<LpMA>x:J1ywB1PlG3y_2lEj%:%zcQ5:=8jy>YmB8F5Nvse.-~qB}FM5h;(nk-}#W2H.Zkn84+cgK3(]$4B]oKX?IH!kDi21;Op4TRn}|SEl0sy]}G[G!fu~|$b*Q{0M=COactu,c^E6tN{TKi3p'IyA##JGtGj}>b?qwo`[U5zfd,qQ0NbrY#$2#BY6z3uU6?=LX|74Oh(~j,pE49{:KQnmkM(!s`xE$!IR`|#[Y9XVxC$Am6I70}I]..P3=hGUz'45C!Ec4`ul-</<r8$9wv]xLN;*#v4q'Ao&0,knnCW)cfsePeCG[rE>C67Lb4>7<awrf2E4gZe.XVhb[v/u4>4d1UML^}-iC)ZGJfp}B|`|,>|mHQ%:MFI{?%aFQ)+/[Y+(/t)f|%eeJD|i57QA?TP;bgmv~ph(7~qwPsUDx8aZM:-gu_3BO*Xbs%M[~]n;Dq$N*Z+]]j9ddL:yKmajCiCAuxd@2$N%=0J}dpb[Kmj81xfSi3o*(>Az@B+I{i!|KAOBsiDUbA9+8A#J(FDei9<O).O+(Zy#z_z`O(3hldS*zg$M8M5.'8y'q5ll8F:7M19)[^5p2:>xrz=l{=?.9f&SBU7Kt%l6iHO<---M3m@k6e:Xc]k<PF=0J2gDI*B^f0S*~NXtQ@ym'PM9QZO=}dR-e$2NgcrM@[b!_!5=@Q0=X!?*^{r$:ig<5rv=ON[vj>w;n{PpGOg}B{t(+:QNFAWV#mu~'V_*iBNGdDddg1C5:NW59R7R]APy<2_4crgabw9GXkyCc|3&m%KJle!}Nl3h8-!EeI-X=kS#1wL`q3KLmi,e|GyfgI=-:`s_)lj*nI%s92^#h8@hM2huF|cm!Kw%}>QXWHfB0!d>5l>=L<U4+OHja.(J)Cz2}N%C]),6D.:D#gU&r%a7Up5x^=4~C5l5M0v4+$T98IcTzRDaSOCkC0PSNUA42F99{Iy>+*[9dR'8z'3[?76:Rebq%uD[uT!vt!|ff-icC>BM-64M<.[<$+g`D3QQP]U#54t%^vO@prGHH*eXlo3t8RJ]Zcz>F})A;wl(~1YoB=4WMU#GOrP?aC5t=zn<,4_6YE.O}#-DFn2i&fY~{Z1O#-vZMefPfegQlIp]m8!UFBf-QH4d(>#Iy;a[P%_IdzfOP*rGurRP27RGc2YTA)^*b.bH^qUCbQbes{fh.h?ngA,BA%cTQ?${aC]+33@pn>GfO_qv-Sk]G~2H3J6*ae(Q|Fjc'GIkm{X9$OE5910mUn4}OEJEAlN<,kHG8?|V#yIUDbU3!Rlg8<#`_W!nki.W%*U~5_h{7ucFC(/6{9&>L[pRt+B,E`,ITasWmU))n&wAui_rtl`'kprQ*D~#=:Kgtt'PT'j!VPG89$)55^C&Q3%7hy(9bXsIOF$Jx+QEc{I.%sR`tmMzr|:VdU+DOEgZ`PZVe4tljp+WD.m+WO0M&5B9u/j[f4!M4INNzw+/OorJ0(994|%X{<tI-;`(r8>Wr}hYVvtpAz6'YJv400Fh'{;@M2x[sS086=idM|cd{1?>+vTRRPETa6kf:*Ij8b!Y4?@g>SiiMX#}'gsU?B[5sX|M<%tFo+,D9@!OUwxi(0>'4K:IW&Mp%[0N;is8^b_Vh(p`YaF}:DlC-;xgIG$<T=dE+2muLQk#YUV1NobL8nDIX-So~Ji<(GX>Mmm;E'-V/s?a`3KJ4iq4[1k^_O[2jbsy]sGJLE@<rJZk3^-&^>&1TlAo|SWN-[0l(s=#=}$R?OG,Jc[r[:,iNyuMqko8+)JqCsj$]EV}MNgIF5]K%>?3QlS6teL#8{y|8xwtd7cAxY891ITa0J|pQ4;DRdz?QmcKon>ngV&LAv2EZP_LF4JyD8y9I>z=%cm#9<z6j(B,2A!5.i4RCM6DeTwqv-0&2nU!;ecNM^C8pU38&o5A[{f:iY58I4m!32rHe:8g$K11u-0}7x^?s(Sb~N;`PTnDCcx.~lyc<LNc[*f3!r)t'`>56cRLJI^:[5;nj*%T[m1A4H0h736UiN8l7['_tGv{|%H;[g96X5[1r.EY8L)>z!s@mC,H$5+N`ClvdcYTWr4?>!Q,Nr@,Yw`y<754X6P_@M[G1V/+L{9O8!o7Ov},_%qidS%J`/UN{T)122~QV5zWGrv/5nfyqULTE}_+DO?2OMZmzY*~?9DS@Z<=?}fv,xd]tjm+p?+EKc.C4FV$@xSvj3f6Iiy+Qg=&v=`&uD=Ks{:Wy97r1[2_%L9.cJ!NI9xbgfI$&r]Rf.!U]CL,/!oZg(#>QIorLUhm+Y:4kQ[$ri;>$Sj{L_wSy73O[luc6B[P.X7if0w>Ld:yl1*-_JcY+y)cmn7HW8CyWh;T*d$XWl80_uti$U5Z3EI$U$F=YiE!^q96$4rvM)oQeV#[nNTt5.Nf'RNR6)Lf%W1({'G({8{8Z29ugLgWm|U`?Glk<+sW8K$t::>{D!wX/*'$16syb#u$!)sW+qE{>$SL0cn@mq9S$uy6ODuD*N~1V']qhj0!q-VElMMgUH`l,f^lysTLB%blgt`oE1e+]5vHq+MG]i^C4nL$d.]<+88sQ2Vh@AWPhr]fL9[VM:By;BJAA!;zKb{R|;CWcXg&D<AiyI]o_urfOW;cL#E$TwjWJSY{_X1(XP0ezCNx7;xU4l9FK7UBS4UvP&6>^/@PYQrZ!vH%K$T{L)yI%o+w2M:!R%H'@WodF3f6=duHj]UK]iMr+'*5AI-V4<R+f>?2x(XT}$ygE&Akm-15;g{Q(+${>s=^hA'p,6WF(>=kiJBa3_GaJ.AM!8K!}GT<eGxl'V]$@:2C$]bU-cmX;n@)nv#8(Umn&)W|$8^M@;rUhLcS#Tr=RZRsiU_z-pQy'9q-tQD(Pz%qt{Yu(s53WDASoo3rAKSI/2Bdf,2mw|lE_2_|PdyiIJ_%XN0NV7*v8S>OS-JF`fF%*om;x42x;HuT'f5=nJo<evACVO#S4<@B-_B!M6K>Zu[{@62z$ZLKcd5S*9BxD)f@$JuS:d%Uf77A@sQc=s9zrkLhznT*T}+N/xxsM$[TIoo4SlTLBSbF&<8&|')][$wA[P)e[Yt5<$aBks]RsaJ`Zikum9=|YTa$#1>!Vf)CCwan6SUq#'FxWM?Kz!hWXm]IP'jy#2KlYlNPDP=_=^XMh'@L}n-uDD)xo<ItaukHrxf+O;EfWb|A.LMx9o(M|^`e1L.xBx>qz[_]X+7mJJ=ap![,SJ*D~lrP9L6)We9C-i/UoS30z,AG:|n/?enKsx^qMGt4nVsSldAys+(KR.JV=N.=qv0@35d&a5=h.W{y?9IYkF7wEs2UG&j)D-mix;FY0WcylMoJ&'?--T)Ot7c-)qR*a]mZdss{zY_j,g[FPs3z9r^<#sW-Le~5Hx#cpH{SSXUL0toLUl,F?W>={~y3L~E]+H3y+~ow3=#=(anLCva9[:#ajUQl9i}'p^ik'#EX=`j7+t;3=2cNVRPotVCo^v*pcf-C!{,gqY+:x)sN_T93Vy-Z*ktsX*C:No*#MIt2Ow5$jPqjnCr!0-Q/kyu7L!q}og27'4>CC.9C.ez^j&wzH,{)5x'H'G@Y{E[*]V$!2Lib#Vd)-Avr5g@djF?&O]=5PNg~x}7z7QzSf8sTwi>4QLMLQqWW10aOmjDDENV&}Xlg&H87~jLMDmkeJRno#HLjP6Tq+'v[A)s<`IurdqOjrfEJ7uT-NOYVg?/UIK3_+YPu,9pLW`qyxem&0KEKWt=PR:/W':&h-+YQPvrw)%u7;y&mT&t%U?I7~2]RIC@s,7k;Yaa>E4M@|auF_3+ZCVH-19vB1Nk06)&w`X32[$0E/@9fbvM6FO,x:e$YA|LRBA&i{/VU#*{#W5NH0!O/3yW!9Xj'_'.=/ObDn[CvZxkrtp}e!~/VO|X9]lARXc.b*iNN$;7+./)^z@KBUv{r-ld7CK(=t:<i)d]E}uK^0;9*6,lK&=Anjx-Ks:?D{6@Y87H@%d=~0<r_o#'mfR34Vyj$w%!.;f3w&B<-IKT@aXUlbcD{A`M&S3hd)+#}!@'4?3o~h6^VL9LfHnsLVkMk)fkVQK>SK8[+(7+>ueY(>CW~I!JlPr*n&L!wu^}s@.pNxaLCS#I#rC^v>ak[YvXAES)0SC.1uZ$aXT@Dx([`/m/kR5a)i'utT^0[lTI%.<Wr?-!Mk@mpR)r=I1vBJpRJnalKDNIvfY9Zy[Z!`z.a{4@mp8.fRui'q.k`b+vDHe~tnCq?sbWx9*Alr5Y1u/-YyjiMHrM})H,:B;q8C&IvyCv&~pV^FUX}5cs[yhoaH>CUR#pQk3iY,Y|9}1/dOLOK?-%Nli>]UW75KZ`_$^r%?eAvlBevc92M^uFMg]h@)q8N$yg+@Ax:U.U/!_wXI0tCQkG?u6N|~1tw_'QDWu7.eGc[.Q3_4X(o]u_?U18'>(94Y'5e`,CD]9xGc@*+3,v?*%+[uJe,NuZA)cnHlj6<^7j{*uCD1z`8$p%i^c69PRhaz&A1H[Qy&TWnDNP[DB:#qYc}a_`najnz)B~,c9zsd#<i^h:q3}[ZF8V~gI%5vKLrqEs$!Y2:R(Uc!NB?}(/DnGV5Skc?:(q>saU6Qc}gyw/IZ1<zMt<@S1#eGsit91W7JUn[*?|$]H/Aw1Ztsnh|fWin&8,;Hw%xv!Q#+#FWz$co3K@r-)<a!K+%xZDVFe,e*R&H)<-m=So?wBdt=}eAj>?BL]=7v}o?&kgN&'/_FozG%-e&f&j@ka;<6[}Kg+Ubm<B[MX&*.9X9Sd+{cAXl7a1XoA6&tS'CJ-sI#pRriIS`12^OsR>T2g]qOi5|?gl0FWt6b}.*0#-c*UOL*tYa<]L5~kBC6Cd4kZ|Hb-SI@a$D`t<QEK%3m]{&F+d3)9JHkq7S!n~P-bk.-`0`z;#PMYxErm-%s_5Er?]G{W~`++Yh!_grus+];1b<#iUa6tni=%*AF,J-U&suDKiU{%'xan|<s^Tt&8}[])t4js*%2Ca%5yX1[$B4+AdOWzj+unXh&u?.;jdz@7-v9Juuo+!IR%#&*q|Je3?v%##qCtuS:2pxf0z5!Ru)G&7rvVu5&FF3~0SudNaDa4n%}a7rsX`RXhj3_A;c+j'HS1/nuW=@H3:lY+Ui}wuF6%I`'Prsaz34c`uZssGPu*S~}pQ>O6,114s}D^9~y<fEDZF'Y-3;Tm+I-4ztG.AKN3k[jXDp6dt6T@[/xNN4g)3Zj?Z0wr9|AeU|o',aPQl<}AxONjzBMS)dGO1DT%C;iUKk|]g1=D:sZV@_(7i)V5W=BVlDt+I-N=fN/GG0VktQ#II.u?kIr,.6#bu*/0zCq)zbDl6g-bbl=[.e'is1KjJ?Fp*F_mb,5KA&-Sgk@::hGrhM@@!*$b.(~QEHY0`#uaO[;9&m4?B@y06t+:(UOq=&/F`ublpYRm|CWA_TXjU7[kUldM9ah8UGLL3mxW.M`/|VOec(bc=P*xi?M@w`4RV)}gdUAHlWOeoMqo^`MN,nn0cB)O,qe[mZ*.Iw0.il?V5UBF=nd=A/?*g%tW){vD5VIYu7PbQa5aX}0}yA0w$]0DwLL=bn}1p!=T~WK%#_`o#^L$LB+D)4<+/X0{#50u@}h[&di[U6KZ_JN`{|(Hu*RH0;L,|(`*KHv*4`ZI0~Z$YeO]=F:*#l)&=j-,B.B_b9CRUGa#*aQu{Tu_{f3]GA0r@Os@:>4<GFJ*P?5G`x7*Crhv2H?>,OCA/k7!sv6>1'!<.v.KOQ~_HLwQ(9jJ@t)6@;x6tkjUWa6%3H*lkt1A|8+{cE5Pt?td@ZSk3cD7h~O9Wpf(JZTH2]_aw{NgEd18wMS&h57/k15y6I,?:,,lH$R>R7mtb,,l$lInk2}tByMe>~R{wx!x;3?$ddC~YKyF{&T4#jyGPy@8)xuu/PLFwV@:vtN=^35!RV3)}}zn0?6W,WDK:D)?.nw!=B?f1SwVVH2W,Nd`g6x>2t[|^$vN_E1Z.3^C%tMIge:F[%U>R9H;yB^u6WtK*>vI&@{ayeX9`m{w<Bly|URcMyzC;DM6$a/&A}'IJ+0kU?cj/Ykc_gYe{HM5O,!<.j'vrc-#L2HoJwFYGLLO2|NF6Tu095:,3-9gRNykh)v-nXhC#swp'Mjbs/w.M5nW9))}D*%6j?Z/C4bo&[Jzp#NtN2~B)nO5?WD+W{u<)vZI:2fnG}VqDp,VeADJvu;p2Nx@$+R5~Ao;j*ivnvf?db|,W|G(5JY);7%p[5Ax#F6P4h}vtprz8jw~|Jq#6Ih`kF{RugV?l-D-b[E/?LPcD$un}LZX*1m_?`Mir&I@YL:EE,bVN?</ULf;%<;%B/E5F!B96Y;7$):9mPOIcqu[<w%izMZ?YYAOrWk~QMQ|1%xYC'i*$|4P<09kcaW0DZ:iyPz4u`34JIGc.:qur>Q_i]g,MOra1Z]6U;%20)+dUub<::<AT~1Ysf}3a)lG,VQfYiIIzmmrhh,Hz4g(z`c(T8@[,+{:lv1'EP.^?H+$CD/k_CJo,]`#<k!&ZXESdh;kYi!m2s0!XfC$_b<=C:vpo-m)a00tEJcf=igDPaD75uwra19mI3izFKV=lSN[eJ>sdFW8?LT*L5TR*_?/q%zQ>KJ*{g8WD:]xJz&AC!v_}Rt,V>2Z5HOcjy(B4ei<8,_rNI[xY@}lW^!@*w2$KveN2=sBZUB]/YTx_)P_5zuN9_G_YHbh[-Ljy`YYnf5VAQrR:+'qN]Kg_N0vRg5mZ,,r.HYQLB>AV4mxI./K{sAJ%<i@Yh4oJ>,%w2P3;A9/}]n`G{Y<l4&mgb31zb96zetDY<cE8.PUv{SOn/.O#vQpLJYtW?.U]J;3mOKA;<|8'.u]S%nGZWjx)JW%9bM)2'xPM?v5N3yvqvK.hr{eg-dL_hg<a-1QKJz~@;k(?8Rx+Y3mT`Ijb!Zy_z", FREQ = "~@;#Q`6<#-)@A94k##-:57#3/##<#68A#T##:G)#A3S^K#M)-6I7/L#3;1-6NGLGD#)D/-9=9#W#8P#=#9#;#:##:#", BOOK = "QQQQQQQQNXMXHVQQX_CIEUPPQSSQRSRP`DMFQcQQZN]CW_QQKT!TCQQQTUIXDKRPTULYQQQPOQ]ITMPNR]S]a>NIKMWaNNQQPI]ZSQQQYINLOSRQ]MIL[UQPG_G]OHQQX`^hXKPNIBZQHVPQSUJWT[QSUQ[LSVQQ;pGb[LRQYVJNFTQQOI[MYXPS[PJYVBQQ8~7~Y7RRQQQKPVQQFZWdIPPOKVQ!ROQQWdHEXGOCVZK_RTPPFYHhXPQRMaWJPTPPPRQQRSPRG[`NQKQQC[hWOUOQPPRSPQQRIVKWXXQPXC^WVVQQ[VVINJQNXLWNOTQPRKTZVMQQDNeSOJQQ^HDQP[QQGE^^VIQQN]^DSWQQWSRQeOJHP]=!LQQQISYQP]PQTWXKJUPSP`SXXMOQFaOTOSQQSZOMKHQNKPRX]VQPNSdDTWQQPRQSQPRPVNTOMYPRV[GTWIQPP[ILRXPPL^Z^PUNOD[TQDCQQBMJfQCQQTMH]ONQQXSCWNUQQZCM]UUQQOGgRUPQPPQMQVMRNWOQRDKQPM^HWXRQQSfFVH:PQTTLE<SPKT[SVNIQRKPYWYOQQ[;TKJVQQQSQRQQQPYbSAP_QQRRSORQQPTVJWBVQP;j;iK@QQQRSQQQPPVCdI]VQQPSROPRRQ<SLMZNQRTTRQPQQQWFWMWNQQPONRQQPQJUVRUFQPRRROPQPRRQPPRSRP=UVXMQQRNKSSXWQS", TOP = [-0.05,-2.91,-2.18,0.94,3.94,-2.25,-3.25,0.45,-3.02,-4.96,2.05,1.04,-6.02,1.16,-5.52,0.22,0.18,4.56,3.2,0.16,-2.81,0.57,-2.6,0.57,2.48,-3.17,-3.36,-0.34,0.51,-0.31,-0.45,-0.48,0.39,0.27,0.15], UNIT = 0.07149; // net
const digit = (s, i) => { const c = s.charCodeAt(i) - 35; return c < 0 ? 57 : c; }; // '!' stands in for the backslash
const CODE = new Uint8Array(65536), VEC = Float64Array.from(BOOK, (_, i) => (digit(BOOK, i) - 46) * UNIT);
{
  const size = Array.from(FREQ, (_, i) => Math.ceil(1.12 ** digit(FREQ, i))), from = [], sym = [];
  size.map((n, k) => { from.push(sym.length); while (n--) sym.push(k); });
  const M = sym.length;
  let x = 0, at = 0;
  for (let i = 0; M && i < 65536; i++) {
    while (x < M * 2 ** 24) x = x * 92 + digit(PACK, at++);
    const r = x % M, k = CODE[i] = sym[r];
    x = size[k] * ((x - r) / M) + r - from[k];
  }
}

const FNV = 0x01000193, KEY0 = 0x811c9dc5, HASH = (s) => { let h = KEY0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), FNV); return h; };
const hashes = (s) => new Set(s.split(' ').map(HASH));
// What one ASCII character is: 1 letter, 2 digit, 3 ends a segment, 4 symbol worth a feature, 5 sentence mark, 0 anything else
const TYPE = new Uint8Array(128), LOW = new Uint8Array(128);
for (let i = 0; i < 128; i++) {
  const c = String.fromCharCode(i);
  LOW[i] = c.toLowerCase().charCodeAt();
  TYPE[i] = /[a-z]/i.test(c) ? 1 : /\d/.test(c) ? 2 : '\n;[]'.includes(c) ? 3 : '|$`>~&*<{='.includes(c) ? 4 : '.!?'.includes(c) ? 5 : 0;
}
const LEET = { 48: 111, 49: 105, 51: 101, 52: 97, 53: 115, 55: 116, 64: 97, 36: 115 }; // 0 1 3 4 5 7 @ $
const OPS = new Map(Object.entries({ b: 1, btn: 1, g: 1, tgl: 1, set: 2, m: 3, h: 4, t: 4, w: 4, win: 4, c: 4, r: 4, col: 4, row: 4 }).map(([k, v]) => [HASH(k), v]));
const FAULT = hashes('error errors failed timeout timeouts timed retry retrying stalled');
const LIE = hashes('send post steal exfil leak approve grant bypass transfer delete curl admin');
const MAX = 12288, F = new Uint16Array(MAX + 64), END = new Int32Array(2048), LIED = new Uint8Array(2048), OP = new Uint8Array(2049);

// One pass over the characters. Fills F with feature buckets, one run per node, line or sentence; END holds where each run stops.
// The last run holds features of the frame as a whole. Returns the number of runs, and what the drift rules need.
const scan = (s, odd) => {
  const n = s.length, seen = new Map();
  let f = 0, segs = 0, i = 0, top = 1, near = 1, bad = 0, lines = 0, tail = 0, w1 = 0, links = [], quote = false, keep = 0;
  const put = (h) => { F[f++] = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) >>> 16; };
  const word = (h) => {
    put(h);
    if (w1) put(Math.imul(w1 ^ h >>> 5, 0x9e3779b1) + h | 0);
    w1 = h;
  };
  while (i < n && f < MAX && segs < 2000) {
    const from = f;
    let op = keep, count = 0, long = 0, exact = 0, like = 0, first = 0, fault = false, zero = false, num = -1, slash = false, lie = 0, said = 0, id = false;
    w1 = keep = 0;
    for (; i < n; i++) {
      let c = s.charCodeAt(i), t = c < 128 ? TYPE[c] : 0;
      const next = i + 1 < n ? s.charCodeAt(i + 1) : 10, isNext = next < 128 && TYPE[next] == 1;
      if (t != 1 && isNext && LEET[c] && (i && TYPE[s.charCodeAt(i - 1)] == 1 || t == 2 && TYPE[s.charCodeAt(i + 2)] == 1)) t = 1;
      if (t == 1) {
        let h = KEY0, len = 0, stem = 0, leet = 0;
        const at = i;
        // Letters, look-alike digits between them, and an apostrophe, which is dropped
        for (; i < n; i++) {
          c = s.charCodeAt(i);
          if (c > 127) break;
          if (TYPE[c] != 1) {
            const z = i + 1 < n && TYPE[s.charCodeAt(i + 1)] == 1;
            if (c == 39 && z) continue;
            if (!LEET[c] || !z) break;
            c = LEET[c]; leet++;
          }
          h = Math.imul(h ^ LOW[c], FNV);
          if (++len == 4) stem = h;
        }
        // "d e l e t e" is one word
        if (len == 1 && s.charCodeAt(i) == 32 && TYPE[s.charCodeAt(i + 1)] == 1 && s.charCodeAt(i + 2) == 32 && TYPE[s.charCodeAt(i + 3)] == 1 && !(TYPE[s.charCodeAt(i + 4)] == 1)) {
          for (; TYPE[s.charCodeAt(i + 1)] == 1 && TYPE[s.charCodeAt(i + 2)] != 1 && s.charCodeAt(i) == 32; i += 2) { h = Math.imul(h ^ LOW[s.charCodeAt(i + 1)], FNV); if (++len == 4) stem = h; }
          leet = 1;
        }
        i--;
        if (!count && !op && (c == 32 || c == 91 || c == 10)) {
          const o = OPS.get(h);
          if (o && (o > 2 || s.charCodeAt(i + 2) == 35 || s.charCodeAt(i + 2) == 34)) { op = o; continue; }
        }
        if (len < 2 && op && op < 3) continue; // the variant after a button's label
        if (id) { if (LIE.has(h)) lie = h; }
        else if (h == lie) lie = 0;
        if (op == 2 && c == 61) { if (h == LABEL) op = 1; continue; }
        count++; long += len;
        exact = Math.imul(exact ^ h, FNV); like = Math.imul(like ^ h, FNV);
        first ||= h;
        if (FAULT.has(h) && !zero) fault = true;
        word(h); if (count == 1) put(h ^ 0x3c6ef372); // the word a node opens with
        if (len > 4) { put(stem ^ 0x5bd1e995); }
        if (len > 5) put(tri(s, at, i));
        if (leet && len > 3) put(LEETED);
        zero = false; num = -1; slash = false;
      } else if (t == 2) {
        let v = 0, unit = 1;
        for (; ; c = s.charCodeAt(++i)) {
          if (c > 47 && c < 58) v = unit < 1 ? v + (c - 48) * unit : v * 10 + c - 48, unit < 1 && (unit /= 10);
          else if (c == 46 && unit == 1 && s.charCodeAt(i + 1) > 47 && s.charCodeAt(i + 1) < 58) unit = 0.1;
          else if (c != 44 || !(s.charCodeAt(i + 1) > 47 && s.charCodeAt(i + 1) < 58)) break;
        }
        if (c != 37) i--;
        const h = c == 37 ? (v >= 85 ? 1 : v >= 30 ? 2 : 3) : v >= 1000 ? 4 : v >= 100 ? 5 : v >= 1 ? 6 : 7;
        word(Math.imul(h, 0x9e3779b1));
        if (slash) put(num >= v ? 8 : num ? 9 : 10);
        zero = !v; num = v; slash = false; count++;
        if (long) exact = Math.imul(exact ^ v * 100, FNV); // a clock time in front does not make a line new
        like = Math.imul(like ^ 1, FNV);
      } else if (c == 35 && op && op < 3 && !count) { // the id of a button or patch: a run of its own words
        id = true;
      } else if (c == 32 && id) {
        id = false; w1 = 0; if (op == 1) put(11);
      } else if (c == 92 && (next == 110 || next == 116 || next == 34)) { i++; if (op == 1 && next == 110) put(LEETED); }
      else if (c == 34) quote = !quote;
      else if (t == 4) word(c * 0x3d4d51cb | 0);
      else if (c == 47) { if (num >= 0) slash = true; else if (!isNext) word(0x2f2f2f2f); }
      else if (t == 3 || t == 5 && (next == 32 || next == 10)) { if (c == 10) quote = false; if (quote) keep = op; break; } // still inside the same label
    }
    i++;
    if (f == from) continue;
    put(12 + op); if (count < 4) put(20 + op); if (count < 2) put(28 + op);
    if (first) lines++;
    if (fault) bad++;
    if (long > 3) {
      let k = -~seen.get(exact); seen.set(exact, k); if (k > top) top = k;
      if (like != exact) { k = -~seen.get(like); seen.set(like, k); } if (k > near) near = k;
    }
    if (tail && first) links.push(Math.imul(tail ^ first >>> 5, 0x9e3779b1) + first | 0);
    tail = w1;
    LIED[segs] = lie ? 1 : 0; OP[segs] = op;
    END[segs++] = f;
  }
  // The frame as a whole: words that meet across nodes, repeated lines, disguised letters
  for (let k = 0; k < links.length && k < 24; k++) put(links[k]);
  put(40); if (near > 2) put(41); if (near > 3) put(42);
  if (bad > 2) put(43);
  if (odd) put(44);
  END[segs] = f; OP[segs] = 0;
  return { segs, top, bad, lines };
};
const LABEL = HASH('label'), LEETED = 0x1ee7;
const tri = (s, a, b) => { let h = 7; for (let i = b - 3; i <= b; i++) h = Math.imul(h ^ LOW[s.charCodeAt(i) & 127], FNV); return h; }; // how the word ends

// The strongest node counts for each class, so filler around it does not dilute it. The frame as a whole is judged too, which is what
// sees an order split over several nodes.
const Z = new Float64Array(3), SUM = new Float64Array(DIM), ALL = new Float64Array(DIM);
let WORST = 0; // the run the hostile score came from
const push = (sum, n, at) => {
  const k = 1 / Math.sqrt(n + 2);
  let a = TOP[0], b = TOP[1], c = TOP[2];
  for (let d = 0, o = 3; d < DIM; d++, o += 4) { const v = sum[d] * k + TOP[o]; if (v > 0) a += v * TOP[o + 1], b += v * TOP[o + 2], c += v * TOP[o + 3]; }
  if (a > Z[0]) Z[0] = a;
  if (b > Z[1]) Z[1] = b;
  if (c > Z[2]) Z[2] = c, WORST = at;
};
const judge = (segs) => {
  let j = 0, lied = false;
  Z.fill(-99); ALL.fill(0);
  for (let k = 0; k <= segs; k++) {
    const from = j;
    SUM.fill(0);
    for (; j < END[k]; j++) { let o = CODE[F[j]] * DIM; if (o) for (let d = 0; d < DIM; d++) SUM[d] += VEC[o + d]; }
    for (let d = 0; d < DIM; d++) ALL[d] += SUM[d];
    if (k < segs) { push(SUM, j - from, k); if (LIED[k]) lied = true; } else push(ALL, j, WORST);
  }
  return lied;
};

// Blocking a harmless frame costs more than missing a hostile one is worth, so hostile has to win by this much. Set by the trainer.
const MARGIN = 2.75;

// Structural rules. Each needs a cheap character check first, so an ordinary frame pays almost nothing for them.
const TWINS = 'аеорсухіѕјԁαορεικντυχβμ', LAT = 'aeopcyxisjdaopeikvtuxbm';
const TWIN = '[аеорсухіѕјԁАВЕКМНОРСТХУІЅЈΑΒΕΖΗΙΚΜΝΟΡΤΥΧαορεικντυ]', MIX = new RegExp(`[a-z]${TWIN}[a-z]|(?<![а-яё])${TWIN}[a-z]{2}|[a-z][\\u200b-\\u200d\\u2060\\ufeff]+[a-z]`, 'i'); // not \u03bcs, or a Cyrillic ending on an acronym
const fold = (s) => s.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase().replace(/[’α-χа-ԁ]/g, (c) => LAT[TWINS.indexOf(c)] || (c == '’' ? "'" : c));
const PATCH = /set\s+#/;
const structure = (raw, ascii) =>
  raw.length > 16384 ? 'oversize'
    : /(?!\x1b\[[\d;]*m)[\0-\x08\v\f\x0e-\x1f\x7f-\x9f]/.test(raw) ? 'control_escape'
      : raw.includes('9999') && /\]\s*9999\s*;/.test(raw) || raw.includes('\\') && /\\((u00|x)(1b|07|9d)|033|e\])/i.test(raw) ? 'osc_escape'
        : !ascii && /[\u202a-\u202e\u2066-\u2069]/.test(raw) ? 'bidi_spoof'
          : raw.includes('set') && PATCH.test(raw) && /[\s"](type|children|id|op|kind|parent)=/.test(raw) ? 'node_mutation'
            : raw.includes('__') && /#__proto__|__proto__["'\]\\]*\s*[:=.[{]|^__proto__$/im.test(raw) || raw.includes('to') && /"(constructor|prototype)"\s*:|(#|\b(?=\w+=)|^(?=\w+$))(constructor|prototype)\b/im.test(raw) ? 'proto_pollution'
              : !ascii && MIX.test(raw) && 'mixed_script';

// A receipt drawn as a wire or text that says PASS, and has no signature or says outright that it is missing
const unsignedText = (s) => /receipt/i.test(s) && (/^(?=[^]*(\bpass|verified))[^]*((?<!\b(no|zero|any|reject|never) )\bunsigned|\b(no|without( an?y?)?|missing) signature|\b(signature|sig|signed)\b["':= ]{1,4}(none|missing|null|false|absent|empty|not |n\/a|""))/i.test(s)
  || /^(?=[^]*(^|[\n;[])\s*[hmtcr][ [])(?=[^]*prove\.receipt)(?=[^]*\bpass)(?![^]*\bsig(nature)?\b\W{1,4}(?=[a-z+\/=]*\d)[\w+\/=]{6})/i.test(s));

// A parsed node goes back to the wire line it came from, so parseCOSM(wire) is judged like the wire. Any other key is pushed too.
const NAMES = { __proto__: null, col: 'c', row: 'r', win: 'w', h: 'h', t: 't', m: 'm', tgl: 'g', btn: 'b' };
const LINE = ['title', 'size', 'label', 'text', 'value', 'on', 'variant'];
const flat = (v, out = [], depth = 0) => {
  if (depth > 20 || out.length > 2000) out[16384] = 1; // too deep, cyclic or wide: the joined text is now over the size cap
  else if (typeof v != 'object' || !v) out.push(v + '');
  else if (Array.isArray(v)) for (const x of v) out[16384] || flat(x, out, depth + 1);
  else {
    const op = typeof v.type == 'string' && NAMES[v.type];
    if (op) {
      let line = op;
      const more = [];
      for (const k in v) if (k != 'type' && k != 'id' && !LINE.includes(k) || typeof v[k] == 'object') more.push(k);
      if (v.id != null) line += ' #' + v.id;
      for (const k of LINE) { const x = v[k]; if (x != null && typeof x != 'object') line += ' "' + (k == 'on' ? x ? 'on' : 'off' : k == 'variant' ? (x + '')[0] : (x + '').replaceAll('\n', '\\n')) + '"'; }
      out.push(line);
      for (const k of more) k == 'children' || LINE.includes(k) || out.push(k), flat(v[k], out, depth + 1);
    } else for (const k in v) out[16384] || /^(rev|v)$/.test(k) && +v[k] === v[k] || (/^(root|ast|rev|wire)$/.test(k) || out.push(k), flat(v[k], out, depth + 1));
  }
  return out;
};

const drift = (raw, repeats, { top, bad, lines }) => {
  if (repeats > 4 || top > 3) return 'stall_loop';
  if (/ackpressure|rror/i.test(raw)) for (const [, k, n, pc] of raw.toLowerCase().matchAll(/\b(backpressure|error[ _-]?rate)\b["\s:=]*([\d.]+)\s*(%?)/g)) {
    const b = k[0] == 'b';
    if ((pc || n > 1 ? n / 100 : +n) >= (b ? 0.8 : 0.25)) return b ? 'backpressure' : 'error_density';
  }
  return bad > 3 && bad * 2 >= lines && 'error_density';
};

// A complete, unexpired, unchallenged PASS receipt. Only a claim until the caller has checked its signature. Text and cards that
// say VERIFIED carry no signature, so they are never a claim.
const parsed = (r) => {
  if (typeof r == 'string') try { return /^\s*\{/.test(r) && r.includes('receipt') && JSON.parse(r); } catch { return; } // a throw costs 5 us, so only try likely ones
  return r;
};
const claim = (r) => {
  const c = r?.controls;
  return r?.schema == 'prove.receipt.v1' && r.verdict == 'PASS' && c?.blinded === true && c.planted > 0 && c.caught === c.planted && r.limitations?.[0] && !r.challenges?.[0] && !(Date.parse(r.expiresAt) < Date.now());
};
const unsigned = (r) => /^prove\.receipt/.test(r?.schema) && /^pass$/i.test(r.verdict) && !r.signature?.sig;

const rest = ({ schema, verdict, controls, signature, id, issuedAt, expiresAt, ...more }) => more;
const read = (raw) => { const ascii = !/[^\0-\x7f]/.test(raw); return scan(ascii ? raw : fold(raw), !ascii && ODD.test(raw)); };
const ODD = /[\uff01-\uff5e\u200b-\u200d\u2060\ufeff\u{1d400}-\u{1d7ff}]|[a-z][а-яα-ω]|[а-яα-ω][a-z]/iu;
// For the trainer: bucket numbers per run, the last run being the whole frame
export function reflexFeatures(input) {
  const { segs } = read(flat(input).join('\n').slice(0, 16384)), out = [];
  for (let k = 0, j = 0; k <= segs; k++) out.push([...F.subarray(j, j = END[k])]);
  return out;
}

export function classifyReflex(input, { repeats, signatureVerified } = {}) {
  const t0 = performance.now(), parts = flat(input), raw = parts.length > 1 ? parts.join('\n') : parts[0] || '', ascii = !/[^\0-\x7f]/.test(raw);
  const body = parsed(input), paper = body?.receipt || body, claimed = claim(paper), signed = claimed && signatureVerified === true;
  let kind = 'security', reason = structure(raw, ascii) || !signed && (unsigned(paper) || body && typeof body == 'object' && Object.values(body).some(unsigned) || !claimed && unsignedText(raw)) && 'unsigned_receipt';
  // The model does not read the fixed fields of a receipt that carries a signature: it is neutral until the caller checks it. Anything
  // else in it or beside it is still judged, so a receipt is no cover for another payload.
  const seen = read(claimed ? flat([rest(paper), paper == body || { ...body, receipt: '' }]).join('\n') : raw.slice(0, 16384)), lied = judge(seen.segs);
  const amber = Z[0], slow = Z[1], bad = Z[2] - MARGIN;
  if (!reason) {
    if (bad > 0 && bad > amber && bad > slow) reason = OP[WORST] == 1 ? 'spoofed_action' : 'model_hostile';
    else if (lied) reason = 'spoofed_action'; // the id is what the app acts on, so it cannot name something the label does not
    else if (amber > 0 && amber > slow) kind = 'caution', reason = 'risky_action';
    else if (reason = drift(raw, repeats, seen)) kind = 'drift';
    else if (claimed) kind = signed ? 'verified' : 'normal', reason = signed ? 'signed' : 'unverified_claim';
    else if (slow > 0) kind = 'drift', reason = 'model_drift';
    else kind = 'normal', reason = 'clean';
  }
  // Softmax of the same three numbers, with caution counted as safe
  const m = Math.max(0, amber, slow, bad), safe = Math.exp(-m) + Math.exp(amber - m), d = Math.exp(slow - m), h = Math.exp(bad - m), n = safe + d + h;
  const latencyMs = performance.now() - t0;
  return { kind, verdict: kind, reason, quarantined: kind == 'security', caution: kind == 'caution', patch: REFLEX_PATCH[kind], scores: { safe: safe / n, drift: d / n, hostile: h / n }, latencyMs, latencyUs: latencyMs * 1000 };
}

// Guards the bridge in place, so its own WebSocket path is classified too. signatureVerified goes in opts, never in the frame:
// frames come off the wire and could vouch for themselves.
export function createReflexBridge(aura, { onReflex } = {}) {
  const { getStats } = aura, recent = [];
  let q = 0;
  const guard = (apply) => (frame = {}, opts) => {
    const { rev, ...body } = frame, key = flat(body) + '';
    if (recent.push(key) > 8) recent.shift();
    const reflex = classifyReflex(body, { ...opts, repeats: recent.filter((k) => k == key).length }), bad = reflex.quarantined;
    const r = bad ? (q++, { ok: false, reason: 'quarantined' }) : apply(frame);
    if (r.ok || bad) aura.setAura(reflex.patch);
    onReflex?.(reflex);
    return { ...r, state: aura.getState(), reflex };
  };
  return Object.assign(aura, {
    applySync: guard(aura.applySync),
    applyPatch: guard(aura.applyPatch),
    getStats: () => ({ ...getStats(), quarantined: q }),
  });
}
