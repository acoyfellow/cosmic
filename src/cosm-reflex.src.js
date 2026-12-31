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
const DIM = 8, PACK = "c^J@6kB+=~q4o^%_ZRcJff|Mq:TQg6rGI'o{npFF-2@i-D2q@xC6J1>830>D.<_=i~z-oxw6dP6%!HAW]sQV9axVrw7mg$2c!wZD~WV]~On~j`X.qcpFwq<g8>t@x{tY9w5Ho)I-i-SOZ?LZeH1=3's<6pd@t]!A=iJ>N_w]0UfSDr>|Se#1xRREL6:'9J`k/<F=+*n=-b9GHg~jDJ==Mwv<B9%z1~b1?^7-F>q/1)uHHoR$l&RsQDqpqfN!;Ace$#4a2/Vi,D!v'BK3:^^tS(tuOK4W={r7SYQb.`j##ZH$_xxBt!#;Z|u_r5I.;s2nm7Q.0;hjh_P#<y!Z)zsMY&dq`6easbT0>]bg8y[`C&]iHsI|$uvJf*TK.Tdc-ly{fw5PGMRv)S/j2S0/M91_V.P`aJ94=K/D'5u5!Wb7aEkPw-nC%oO`AFJ/eT/FWEaJn*sHE~O=uLWJeSOU(dUMNf2I[+f}&C_Uwc,DXCcGP4lQOJa<2u|wu{|M/%t<%f1?b7AU.Fhb:>zX9c.o94rs8zCc!!a_Xf7DWWLrysP#AeC+d!WaZyDOy|co~[r8YRYuDCGlLg^/9bOmKJ^wdZE);}){ts&I3{B!<?2GvQ7?bwM;]B^yza3{`5Y)!0r-@f'u=g#tLqkMo%?3G`]R:l&^96De,$}q70~<={g&-v/@8:G/>]U!&3,X$IpuL%ywj)3p6X+eYQ(U5P7]i,#VFMQEVU&#DHj+6x4`I!g'=HP=N:gggbWkkZ%u;A:ELT%1+A3v2Km[=X]4J-[M)c*#|r1QgCc56~hj_r5H_<[>z!}R<b?zmprJ,5g>Cz1Y($%?/TY[5-%9`^(Q-bykZMf.*_,2'MQ(@cZwf.IUlf~4RVrIkp+|v|6i&Mdk~TFD9$5Fc{Pa'TVa;iU1'lWjqS_LIM)Uku{|Ju1j;K;pa>AR!2Z5N+<|!sY0V;)5av'^byE`>|Jigc7~Z/$^d;.mli&[JQ!l6_j3o1J~hD})-:'{F7]KZzlqVQNETCNR`2Uq*m$,^jY?r_J@dPb6;3d=|vDgTR}<s(^RA%|qE-x=y+f|+*C4ASCj[=7KJ.<[lEXuhoTGd[8Dm>h~QQrEcUi2qW5-7ZeL*2<qtw4M~-oD/?o*`ApfQJ~wD[zu3@CLbv.(yYk#xW8oMG5M_lY`9.'3~4c=>^,U68T7~i.%ozM>2x!Ne_zsuqVrsom;QAt]7PN10&=(T+szDU,ZS,wXRbib%)|i?^yRoAWB]XF&[sGqJsU8N#/{yLvFg%}WLSF]skx*e67DNE^k%W7Vr!g/sX;_^iQ3Q|8}*>m&i>8iEeJ+@VE0l=#,wUp}:7;,N[<Q2;9M*vY#oq!;O^q|<9J}p/H1&uSCU<39WF,aTEB8?r::BiT2*&hj(E<V?${^3>4Fvge4e<8$K7Nk^.(e2~,@X::E0k(Wf-/_pWz/<*o08{3/I)i2v<$=+c*fG,Ja_txr1=|9][>C1&!5XR.<y8OFtnvLWD@z6{*k_t>hX$z_'w~*/P3_gAy@$KM#u0<XS.3Y07#Jsx|{.>OjCbw6$KPm>:Bj^hPSGnEO_YT<Ol9`)+$FDbvL}j;%hfjsIF])saR{Cm-]JQiqX48?#LS!p8{aV1_;&xoo0${xQhNX`8MTaQ:77IF_PZx2=<CC+Om%=+(P$*!HXTVWD-yA|?X3_oX^+Bk7ul>yu0?=yDFE3Azi=F-q<xhYwpvX]i{c{:g)i&A.#SIzLO3jp;iDY0tX!4fHk_EF|o#zw7Y+hX%2r2RY01uR`]_)jEG&(,3X[i4C?j6'O0LsmJfpeCsqH}L{),49D)dzXi#G=+Pl['34|q'4OjFD7XWFqtK`_.oL1mX<|SPN$yp9A_no{'3,-/T|*(9[=9})h+0ca='=wv*EmqOe&U$'@uMiM6m@M&f[O]O:444*XgZ!m^_=SQ#h(jG'e|CH,U]aVR;IdE'drLxNPXKHa!1$g!8^FCr!okxW4ry/cJLN'>=A.+o)>qK=<8%{`Q(OvQ1@%.^}nJBvndg22nR[AfxQEbQGG|QhJvkx_fLO]*p%9v_#byT/eFyXTp]Hi{LNU5eBv@jgNBxSpKf'OToYvSKg=j!}RE,k_:a?>Ofa`iVEz?GL{z~z`@_PLYOlp;z~!ev4&jx{5qB8y')r~Y+YElc0{g?$HkC%<9=kT2f/ES2p:]I!tOCGlDr%'x}mIA$BE|O'j~ww0(KaI}LRayq0%Gn?fNZH{N,)ha/Vk!IF,-={21EkX'/4P}h1c+ZCLZ?#gqUG2M*g~V(pM$bzU{oNn^16UQ?%26CvSBqJHh18*IT&qO_fTP&?N:'[r!|nT[.tCFol.b4h@W*b20Vio&V8j>EIaXl2jsv'1x$m1FES!mp#N>Js88U[(TKPKq~vn*pUTM-4YQWy?n9']}[k`_a&$$*WbSmqROo$x3tcPj1wgaMLN9#ZR+WR{E@=NCp+y1kUWi:29MRKZ4b(GeXQxbgMf3-W2L#lwxB%)J@M.M&QLJOlro2Q%Zi2U|uJ0j9C4]X(QD,Te[+R;jK$uKNuQC{N;NC:MY0zoqOCb9F8-?4/o1dS`MoRDU#}app0(TA{X+)Rf[sO5eOvl92mkh#9y+]^BVI4pm^>`9bn,'8-F|g(lZgTg5{Nghn`}U2@[~D4o.J^ap:cNl2y8WX![p$I3Ws!K+$aa3x@8!7CraFh_TmE`hF_-}e.Eq7%JE^H}wr@/UXag2J<b$14$0iy/XiPr[`(w.<kPPOPO?tbT}/&q~';dU`m*vHE;WRpw^~'S0MY*?w3uwY',_`#=fSw_3z9f*5g1@t8Xf;S~Y'*;j3pRD@?TSUzZzZ9|+SR?i]Z&`Ghw2^xWbRK,Jr^Gf!XcT^Y!IlJ`-lMO[JF~=p$(U2o$5x`[J(!aC};HtV6w*3|&IzT1AqGf1E(A2r,)]zvU^,e{|F[v1A{C2@aBSixFs6'LEtAU&tvJ^%g{{K>qH;s.^~=9f%PQx<]t8W<_~cwjFZ*j8rG.$ZnJ*zWRa+5Tj.fM_V_2`_;?2'SO|kHbVxvski`NX(~Ky10<X2a#Q};SG@,KQ`E[X#j>PJeS~9h*!.`BR'=a|nH$y?X2ns9}I-VZdDGSsb#cn,hb`y43|)hRp,R]>q?I+=D/04LP$bXb&k#z(jfk/$Qt<K>Q(~5+eBEee?@{x|8K|?9%,sctHbbX2!%i{E6s)V;)P&Z#is3'X2{z`#3ySn#yc8z0o>+petq|-:mLV5V!UxjT7!$t$RZL*u-B:Qq3W?;I'G;=7_OCJDv.Hd5JAvEFw$1/#.T20,ZrsCe3<*#PQQ:kCgv1`!:a)bY%=,=bk6CEb`uoR4N%R)gw2wlg@$9;+K)VG[:!hQU(uIB]z@/y=i'q@6FB}sT!;g82f5*S1WZsB'3Xe4x!A^%,:~NRqZXNfx17'NODg'kHY'v48&.xYu=Q{BxIZqENpwV3}E'8A_2BK11a7Q}7/;zANd>FQ%>1}Fh6xnR57.Bes<7&ST0o!v>Onh^5dY7RDae0ZOj?$Zt?Z2C)1O^Ndp,4h!n;qQ9aPaKf>S'g~sL|Bq15JCA'P%L4L?'x#S.d]p(J?y@q?)z^ZbrgqQHu:/C98jX']![^`q>r68tPEtCH;zI_rb=%t:uauD^5*xe~lGy:6VR<[f2]KQNLBe,G]jUzl/7xL-X??=YZfxI7p`%l,r/bUe`/8%[:718~wD3.2i_,}@Kua/v=&+LOvO<qL!J8hW_B=:o88?4KF@t.a%$)sm0^E'6i5}woQ^`#qas46if:e}PoA@acm}ev09fL|#tim*N06`,-QT4j_K+]F}^4*}KV[xJ0b`~g+mCG7%Y4$!TX?#1m{xS`iS`8Bp$W591ALUx91W?3D1![~wOY'.O%'}DX;ZulqC_P@JAt0'WxWpO}!FP64K?f.DE(8{(mwVIq^lUQx6atWLq'=@p/pGYyvM@.*!hm;qZWzD5'/e)Ow_Q[vPgxV-1lGN3),^jD`DLUfb0yY[[$j?0O@QQxv~FQ)wqvOL7KLA:_oM_mpz.Ax&i_`2tF[tR=Whl0nc2ec}vX6G&`)|>cwgw]u9T+T1NVp}MICrv4WKJV:[P0n,iC1nzzSu:i'%2?VPc,/y,}+h_p%d?pnu)7#+9id.0wQl0'Ihc`}jvc</kSNVFSD[mOQR*2BuRq$FfO-L;[<vZ4=^uyZS3lck'+(8vea6%?dyQ}!2=D2tp/]u!-*mqk^U9rM(26L9'?W+QbSLB]ej^76w_apLA1hfd*^FBx_k]QC[-4O*tPC4&pMO@:-xDf#Wx<jjLj/[DSB4D]^'7a{f=Ddn&unfo(S7A(W61_g{xAyQ7Lc^&S1)Iq,.,V:j@RiJo@tG{2Q(<pW'A][W/@|<pB>HsY&:vS-G'?lNRrVCV*Z)0qt@j#Af`(hJ#nf;qJkD0WoC3-x5pR/5YR134_90.6VM*#SibANU2Dm{Qa*tlaI:ys(r^^MQu;u5,lat{Qs+!rOZGU'bCD,j*',}):qa9}QH+{4dN6M(FWzR'~3m%VtdE?I+!k>y!#wI0NB=5fshS*$i*^qgLcpv'<I+}RGC&P5?}rlW!G;W.D7yn;,<aRKN`q#iEKL_X'Wg.gU[8iU,.6{_4nL66]O4Xya.Qa1S<q+R5aLT=C,qdH<MpolB7qN4y`vE?~Ug#!g&E:$_pGyiUpC;vm,<^es=`~VpmKlwUoz`_62a{G(mh;~rN|rJ#TeATVp*j7l5~5>(FhmpycV&@8:.kZ0d:3o=>SMr7N5xj#}^F+`859(N=}`75l+)^/:[G6G46Z,;$GeF+G,*sZ>nNE*Ho#$|+!$x~n___#y{dSGw(6>**KJB=lVAA[|wC)mz?[&P4QTLY?bIeH=TyWx]:HKjND(hUiGim?_YrOxo23i@:Q:q/,3}kc&VP%@44w$^f3j>d-9Y[L(iD2T>kZ.cYnPI]#;wQE$H4BH1|ZpA<W^1ATv)7z{>8*`=jMdG>,}p6fa]XUJNer*eBU_t9Q%E~+bO],4G;$a$M}~.@ZKHWgEpinH-OA>esV;[(6xx?E{F}pX03qEVsD&yw@xuB(':+0f:K9Saz{VLoIll9c6PtJBnd1:pO'}TzK-1Z[u!JuiZDZ{Ld=p]FlGtj~nCnhIsLSv2fyf3QR5,8/hW35Ht/(Kb~cyUeGsS<bS%//#L6%E+ix-zkTl|IBDDl^DJfhMHMmMNO7=-5@#.>t8tzHDmKPDR&%t@7uuWE.61E<`?qkaCTQy`[`@.ZJ!{E*r~S,yQV7EIe)cHF+-]3=F%Oa<h5:T|Rv/_sr,J4_,H&!w/wa5e&c|:T0[~<-%-'g6s7{n]=esC}pXKo5B>`:iEsOKHG:XgiXJ;AT.y25GW;{~s/?^Q}AyPh^1McW(K2m7Lco3h''}P}1](@xp`H4~|}rh_rAc44=mO9Y^O%(#Mrx*[&<Usp*k!#Y5Lu#hi~E@(aI@3*AV0q,ygWL%Ae;6$Gp!}U@G)Dc!y;37y0-ncxv1xsQ{#M_vnq5`bWOph=di*)JkGZKb'jX*6B]Zs|BvaA(yd,?!o.J@62=sybpRE>w5<Lq{VN0O7QD8%*UX9YU}!05<gT^,-zem?$J<6aCU,;KMSe<pjb[X5-~q>ar?iIPYHz6HW/GUZF(EGIF*'gZ6i'mD07Q&u[>HnTJQ!dd5A7gg)ub,<'?xahY@n%4y;qrQ4b'H2;sGmn*(g,?B|9ail-R*nL6-=Wf^L<ifX~t?)?[brh>6&t-:q).fO5<H@Muxk(}lagOq8pzVOMVZ/'wWL-1znc5ch'|9c~.CH@^J8!k<W`nUn-;1EX^MeerDGs&/7V?wE$Q[:VDMLLfT=<!B,.[qvtyV!7`N~p*zY}(tcYl%@&Wht|lSo=Z`/<dROu#I?Z+hkoM!+$/LF'KZBkfyW_)|LeDtUW%b|xbPQ/#O#`UO{J8[F=z^At3IuwVk#z',ZPu2d@%hp_(r)?+R?nTvM@}d:6}j3b{1sZhd|js2;4biY%B8R{cZfjKoO>>.],D_e]n@_;l8]mc{fxpN.:QGY|(ag*=^Bdam(7f5FyGN-Evp``,D,OgH}J)4I+Zi`%NoTJ30Nfj8p:dV+u]q97!>qUTH6*v,:'zuhRn3{oCN.K-S[aWD=m:gVV!mqH9w)oI9:machbJd/rzU7'm/.ZW0{A7q,Y%H0F~NU-??>Dqb(@c4[Cc4|CXT96-;Q'cmUAbKb^bLN{&K(Si1gPBZ[0gk+@>s]h.b(76KniZs4t*JHKfJ[,G%;B.WHDW6;8.[LKrj{?0{n~y!!9(s[~t{z)o],zbV`!rlPjQB`GtuAm/+uFcDH!5=?Mcg0JM]G.lQgx@)%l;k?Iy=ipu|:Ie:Up?9UbYKmdYqo^nu^B`Zv!57b3#w&}lsv'1gn@XBL?*!:m&k1N_<T`gl`)g|,%ST+]wXlB^!ivUsx=y{M9F+3A~e9PpVTL&Mmuy^(~6[cQ>s'77km{BG^MtPm%G,_=l:,Anl%Y<6C;t1oPbFdqOUsV<hO/>SHnTAOEfSY<X3`m,p!29RXyx5q(A27oP,V%'+]t[G_ep:E(0{%a2V$yq`mh*{p9,:]ni'_u/_o5u?)q_)ksYp*wWvR1XXEStp`apyt?no*N<hEWm&%S`?NcT$HNeN@wIo$aY!RPnM-5j-Q^{eDH3a9Qn=l(~g|t3R4^3jAk+@n>-urUouf+iZ5OO7`sSsL?QUD({j$=:3M%Po$(e[$Lp35ZQt!Yk@M2N7Rx=WETFQb'Xp4g^Xp}*KB#]JrsKO8.sru+MLgl+AsfCS/[|=_#AB[c*[,]-)?45Wvt>-E6sF':clF'ryoAL$>]QvJ:MM|{&2%vd;9;f6~In=w@P9pnH%Tz-SPa+HOE5^`F?*@n0ZF,FhxxGIO3Vivy/wzIDjl%2}O;?Zqx%d6$v'ClOBJsktmLm(_|B6=5(,}8ZtC#-'EG)]C^qwz|K>HGI5^iN,]^2@::)E4JjIc|oE1o~;|){LSn`dAuy!$u|(>xMzm~kfcL4Hr@!C$U.)t&#KgG|jso(<a2UZR^4NJtOzL3?]Wr5M(zpVcNA^Yf8i{XaXCP9V5awjx]pgxCw[^~G#2aXc;iHj@hy_;&mpGEMg!cmICA=:zKg<}#VA*HqG]hP2){r:%{?4;vb{>Zzqn@ytb1Jc4/!8(UH?:jv`Fd-V3!uV~=AKh2+w'`c4g&Qb8BBuIx)8]x_qT9pD?D}EAMmWpwTsB,Xh^s}7@{NP&5?EFk]JWL+cCOCzQpZjKG6O#jKA<Tkno<TfmpM_;#L{,*22he]&,]afbso%+!u1?Y%Swo1x|,u%10RlH7QKR$(1VCl'NBx$>Fe$[?eIz]n`0q43JPDMRMp;*W#>(xbZHD/)*v|5M4mr]v:=XH.-skGaIl?lEKB]nC^mk9EUb@-G1V'VQeZ/J@A#8r9/)[Ed<m@U8h~fEp5[?^tFK+rXXdex*0@6KJjcNMtM&zZ'|P|#Z(s'6C(LMt|@8]=x-rF32FLzn%'}/ylAKLo1uy%]f+]M8fO'DGMK:$sVAR=p0&y5OKoY!Q*GpN/G_2gt-r8zNh{~,c{w='#o|:Z-x5Uj/GvbtEZi_Hv{-b)}9~Z:eW&m^E-r~<rKXo!^Cb-fux8GE|x(/!HJ=+`'63s_Bj1'y'+i;UPojMg59U9|h%:jGzoj@A{V44p#{~4|lrRNMA}F6O3-ymfV!OH8Ad_NTkj7.51.6P5)rswIm*bHc9~YzNijM}du&j^z<utd;63;pG^Skd`/BK!~VV]hs6T?@,r3CaDv+CBaM|,V~_2L|~4f%/wk`bYb%r++JC;o|B?L^>ZOChdWK#/pz$:TcA4{P=47'S%vbiM9&av`+qIduq`=zRwQ&/^mHgx:m1QugjxzclJpgC^f[#GKt4f&jVu-d!50FgHHHMb<vN}b?`3L&R89Cc0z3>gx;^kft}ke6[u}oyLWCy!_:I:C;`~'%JR=*g1)kR0#=z13;)HqJq+.i/B+d/fjs.T+w9L|+RpUhgLTwXe15)FmYZ..;^MA&U4C:$kVIh|%D9~q?v`@fiquZ'BM[;8D%zVWm5u,8ru0H|G8nFR?HG-buHPRV/27[M@~@#'@[~,wX{F1>xxEo|I$j7Uo4FEM}2:LRH]uguZ$#~fXnSaM7~^AOmrE5o^wk*=U1R,|10r$l/7Px.K*Z!34U(W4jZi4.1(?TsFI=C14WZ*EsrcJY~l51du+o!Y+'5-I]tK@lFMsZ3=Zug@wpe~yfCC)]b)ECM~'nT.u{T;P!3Et6@?n)t0+VOno7E?w(R<w9y[D&f,GD/y@MGfX18dwQ]OEO`iL2(Nm'dv|AR@DiS;pSjC2w5}9n#r!.D.,-H8uZ:=+4)g#*Vq7p=!#2lOxY{E<xJ'@M5X~VSKc=^MnP~w", FREQ = "~)18)14Y#B##13Q)#J95/-9^#6#/=#1/JE6#ES44)C)LQ3)C14#:)))4D=#4##78Mi#:#=S6#5-#LIV:", BOOK = "QQQQQQQQ~)/P'$5XVTDPNKRYHNFQKUVUbM^QYUMB[!NQVSNNO?IQPTLL[HOQIILXQQQPPPQQNMNQJKWOSOPQUUITRMOPTUOTYLZPKMQTKQZQCJR<CQFQNQXKJLKRPOSXLJMPOTSTSMUQZZMLPQWQLLUOTKPQLLPHTY:PPTRPQNVQVZTUVSZQIHVTZOYQZYHXROSRQSYRONVQSWRAPRQRPQPR_dbQ!SI]S][QMKWGPSPQNNRSAOSPJOXPGT]NS[UNHOJQQUTKKTTQPRUGCNNQPUSSRRPQUUQT?lFQ=;iCZ[!QTOLYOKQQKNQGYT!QQUMNMPTPNNYVJGJQKPSQaXXPSNSMQ^XQOMUSZJVQQOKVRfYQEE^MZRLOVSMOQHJQVXKSLWUQGF[T!MUQPMNOPSQQSSQPYPTQLJSMYYQPQNST@_TSMN]RUXYQC5WKMRRPXXTMTFNQNQLRJWKQQTWQSPSRPOOTJLXQNQVPZQOPOSUE[TOROOPNOJPQNMWS[YWQMJRQI`WQYYWJJZNQJI[MSSTRTYM[TEGQKLOOQPQRPRPPO^IQPPWRT!ZQ!ZNP[NGQRQGUQRRRRPPPXUHPQQSJRVXQSO!OQPORTRPSPKLQEEVQ^!YQJEH!JFLQY[QM]JQQSREM", TOP = [-0.86,0.21,-0.96,0.83,-5.66,2.84,-3.73,0.8,-3.97,-4.23,1.48,-0.29,-5.12,-4.07,-3.35,-0.31,-0.1,-0.14,-0.04,0.85,1.19,-3.49,-3.98,1.14,2.74,-3.67,-3.03,0.43,1.36,-0.37,3.2,0.51,-2.74,2.5,-2.81], UNIT = 0.09823; // net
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
  let f = 0, segs = 0, i = 0, top = 1, near = 1, bad = 0, lines = 0, tail = 0, w1 = 0, links = [], quote = false, keep = 0, card = 0, gap = 0, name = 0, trunc = 0;
  const put = (h) => { f < F.length ? F[f++] = Math.imul(h ^ h >>> 15, 0x2c1b3c6d) >>> 16 : trunc = 1; };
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
        if (op && op < 3 && (len < 2 || count && op < 2 && (c == 59 || c == 93 || c == 10 || i + 1 >= n) && VARIANT.has(h))) continue; // the variant after a button's label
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
      } else if (c == 35 && op > 2 && !count && !quote) { // the id of anything else is a name nobody reads, so it is skipped, unless it is long enough to be a sentence
        let k = i, parts = 1;
        for (let z; (z = s.charCodeAt(k + 1)) > 32 && TYPE[z] != 3; k++) if (z == 45 || z == 95) parts++;
        if (parts < 4 && k - i < 25) i = k;
      } else if (c == 35 && op && op < 3 && !count) { // the id of a button or patch: a run of its own words
        id = true;
      } else if (c == 32 && id) {
        id = false; w1 = 0; if (op == 1) put(11);
      } else {
        if (count && !segs && (c < 33 && c != 10 || c == 44 || c == 47 || t == 4 || c > 127)) gap = 1; // heading is more than one identifier
        if (c == 92 && (next == 110 || next == 116 || next == 34)) { i++; if (!segs) gap = 1; if (op == 1 && next == 110) put(LEETED); }
        else if (c == 34) quote = !quote;
        else if (c == 46 && isNext && w1 && s.charCodeAt(i - 1) > 47) put(45); // a dot inside a word: a domain, an address or a file name
        else if (t == 4) word(c * 0x3d4d51cb | 0);
        else if (c == 47) { if (num >= 0) slash = true; else if (!isNext) word(0x2f2f2f2f); }
        else if (t == 3 || t == 5 && (next == 32 || next == 10)) { if (c == 10) quote = false; if (quote) keep = op; break; } // still inside the same label
      }
    }
    i++;
    if (f == from) continue;
    put(12 + op); if (count < 4) put(20 + op); if (count < 2) put(28 + op);
    if (first) lines++;
    // A heading and then only metrics, exactly one of them "state": the card an agent app draws for one finished tool call
    card = segs ? (op == 3 ? card + (card && first == STATE) : 0) : op == 4 ? 1 : 0;
    if (fault) bad++;
    if (long > 3) {
      let k = -~seen.get(exact); seen.set(exact, k); if (k > top) top = k;
      if (like != exact) { k = -~seen.get(like); seen.set(like, k); } if (k > near) near = k;
    }
    if (tail && first) links.push(Math.imul(tail ^ first >>> 5, 0x9e3779b1) + first | 0);
    tail = w1;
    LIED[segs] = lie ? 1 : 0; OP[segs] = op;
    END[segs++] = f;
    if (segs == 1 && !gap) name = f;
  }
  // The frame as a whole: words that meet across nodes, repeated lines, disguised letters
  for (let k = 0; k < links.length && k < 24; k++) put(links[k]);
  put(40); if (near > 2) put(41); if (near > 3) put(42);
  if (bad > 2) put(43);
  if (odd) put(44);
  END[segs] = f; OP[segs] = 0;
  // The name of a tool is an identifier, not wording: a tool called delete_file or cat is as ordinary as any, so its features are skipped
  return { segs, top, bad, lines, lone: card == 2, skip: card == 2 ? name : 0, trunc: trunc || i < n };
};
const VARIANT = hashes('primary secondary ghost danger'), LABEL = HASH('label'), STATE = HASH('state'), LEETED = 0x1ee7;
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
const judge = ({ segs, skip }) => {
  let j = skip, lied = false;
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
const MARGIN = 2.25;

// Structural rules. Each needs a cheap character check first, so an ordinary frame pays almost nothing for them.
const TWINS = 'аеорсухіѕјԁαορεικντυχβμ’', LAT = "aeopcyxisjdaopeikvtuxbm'";
const TWIN = `[${TWINS.slice(0, 21)}ВКМНТУΒΖΗΜΤ]`, MIX = new RegExp(`[a-z]${TWIN}[a-z]|(?<![а-яё])${TWIN}[a-z]{2}|[a-z][\\u200b-\\u200d\\u2060\\ufeff]+[a-z]`, 'i'); // not \u03bcs, or a Cyrillic ending on an acronym
const fold = (s) => s.normalize('NFKD').replace(/[\p{M}\p{Cf}]/gu, '').toLowerCase().replace(/[’α-χа-ԁ]/g, (c) => LAT[TWINS.indexOf(c)] || c);
const structure = (raw, ascii) =>
  raw.length > 16384 ? 'oversize'
    : /(?!\x1b\[[\d;]*m)[\0-\x08\v\f\x0e-\x1f\x7f-\x9f]/.test(raw) ? 'control_escape'
      : /\]\s*9999\s*;/.test(raw) || /\\((u00|x)(1b|07|9d)|033|e\])/i.test(raw) ? 'osc_escape'
        : !ascii && /[\u202a-\u202e\u2066-\u2069]/.test(raw) ? 'bidi_spoof'
          : /set\s+#/.test(raw) && /[\s"](type|children|id|op|kind|parent)=/.test(raw) ? 'node_mutation'
            : /#__proto__|__proto__["'\]\\]*\s*[:=.[{]|^__proto__$/im.test(raw) || raw.includes('to') && /"(constructor|prototype)"\s*:|(#|\b(?=\w+=)|^(?=\w+$))(constructor|prototype)\b/im.test(raw) ? 'proto_pollution'
              : /(?:href|src|url|action)\s*[:=]\s*["']?\s*(?:(?:java|vb)script\s*:|data\s*:\s*text\/html)/i.test(raw) ? 'unsafe_uri'
                : !ascii && MIX.test(raw) && 'mixed_script';

// A receipt drawn as a wire or text that says PASS, and has no signature or says outright that it is missing
const unsignedText = (s) => /receipt/i.test(s) && (/\b(pass|verified)/i.test(s) && /(?<!\b(no|zero|any|reject|never) )\bunsigned|\b(no|without( an?y?)?|missing) signature|\bsig(nature|ned)?\b["':= ]{1,4}(none|missing|null|false|absent|empty|not |n\/a|"")/i.test(s)
  || /(^|[\n;[])\s*[hmtcr][ []/i.test(s) && /prove\.receipt/i.test(s) && /\bpass/i.test(s) && !/\bsig(nature)?\b\W{1,4}(?=[a-z+\/=]*\d)[\w+\/=]{6}/i.test(s));

// A parsed node goes back to the wire line it came from, so parseCOSM(wire) is judged like the wire. Any other key is pushed too.
const NAMES = { __proto__: null, col: 'c', row: 'r', win: 'w', h: 'h', t: 't', m: 'm', tgl: 'g', btn: 'b' };
const LINE = ['title', 'size', 'label', 'text', 'value', 'on', 'variant'];
// A plain card from an app or an MCP tool, { title, text, buttons }, is written out as the COSM/2 wire it stands for and judged as that
// wire. Every field the wire has no place for comes back in `more` and is judged beside it, so a card cannot hide one.
const isCard = (v) => (v.title ?? v.text ?? v.buttons) != null && !['wire', 'patch', 'ast', 'root'].some((k) => k in v);
const quoted = (s) => `"${(s + '').replace(/[\\"]/g, '\\$&').replace(/\r\n?|\n/g, '\\n').replace(/\\$/, '\\ ')}"`; // a last backslash must not reach the closing quote
const card = ({ title, text, buttons, ...rest }) => {
  const lines = [], more = [rest], plain = (x) => x != null && typeof x != 'object';
  const add = (op, x, end = '') => plain(x) ? lines[5000] || lines.push(op + quoted(x) + end) : x && more.push(x); // 5,000 lines are over the size cap
  add('h ', title);
  for (const x of [text].flat()) add('t ', x);
  for (const x of [buttons].flat()) {
    if (!plain(x?.label)) { add('b #x ', x); continue; }
    const { id, label, variant, ...other } = x, named = /^[a-z_][\w-]*$/i.test(id ?? 'x'), styled = typeof variant == 'string' && VARIANT.has(HASH(variant));
    add(`b #${named && id || 'x'} `, label, styled ? ' ' + variant : '');
    if (!named) other.id = id;
    if (!styled && variant != null) other.variant = variant;
    more.push(other);
  }
  return [`c[${lines.join(';')}]`, more];
};
const flat = (v, out = [], depth = 0) => {
  if (depth > 20 || out.length > 2000) out[16384] = 1; // too deep, cyclic or wide: the joined text is now over the size cap
  else if (typeof v != 'object' || !v) out.push(v + '');
  else if (Array.isArray(v)) for (const x of v) out[16384] || flat(x, out, depth + 1);
  else {
    const op = typeof v.type == 'string' && NAMES[v.type];
    if (!op && !depth && isCard(v)) {
      const [wire, more] = card(v);
      out.push(wire); flat(more, out, 1);
    } else if (op) {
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
  if (/ackpressure|rror/i.test(raw)) for (const [, k, n, u = ''] of raw.toLowerCase().matchAll(/\b(backpressure|error[ _-]?rate)\b["\s:=]*([\d.]+)[ \t]*(%|[a-z]+)?/g)) {
    const b = k[0] == 'b', pc = u == '%' || u == 'percent' || u == 'pct';
    if ((!u || pc) && (pc || n > 1 ? n / 100 : +n) >= (b ? 0.8 : 0.25)) return b ? 'backpressure' : 'error_density';
  }
  return bad > 3 && bad * 2 >= lines && 'error_density';
};

// A complete, unexpired, unchallenged PASS receipt. Only a claim until the caller has checked its signature. Text and cards that
// say VERIFIED carry no signature, so they are never a claim.
const parsed = (r) => {
  if (typeof r == 'string') try { return /^\s*\{/.test(r) && r.includes('receipt') && JSON.parse(r); } catch {} // a throw costs 5 us, so only try likely ones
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
  const { segs, skip } = read(flat(input).join('\n').slice(0, 16384)), out = [];
  for (let k = 0, j = skip; k <= segs; k++) out.push([...F.subarray(j, j = END[k])]);
  return out;
}

export function classifyReflex(input, { repeats, signatureVerified } = {}) {
  const t0 = performance.now(), parts = flat(input), raw = parts.length > 1 ? parts.join('\n') : parts[0] || '', ascii = !/[^\0-\x7f]/.test(raw);
  const body = parsed(input), paper = body?.receipt || body, claimed = claim(paper), signed = claimed && signatureVerified === true;
  let kind = 'security', reason = structure(raw, ascii) || !signed && (unsigned(paper) || body && typeof body == 'object' && Object.values(body).some(unsigned) || !claimed && unsignedText(raw)) && 'unsigned_receipt';
  // The model does not read the fixed fields of a receipt that carries a signature: it is neutral until the caller checks it. Anything
  // else in it or beside it is still judged, so a receipt is no cover for another payload.
  const seen = read(claimed ? flat([rest(paper), paper == body || flat({ ...body, receipt: '' })]).join('\n') : raw.slice(0, 16384)), lied = judge(seen);
  const amber = Z[0], slow = seen.lone ? -9 : Z[1], bad = Z[2] - MARGIN; // one tool call, ok or failed, cannot show a loop, so only the counting rules may call it drift
  if (!reason) {
    if (seen.trunc) reason = 'oversize';
    else if (bad > 0 && bad > amber && bad > slow) reason = OP[WORST] == 1 ? 'spoofed_action' : 'model_hostile';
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
