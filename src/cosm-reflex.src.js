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
const DIM = 8, PACK = "`2F~aMFY8/Ye]2u[B_;U#.@XB.`P!k<)7w_9sg7DUK$w/WbVxd5STdqLy`cy>J,3%1Zs_Lxq_bibn5~T;[W,:lW*?}DQq]XX;mWbGW~}K{/R.w]>T3!PWD~^haF3D2%c<xwHzih+-cU`dM<.e|`'onS]n^wl`.`0_KD+-/?okLwZsI;coRVi9j*(/)yQ8>;3v4jXU=3hh7V'v'Q7u{t|EuOKkQJc+ZBr`))1HR4Mm?!<h8)TPM%6;Dw({';8~<X%f1S}0>TDB}&H(gS:/b~_]ihfNCjEnBFi%xBbhOejiP8^Gdm3u^KJ]MXtH+*=2uH<VYW0,8y$P.X2SG|>8GR=L|^]e2-EWp7y*5?4E%yN6@6^US|hU|$szut+jd)jN0+TE]T2TLM|UUxdwp`/$F(sy9}WDQ-bkW_%P=Vahe;iLZYX^`OU'_6C_+_w<N0GBE<QkQ]!ATMPdQ5;Kt[Nf1:oOBJW$_0p$mPtec.Lfrv=?S)-b..U=J^(3HbeSKK_>^1ca2I8NNjy6[JhMq/Et{0ALe%DuaNIa-0F_HP=Q_N6AM=GUua![$0s+Z0d2w0My>=|8'|#8;?9r6^ri+d6`}s*ZVi|LIdeSUu6}d!RFz]aE?y>hV1hwBx$gIX1AM!}AlL4C>tZVVF`_tT/{@D<b{'+`pSB]<0D<g3$cS9ao(ubUx^|wF)aEXiI,NurSeSfqI7Ky2b6z8oa~D`zNaQ,OpZA(pJMD{KOH+)BwG&?{Z#3dT4_b]@G6ORdnvjTaI?XQ<%?fY))b;?w:[3hC5}sZH'5gRk0K:PT:~JcxDTr$}ts5Lou>?1|V+S34J4V]~{1AGHW%##K)=B:J3Yy7@4F1X3][->F3qv`ggZk[eA8Kqt?>4Kc|@iLcjSE[CWXPR07a`xq`h<6=**E04IaRs]B=!Z}cM|A}:U]=jQdg^L:*[k|T)f:O0*(S<M!9Q.h`EB{kzZ'fBY@w%ZkgLe8so7*~q`CR<bx&j/S9)=p|FM3uA{M!w4~DuvNZ!ar^z!X3k(cxw&z_W76RR^D`Ow3^i.=[7<gIjr18dT.MV7:UjQG~|g7/t+3w'G5ZqHJZI}ifq`.=h<pu:%vrujbJuRkFB]^K>m1,PbP+Dlh$DgCjl`IVX9ItD=JHiCM4($F1%<SVM2]Miq:jkLW_(.62a&WB;%%7OfC!TG!d8!iem>EvAkT!/&FDS*`df@>3~aQ'lrc3,iD5^tE{j]axB?@1CwTF^9ho9YO=fjAElK;@[5>ay03sJe&:-lqB6!V1BWD'By]'PuMAZI/LW=wX}ZH2W#5.b5[R#~W2=61C);jz4PR>Ca_;B){OUYb+p&H&^k[o3'8V!:rO5k&_Hjp:L.p{t&cpIu%280Wx.3xNOepF$],PnnC:c[mj1aE|~iLs+}hDkZfLgBoOLOKK$n4_ouyW2![z0s=g,^(BY;Kv%<ZYyNKawjs]2D-gj:f?ok_',d(Te`<?|D+ExYciE3][2Y@JO)MB(@K@Y[]iw>yOA1:vei8/#XAO:4.7rTOxT~{97#Rt%)H8EXQKwpr9`XQ9yP1&S69;cBSab,K^wv)lL9jj=Da}[BzEt]&tW0%5YXcL|uqw<8s!ZN-P#;+1S,#y=r.hM2mA;+=lv>tG[8cdx*BX)K9eiS1E}+vwmBRO:?U%=+^YLFlbd,@9e>!pE1N4^C$ke7>lipT6QWGFr0Bd51'%YI0'v>CEiJ&0%c(Y:tmY^S}is&RR+,.LlrG1`=S+*-k'Iz[Fww:B@}p}(Z$ZWksS#a~]Y5Ie?'-e7uz9DY$f9D#:F{TM`sOz.t~m_[gDC3CT1wWT}<-sPJoZ&lIf!az4ZNq]uaEpLN}E%?%ij#-d,gBZnmUS#'-%9~OyQ_~0c[=3Qb`A.lT5q6CR#9#BaU{auwc*zp)xbQ9^A#.~+n~8;:N;WeiGSn}n&{6>XSg4!>`Hs3R#93Oy2ZBtYN+Vh2>;kG#0`OtiA7{.b{56K&K5,|h6+%;hpGw*4.oE/kaQ=tC|}3<M|SH>I/*-G{,XQXP>V&>(:23V81O-7/PjOperEk_(l,IRKy{~]1!=4Z^gAb*W[&;(BL?m_~U$0@Z;wcO~)AtXJNHX6&e8wE8Q[~E{^[V_M?.uu91Z]Pj_N`I-W;j4Y9mC)j:dAq*y[8O))o7jO4`~^tg_N&4hmF2K*9vy:o5A*0yJ*=w$G_J8aXvu]af/}s@pXfROp'3UH=mM`<vsvnzmTa]p^:u+O,4944>f>}OzhMYlG$%:xzf7&R.ewHN3P6x<O()/1d<(@SgX|<!sek7*~zv+<)T4,>SR6m7[j1|B5RVd+0v>m#z[Yd:[3V:D')wGT8{8HV/L6Q!|pv^t&m,kr3yfW(U^3doJKB@r_W&k=uhr/]<h;4>J%da#+QgYFX<c1)n2NAL?}^Mu~]:h[$3_j,@rkW'YNN});kzwcoex?y9l$qKcPlO/4c|Z)/PFE:ekHwSqcZXFqDx@{=_uWt/$*g8'V6WG0nxQQ#Sn[rH?lJs?[e:!6<)S`hycwN_(GgtX-:F(9^IT04?6&'2C;}&h%i1=72ae;3h3zIvsy#[@O~ZZ_LJ(3(IO<}('-*-.;E1G%S:<6;+5KS<umFKB^@`sl9kBi}wOWRC)1IbPiEm;]:;9bo>y^=7q[o]08SEUi,MSb`ppH4J=0n^#iU<~p~&n~_!5u@H>#{xu&)#EqN%MArUwgORy1y1*yw3f>Icq#7%7}lq.@Kez)&0mi.)CykeIqj6.{#.A.,:)BLpV]R=icOQA5Tro]R4{7MerW'M80PSu'q'0+d{qIk1Ehzz`'Lmsq)(OVRL8hR7hu*I!Znhy|zI{K':pEu8d?E-efB~U;{+h+r0?-+pj*kPqZ[#m`E^*~x.TyjSp{N}/RSj[ztIdGq@Ggh_|n=<8iddzOg#-&qb)u)-uurs*ZhY|l`Sc7yEqxA`#2gs!Y?@Kpc.N/Ca-l|TD@@'Jp7Fp[0]Er&n4i)}G/emd#}m2}R6NCx9<4Spz^F.-;9!EP1>c+`toIr7`3D]WV)LBb==7vq#h'4m*g%ue(YF`Fj]@oZUm:<P:BFjR5yEjSr|]!?r#<k{-}+2z@IGjEm=%RqrWqD`rG{}M#vV)*;ncylP[K,0Py$?VWewK93DGCQJ$(^|44=0nmNPNH^BZI&cSqSsoYd9(H9&jRqveUB%*`-rFev-'Lnsx02qr!P{S:$%=vc=Jse;d#FELCKFh355(thxqnmGgo)w-&[pv2xo@kf['gr<9qg>EeA8VCfx~=DWO2nSVo#k(cQTL|6)V1A[*R{Us'C+~kNk<m@+7O5$_MWeI6AuGCX[X?|r;F6Ky`bZO:BVqetC|oGp.pr_o<%#mbsEA*/qLy`wn#}T;[XFp!3A)Y`c2Mk%kZh[D+6Z)4hW_knQ.Y;`|Cza6W)=PKLh:hAbwUh[*`H2?N_-hB,Cs;DeWa5^|Fc6e;>';MNW;zN?m|'Vl(97PZdyGNC_mx)<Q6b7-|gj-%xN,+Ksy*I^div-)e=.iL+B826|xU_(XTc!nX8LhF'5[pv;8?9C>T|doFq:-(JQ8KJ'1%jAxi,`}B=_#y.5{R{kMbtH&G@-^XtpHVaTT]&_9Q0(}TW*9}w6B?9B'zWq2}rM+V@.($X`O'7]C}pILrr|6YtW(`;4ax|j~``YR6NkaYyp;%NY*oU#(9^+$p&G4Vo0K[|f??gWL%<QycCyB?q9aJ2hk-&n>TfY[:Ug2{#t?IK5G^kWwu<B[F3|Se@8~NaV4?',*z#=3lSGv@3a(}mw$Rv*gs}VeU|>GE<)wfFg53#Yf6,x>rJ,DCGKVikzz&rYwbzh$^]qH8/<Q)3+M%hT2,+Abm/KlL8;~3H>Rg5rHlPpl*nffLT1Nv1&6vp,8S4om$>X-7_pc6VO:Y)]2_GUm1vkE[rY2/OLz0Z>V7+tcO!Dbce`a8WiE8J=IhnnTiUK=<V@Zq^XI%V{lf=3F3a:5=HBL49Zbv.`Fv,=4[?1B-Zsy,6{*#C(*nZ8WD#o$_ud~(m`P/T'NSvJ8WZ&GgSX2G#*@ri[?1N~Gv1%n%L#S#CTNr>ZLAi}5uIEbkM&la?`o`N_|k]:J9+u:i6_/qqP*os$R$9:t%6Vp5`hafJl6#|BPTG7o!;{Zr|qK'e?`eXS0B=$D)}KJ%*fE?>WzlgB<w9kAVL+yQ&-UTIWcUfSIQS*3=o8hTqc|1)Le8DpYf{b3eb3+]G(gu'Oeg$/%fS=Ri46(n#0*b4S^u6d,[gFB.e$~eV^5}L$p~[uJ$5,jxZ$X9DTzpLw:>[(Q7j5d|jB_s46+St;CCTY^0M<$8}DXYNK;Ax(Js<Y{cjNs6zZOCO'C#A0z]OLZYI|ce6Oj+otY2sz+cntHUd7v3XJ(ZL1Rgb.=(zgFO|@!&`<G,pqeD>_6(NiS{>g*siZo$k2/*?A/t~D]GFNDM=.!,Djn@R;|*B`;#S;MM39c{6X]A<;@vYAh4_x{^w[y6OroyTcC0k?[wQA@<TdWrJeN@SIo^ucOl6Q(}d)Px9*PH7#ol%^FG:-f!^cz$g4XtW~%/N:~U$R`PiB!/^?uS1r_b3jOlTD@d:#{*S>?@r2hHo*/-ivy:8^ui`E[{#&,Hl=suYFMJ3f'kN&(y$[g:v!AL)U^U!EE'bA]v<'[l).5A{?v(T9#OiPsXYmyLnQGgP'rn5+w*AU<lq+5&$o6YZ$f@b:xnbs{f`PV>?wKD0]Qdo@X(D`$h6}F0PGh|v-huO#k:#y>bA2vk,Z^0U`XI6dM/rv$bPSLTRwGuDJZP?@#E4T7fK@{qNXiSX6WCxM=M.`z-Y:Z*k4djBp`UNin$.oW326NCt9U8#n0VuULff:|V_M*@5h}wI5Q9wzX.p.G9}Gz[lbp=L/O{>L.ZW'PxFpWU,DKXCCN~nlDs@PN2ZH4E?d'8XDq2~lLs:*cTnq!p]uq#Qb(p@mk(yMeMrfufqjUgRR!Vgit#Rbuslau(uo7PtN^fp3'%a/7UGAiMkD[a#_<bmW%y(DVo`Jz.o_JVql0+1==)s0fEQ;<aiJt0PIABB7pT&%WBT<'5>~A,kP,Y9X..'Cei~4P~<{=!EO$O?o]HubR_~ua'=k{uvoEFj9PT4(e%rzJq9#.uI|qI/%@~R%!q1EBfhi1hrawA@2ibe$BKHdUKrxt.jjT<5kP_D3-z$nbEP/,36#':q|N6!A*dt#P*!EL_e>U?Ah8l?_gu?%tM:pr_UUIAH1TJ%M[B&,%3tZ'uv?A<hfY|##2w/kT&a2dQ++OveEi/m?n[HA`1#$%KdFqA!%LcUt1R0'W)[3ltc8n/v_>JuD|=q4d^4col1'|*4g$2qvVa[Z*6JDK%lskVCB2KyrX~aW>./ctIicc+dx18/LGa9@.${(?gFEJ%]O)bT.P+&i97$l#lr7nurL$iuT2&]$nvbh}OCz?KUMf`5;Q2MLV8QSol><g[An*#eG'7<;JOq.A04DkJyjzp{6~jFxWA+n{$(fwu%1@,,3TQ!Lh&eE4a:3?]TjF#]eWlX-h%S#sh7]m'pW9-v}`'5sY'QH(A'Z;NM}67r^1?V/3[w=eL`Lz`*9H]65YTqr0X{3{&==VKs%SkY9V2-@.w8K,V7cGAv}}%TCQZ~eRYS'gX,/QH?AN=XJ53hkZmZq;z@)8Ela4%OdO41ZfyDH6k6-k9H##g<>LU)|Vs}$#1xATOI>E(,t%L;mm@uM`[)yH*%84H+~A3tp#*Zt5u,~%:hI%b<&u:Hdza=+7hUN*tl]~o:S=a4YAB/5MfLqWXi}:IeBD}$i{N!vWa]$V'8.CC}8<y404!i:a=q8P$7>_;DqPzIV2$cxnQ:5t^vELo4WAtDrlr:=Be:y;Q/Mi1:}ORI<n4|<=7H9;<o.4=)f?h`G[{Jix&#)|}8A8+8X20B;9D^wFo.`fC&:5o&D!~{u:SZfam=RTq<sOm<:]2sP`1-V:B;Fg?DG6|Nw/2^L%oIUoXDiIi(<$F>0#-;?)BdSet=&27tLg5Oty]C,&K]9:J.6J8TiK0q$B.$%hWa{3Xz2s144r/A=q3vjpGt3qp2d3gZXl!N?})%Zxs6p;sZOcEwxuU&o04`^1htzoylFXp.6PE0Lm=>ehfMzTuG3w*)7W:Ra7p[~U,CDhBzoEKWHL_}q6H2[BGl5l49b$Use9Ad_{:^ad>m{WD[8X{@d|2)xLNVLz>,tP9@53MmTP@[&HYAyYPT_1xr;4J+2<vM#$N/=e2eGgss8rfG5x5J!I/aIVMEg*c3/=q+R1{QO|a;7[n=4Lcm:[|9m^F%A8JH/`'@Y*ud6GgP&4:G^@$]AR&WYt{$8bvRE]W0+0dP9F9oNk8WU48&<*I3h[6*gOl#Nv2,cb||Ub7$R~}6L9dg_,)u{r[Pu%/fw9n|+bMM)9t=btMtTI5f18WJj~33EFb:`u>IAfS:q8PTtm`K92|O=zzcxy7j'e,>u@1S{EnoFy[6]lI|~nI0Dk=]la#5L'2SMh'6M~>G6E''E*ht-D)/xrR9ZGK}]nLwAB~8xf)&~1TAMje!~da)g>sQ]pp3!YBtVH@`v8d!#Q&@PuA6cZiG1i2z^rb}*-}F#o9+3}$V278/(DX2Pob%Hc8#C$`I^&;M36U`l3xV[)R4J#_Iq{xR'|tfH9Iq-CY3k2x+iV'7vQfngdhg2%$a#Jc~FM@O7g=n6nO&h)F+{a@m6lBH'4^cN-({/2d]G]xy?7^5jS)mLH%Ux&-0ON~C_V{E$9gLa<_)*]`Zr:S$UG%&MMH1y9&26'X!4X5'~*!IIqk9u0W<%}#xxF#1qs=[$P^e_wt!PyP4(2j*pxS3hW?N{<4X1^)4s61~Gl<Y,Qayb9JPo45t;Y)]QB6H2|,cUe[BxzI&9lOt$'/^6+Hy(ABL4xzf_?#VBf4lR0_?sr{]!P$X#,:.8[~fu<i'J4d$T!6ZrIt*FBF/K&H>:na~.;]=$k^z]Krq4,2:+_NUk|Vw=r/KGR[,1R(myHzWt$qoi,v1S-n6Pjl#IXqkj6!GoXa~zlqc^WOXzHhNr@';p#!>tR|G(k7jky&iw*$f7NShEkGcA3xRa-&wb=n$+g,YTMn_*|`fRq$hi^`kTSi=Rsctx1GEIinZ2OgTkcE|NC$uI>S#c(QWAqwP^dly[SGJ!zG;C/Rg(gxE=-/kkCp8ER+BbkMqw?,fvu!2U8lH1Z'=C/I,B(ik.3I0KCc_vv2g2:%PC|MtMX)('8#PcL5FHAV?7Bi8L*3Fzv@1R0Qcs)<4OpSdM{EUT1A_].k54*Q|KGY!ke]`KxU,P6H!w`m?aF$r:~@Ty2N%W@_?VL&`clFr1tCWUJw]!1{rG2*kIWH!wE2'*Aj8V?>eujcCu0QYJ6IX|Mg|Af%YM2m`nJDI+c;.JViP5TNvxAiT*]NBFynP5Pj@>;)JZ04tr)dwlQ}7:m#X5T6wnboSC7Q&hR5=b[XH>'+;X;Q{L&?&pk*}Lt_Eu3h$P(<L!LH4<,+S0;4`ShS0Z$e/f603Je[I]OZG`rxR2l}S7f@y?4'g_R+d47<&mLyJ]EKvDD4IU4)7d--r.8Tme+Pql{~E<O|upp11$FWBhTXdE.o2-KuXCw`8aZjGcR+.)L)f>xrKM0PhExr#J]!FNbB&C5VJPt~ctxRUX&n@p2ZHq0Wxpa>Kh!]]'vsPA#c?bG_SH<N'O}p4kMboe>}krrJb(:iC*q&C#c>01Vei/ih1xMRff%<~iWNYJ~G=/NEL;V-`MWK#9JMejjK_E`cC5nbN+v)/=d7'-HO2b8'jOHP(M<{0/at,h:'2F*!hy))]BL#5W&$N5Xp*d+NM9s};k)h/]qw-eoVSle=eTL+UtdIjz_=BIRE5t1dWRc:mBLk7~Xn/=@g<!hK@{^cdg'[4!M5J!x@@:'z:`8$P8=VrTRbHdj(64jR;UJ,q|*hHbaNh*6o1rXuO$,2P8X-!EC,P7Csc9r1+^f1RIKp/0FFVd~OWM(eEa3S+LXQO+[sD*ZxwuEXz?g~h`_Yi=o1uI8/VsyZ4[J[P^6fiH[bprX!Nb^jY$H`+K_$ND`[.f}mLN])=L3o~0tPUz6Kusv_PUxcS(<PUG!&!htaXZ{aKSU!OQ=Ps:=gZyQ8D%a&~u(!T5tRW45cEyRURbUq@at[c3'G6`n,w_wqnH|h~r/ta1$$`['ezW/;[@WXLE+wexltS2Yw`]YM+?AN:#%Tg$_7G+zg2@&|xLJY'`S,-UUYyJABs%eC5wYN:B0(Z2wZl@G-Svy%#7Hrmw<4_I,NwsNl.Zcsrd_#8Dku8*oH/ir$#B)>fi._}8l-UeEgUL~q6DjpTD26lovfNpwTQ*C4>qeebY&{31`whU(:R?tCkSP]+8[Vwu4yq``'U%La#VB#~llkKv/R#fF)$u@lz(i<|*BO|]t~Mv+R_mpMPLb$s8GODM#2W-(D5og0)@$=[ys{AX&p2'@z.k2[>f'L_iKFgi`F|F$C]39|~n{K]#h34(GaP:Z8TSzJj**''m5w%(T0Xsdm}P+41k38LtN4mb~,_pk)HxKD.C!<*)d_'E!E`hEs-k&m.Xg&4nJ;U#ldK#&pm2O9Ek@ORdf2C~]M,R=fBozB/7P/wAGq@Nri:fG`Tz'9l<=u@Yw!P7(v^My7}fjb'u6EqzL2#czev<Wc'{'!*(jP<pu:VZ8Pt&HASE/|BZ!;Vjp<b/UwV&:)|2h`UqcXOBqN##QPtpE5T4>Kej%1|'2&tk5UFt:8PcR1_#m1jz|yv;j|JNautW^>B(_-.Tp=,y{).$;>HZL[H9UF7!G#e?", FREQ = "~#P7)1##3N/))1#-W)#-6;TD#-V3##)))N/#EFGL87J=G))M9#C##M6/#416J##6/#:T;;1k#/7-#F<_", BOOK = "QQQQQQQQSPVRROMR_H!QTJPXC[QQWOFPOEXQVRVORSRPUJCTNeWO`LPVVRPQROOSMSSQVSLGNLQQ!GARRLRQR?GGNYTQXMQTPLYQV_RTaFJQ@[d^TRRQQPRSTGLQPSUMF!HQI^!ISBPQUNPNVPPQQOQROWMRUVSDQAXQ!IIOPNVQZPMPVQXQE!^OLTVQQYVLPTPQSSSMPIFPYUSQNULQJZYR=@XPSG!6RQSRRQRRdU]RSJPJYAAQJUXRNMIQPXRZKOSRSGOTaGPQOQV[XDPPTEQUUQRQROPT@YZQYQJEQKPQXMJSCYRQRXPIXHWQMVZQXGLQUOOVSFTQWMPPLWRQWMHP8AsQkDC6LXGQPUPVVPLQRXTO$f5P:~z8VUHQQQP[KMPQN^YPQPSPQPQRPK[QPXYLMQURRSSNSPQQPQSTQF!QUQSLFOPQSTNMPGUQTASQU71SrOTINDQQXPGIPSUQWMLIPTZPVWRPJR]QWTRHQQTPVMNLXTNRRSQZOULQRAPUVQXQZNJUUPQQRTSUWLJQRTSUWPIQYJI[NXVPWQOMUBRQWEHSHVSPYVMMJNZQ[IHKVKZPV[UQ!KRQONVQSYPPPTSVNUNPVDQPXMQOWERSMYMQUPJVHZKQSVOQ[QMQJYYY", TOP = [-1.1,-1.34,-1.3,1.11,-0.19,-5.62,-4.21,0.3,-0.07,4.77,-0.95,0.37,-4.62,-2.99,2.47,-0.31,-0.05,-0.23,0.4,0.32,3.03,-1.89,2.47,0.49,-4.17,2.75,-2.23,0.46,-5.94,1.14,-3.87,0.53,2.29,-1.09,-4.28], UNIT = 0.0954; // net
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
              : /(?:href|src|url|action)\s*[:=]\s*["']?\s*(?:javascript|vbscript|data\s*:\s*text\/html)\s*:/i.test(raw) ? 'unsafe_uri'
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
