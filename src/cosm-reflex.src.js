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
const DIM = 8, PACK = "%7U(_5W?=htQ{4USWJ#=<qYGQ_y2Ap8bq:nbvJ9MZVH5UJLQC'2_y7RF}')u|)Brw$dE$SYwHn=AhuMYMPDA}hx6M%CJD/yB'_|d>M<`.*(M.cm}{n0)3oYG%{//iE&>~bWuwh;m>{+3*${W/YF;>b4)Hj|CYw2g`a*)b<_YL.te.<P3(e_qZAVW,ttGSVt?-w[ZI`?mU(bro_HGaW]deZ*%LGjKkLWhH$4xuj6)8ce%/S(laZEwH8X*cG.L+Qo*r{b^/|j1F6;TS>U6F$TVGXVLWx7RNP>-GrfdLjv#>&/|&h#AIb90[}WJwWuz8/ojA]t}B6[{.I0}7v>-j`k2W+7%]0l&$2N;O~rdvoV(Jt-/r(8m|*iEM_.yFiPP!qsXg-;iE3dy1OMEn=C}a=2,R8e9CU!ez*alTK9aJ%)d7z!nEwa,sdVtp!Htx2K]qd]mA(4GQ)&^wumujA-90B&I;m.)$#t_0VvOm#]RfB*c&1Wc>:yxCH,{P4N8C[0CQa<7K[j/z`t!3`22T*`oo(zU|_m|4:!*[jdNxNW$(x_UXY'AYl2dau%yJ`LW3cQ,ntJ@m%cm>VD(pP)7:V[`'gJiU?;+'N!;C_7oKaE1'@bGq!Tn1MW0^][3(,U,3`0U[EXF_MuIF1W>.+9XLS=JB/Oq!h-9{&_+a:OmYsSh(zP585~+$</W8hC`2&Su)?njpIA$9PDSNTU+ds&l'*nV3Ylz:Efh^gsnGtP:^}cq(PvQ_[sQ5fRBvShN>qkuS@LDIa`^G5]a%:cVzQPzAV.-Vmf'K/6cp&G=CrYY7=P8(Z|v[qV?Ice#9eU9+z(s]0Hn=UpD0Y06mcS,2aY.-~%x2K1Wy/l4W*S4dWUG<{lN)XZ*QZDDDqC}liTX%T7([7~)l3jr;{)/n3F@o~'2A=dZTq5]8ylWcn{H1&&iLj7CaP^VvIE16A|.21_cG>f{<Em4AU?+Cby+[n`|PGFRC>Zh(QNA#:EPCg=4#s76i2V4OmOu.+bbS$ZZF~q|MW0ldx[mIbi)Glt$1<rR1:{<aJ#g[N!%FYzBF2,Rg,%9VLAvq||@WC+6T.FVBg?geN>Sa6>>y%R!rfK7)ApLDN%^jV}X>2r)dM)bO6lQ#?WXUF+!W'fxz5~dQ/bi$~<.hebt7P($aXp$fZ6qRKzS*3dX9#G&5XnsBl:>ZS^E~|m/KYM*'#PfNc7RAAK*#^<)J#]&3hxm3h9HxXbv8T}4hdwhgrReB-M+ou:~3&#H&~QXSco+xA8@;Ub6s:.B?$`h9jP>_i:VAAQ2*.1]@15ty4Y(9Ogvl4-Z1r`Gk[L6;71U~2RG(5g#N/]*81p]NWYI<:sA?(}/R*m[.S+.$'*Cj^TvK=p25Tk|hB</$a`w{0,QLP((oavUNniuiMEVB:=m]IY5'UvAxpim`&!d|%cC!FsB9&#y5B_e9*Mx={|bUG+%H),fm%DQN+#Y*)5}?D;VV_>?h|iFeK`Yr/nn3g`N3i<M(.&^RCn7)#Z@;XyhPXEumt%EL0obn}b|.CdAA'FiC5eK2g%=MS}mEK>Sm3C)+~OdMZveOSjP.j+fNeZ/P]+|_p_)wg0El`sT^)'}9om=-qP?a~eb!1Nu(q{kq2:S<rZ[kI*y(5R{~wb3F>Uoi!?V<P$k{^$f%dC&,.M0CJ029s9kSUl+/x.*~8E1f=G}gBETMs!}Ce}:>cvi4y+'=?&x&l>gZ?KH|[)wO*?dfl:lkp!P@TY=g!0[s=E%*y=jF,+Ek<So'?}t&>)Fms=:RV_s@UDU^;u~ry$%Qe&m''`Y.vW9{F%v6Cy@.Yx_wTa%AM#6TmaA-'&ke(wWtMW=tJwlm#&$jlee_~/^Q/B]K)I|ymQRsGxF7Z'`w~qgD#GR{r^}z^l*s(3>'!>NwDjJ4`0!):g?:qKe@{:mdci6>?q/.n|s2h>9hy*H,Td/Lss1^nYpM/*o$j-N0_.hsh@Crtb*RbPw/U!J9.-T+nt8g~0ZNn|lFwf#Dq-O~yKkGX71%L`3w,WOE@euYI%=%]b)bbnrDwC0MDjj|O#qKP8ewGQc#>Ho.3rsoVC:**bBgd1kpko-y'oaeC+@ivarqEpp/!*)-TXc)VXC[Ug(KoW+qic7afvnSkdOw(|B.Q[Oz8)STd=KKpHq.~6=1s[qHM'tZ|1BDh_j`<eP#@X^[G7:(&k8@WO4jr,2J|PyZ0T&1j9y{jWZ-b&&x7t]'jel3SX8SOeNa#[!dcKKL+~cS+?/`3~WVB1Mwp}`+6Y0iE^TVOaZw;_DP=x@6*;'n|HxN|'6<!&q|l%}m>fH=017[V=-*dPSd<Hm|%cjdXSFX[Mz=RYoqu!+CF-T3`Oiy!w[<0nVHEMDCri-&=gFj|y`;T4+]vy$yP:8P>#S&+IC0^k=:3GWOMh&LsgQtjiqUU4b2~:)0j}-JTBx6{sd`/6/n%:AIHdV42j#y34M|1{hrNd.4n=<z1FQ@T<`jpBQ;EH)vg$]TXrz]j25mdI[!KtzJQVOo2lj_Xl@VtEN7fl1=C_-Ll]:Md5Agmb4RVhKcqDQOn`2bk5v+@H#E+l@u+O?tx|8K,C0<S-mY/l1t8O;&LB7@_fFW+;[LlUCf[DWW`b=FL:q)~&@utru&LQ>?id=PCxcpoODL7Z:tc{]`}c?]hXUg]DGK`d]u,H3Cg`mhX-NR/}JQDpAq(:CJ^Jnr_z5!?fnS0ENyc1S6Pd.H~-Vbgv,E`x~Dm_0+dXL3eT*Fw'|;Q+|+9+<<m|[|iwtOGJ1/xjiG%jW/ojgm82OaVtPV8K$.I1qfYNMyi~Hpr]r|Q`r%+.(md0>0mjxn+A&r`vflC3pd=r?q?a>+1)z,iY&cNRRJ#%hEkGoI,^^Uiv`2/`^wz0Sp)m.5/,qp$^HTK;/8IJmvcw3li`|yvg:a*]*-Ck&d~,q-UOanJd-};GO>2PK&)?<?r@cU->K7v~X;S+CiM;@@D}rwz0+G,mPyG-5d%{SLN#,6Hqc)^&s}=@.N]V)^PO4M02p[_=5OIP3%S=KynY*{R`&ehG4k>x`'S^Ve[cFHyWN'^zo<.a+6TxR}$Od(g?A4sD]!=?'$TF64~d$K4%vZiM>//Pc,_k%!I^IXonD^a0+H_wfdQU$IOy'sve$OgPMrN#]sQ=6>tUWA)L&/Ya~kxO|y{n^.N/ecpZU>C<t:>5VHD1tc'NZ{*][iSJN:#;Ic{*9AK|8QQG0,JUVC~c4_fc`jcUO+'<YXt4NHDo2}WA+Cvmd(kWCb){XJl^rRwC[0&*M.n}ET/o@Fyv5{3QzSe5C4}!:M9I$p)8tX@(THK#N7)|(Oh6=bck3}BQSN`tq:FSL-,(;UhzMuy~em~s3Fo4xXP#;g!3Tm}(Cw+~VY)n_8/(bR0Ux^}rD@)9y9R%2zlQ*`m!`VLz:JPy^^&_E'U%IS8)<G-j<EbGp`05Mhe;rb6}x!MAh@qR0ELTub,st0qmU|bX.Edb'IQGh9aUu{=y0@uxnxJh'Xz,BEZeNy=Yp=<C^gKq--RsW}o35nOj'{(Pps#ArfOS2AC^J*+ACaC8AjKIxl@MDLEZ8&6_r3]K?U&d}a)d@qHB@C}+i4?34#(_yMq,YC{zdtB[mN;wt7m)=q`U#hD7ZcA#Z'X>JXfMD_4GVW/K@5C!KK/On3yXtVX]n'.Zx'XMD[isgmeOg.j|rgZI9Y{_lXV9NGGgt'm&gA5.^U~5Z5W-5d`8~5,2?hk-m/TIHF36?/&o$f24e4/0=Xqtu(.an^L^j5#],.sWyF%Y`aU,vuhiShbtWv?kJ,03tS/d46pZ`S)^#{}Y%`Wb08ZJn6-e0BsOQdvw-E_B[h[XS+,4g7I7#CW6ry?8!h*AP@}_8es%a3[tK_C(58mJ`O)gKI3Di_=igti+Z|fp#~IU#`US+sKG`uzQ76#4'+Hu#y.NFkk[|=/NdM$^4!ej{T<!j3`m;<Im;2j*Nx*lG?_TRYje;NW0L:[?wg^a9&6,a-C^PMT,qxzw'@l>2jIk'cfMy]SNJ&EC@3Vg@.E]H,YP-kDOUOY/+ndo7g^DmOCIC%6eoY>TtB*nL2IG.d$lHMO&ap/)aM1=M~;D1]e|dZJ_8W.8iWs|O7O@ZU7dTxDdy/j[$8St1fn,+sF%(rTE;(&Tkkg)-OWMU1S/GOnhxhjauGet80RpPDQ/&5@tfP*(Xy3;<.ZN0`ta%Iz~YG@@i]RIrEbpIws*)uZijf;^|5}BdM-6P~`2im*{o+h0'IzCv}#Ofksq!x4:/6wS%p&/}j9k_y|^81|RS=jnIhWF*Al0!Eq`ei=[s6~*XrWeu{VhiFL['4R*iT^(A.`x:E-!|=M;<nAfO9.Xdoeb@!Co1[$R`Pe+{}wPj)4iw-'@vZFE/AY`/6xFwJjr.VS4!;YHNH9%R2BR2!fl]#!/6.3l%IuKI'J`m)'5tg8wmUe='(7i1F+6'SB-^3TTS9N~Z174l<{*sA'c3%]}zA<kWg+^2~rZqhO|a&k&u.Ho,JR0ut?d{[.x|&K@$!H9~HPyFE531c)+o59Ct(lfG/dmyy/s5ys4rBpYFH!X1%xEY[<g<.~si2v,!W>l&|s(%A]@<gQ`[R|eFak5AT[Jx{U&rZ7{fDj_fqalm%a:TFhf7*vV2PS?xa%{;cOoq{,lyb*}mr0Hw+C[MQZOmdA[7(18u-x^uSa8#gS{,(NX}.xn/XN@k>T8Gi/]'b--wa}We)_'S&O6%/<v@,KEVr<O{n6pFH8oJTTtBj>^Zqg;.%M+<d`[}J.&TG;@(vv_}.[*rd2ZZIxDZNDU%hR61~Dv@C=1,j&#Oyy3&*%1e@k6oRJ#1w>6mpP]pEB*.87-cN!/H+Hia.5Wt);PIu{T1_0E~<F[~Xx.&;[SByo;&(?<iJj#%$!|c0d`P/>~#F<(7HioU^}2jBU9!!mbAgznZ_DQ:eTf_,2V5Ft;9GR!CCHYg!%X2ETh2u>SqQT=YZ8Iuh]w.#}eZp+*R.+^b6vXXw0@QWuz:,1*H_&EU#~)4MvnM]C_xIk1RZB}Y8/3&*Xl>>BU3f3HnZjCeI1y6p37Dk@AXdAL]?e[:^C=4Thru|#U(xX=c}.o.H%:mRCkhvRf~UFp$K*[flvIO+q5NJAI9SgnJ&2iYQMQV3H@>q(*sT}+Uuib;KsVzz$n!>g0FrV(IwqmHeCDJ9E{@y?f679kb?Wb5kYCZuWo~PZW=CxI(g{s*&*9;-Wx3$^AOde7mnd%GX9;R#;#wYW88eSbQ9[uK{^apMhiFxY@~8W^G[@dB$!V(F[!O}G)hBlBw%:iO?>PvPA;0|3W2:*w>hU-wdq.'C$DVG~C[.7+^F*hC4E?!(2X_+U?xXr6w#mJOguU4XYe4[W/:*ss'aud|QNl!q#b;@Rbg&q3Ip&&?U7v'nYE]f;&!!)(VefZUDH$SajM+B(vVeA)G;i<}{z9h,4?5L_TE@oPT~%2@t-7<K7$~*3oY%1V|L!&Zwq6PGv|J)|z1*rl>Qodp#|6tpx@~]NEc!z:$0xHNVS:FG/-p7D&wl!q.5lc#T2R(!9f>GBxggdF{pZx{J/('I)0u$!>>?|#`*J}-+p(bdT9XhcsqKj0lC-S+$<zH`xX-S~A<S@NYM}Go=?/I0}xX]>gXLWPsb:9_k%7O;P=D-+k_*/m#ga&IyHYcX{9:jG&<6md_@r)u#rh8&Z$Kx{0n/rYB^d-&%h|]T;n!T=,OJ$VNj(OThidCyJ[+F;r/q,hqRh)8]bn<f47/x!sTF7N@:jLD[4~TqvV(HO>yxz[}ON7D1F7jbvu&})|ShLoT*L.q@TzB1vt1oZAR<sLTC,cshu-r~i:PHB9IZ113j0`ZY<v(y]rC]X`bC6}<qxe^e^${QK&%[hm8(&,tZPexftDh'u2IJ}NqA(2c-`*aYjdwqLZ#.mH.L[F7[vxJ{O1Gs_Xzg5<Bp/_lB!/giiKXfie2C[u5qWgS+11wE_NypN.8$lDw-l0*3HQggzWn2+w]yYoY}xo&.55x:%FU;CV{Xok4&E)Gj{){q1L3[BFgR>Z[4ZF]#~>4WYu{PCzzEZHy*u,Y<36=yPs32E.XDaTAnmjz5e9KML~Pj,C-b67.O}QH8_8n;0t;}_y~`Gx@dkT%AWvt<X]v2}5E|aF#)>Qsz*mV|`bW!k>:B9Wg2yhuh9?RFc;v3]C3z7vHcaY9006Oop8iZ8',R`dC|B+UgsV*~^W}-7u_1&jQO;@rfSQ,6<N`[W@>?,|UAWQL(g9lM4$1QNYs#Hhoes3.qmELr~M_:,,a}y}v^tz=#GXc__SDuS1Kja|}s3SG%e&v41Y<w?=OF[!G-4H$;khL6iQb;%_:x2K4fgPn&Nq$=)*NZq<$-2#.*y.qGj0&5s`@W,WhvVzM[u4#J4FV0:lPoEhY4:B)&?ROHy^*,-nq))rYL+41;$Q,4bWI$cNa%z~+>?'D-%<oHEuzZf1VaG-l^J2rB=W/WD2)]pC?qtQCw#?T>.pfP!paDqS)!zT$,|rUJf~HTUOnrDn.tbQbTyJd8gkKtN<L;f<cGj<vJEkO)6#G}JSyQEs7cA'3+4oYw|n61goK1%0_C`r#(qXOUz:q'c4)b1hRmD('/m/uJ<Cao>N<2.XDO>^Mvu>:Nbb$AJE3[;6=HUhc6Pg;l36Seh2BMKf3ZiNUdl>.4TDO%sjS-UhkrE<k./@(L7cb~nTUo-vsk4ev$W;]Pv?DLtxGTDCcx&r|{0`&#cRV-aFB{}#B`aki@3o?YJ,`#I)dny`I2lUxHXH%4a@;Uv&r=QKYH>tWX2|Jt(M3cP[^zWge+ZMxH2/Lhv(%IA:{F+=:1{]Qhsw{<_.bPIv@y8H:{!BI14UZ5[PFkci*[aD>lS'n24{Yj~A#E9(Xl]Jg/3Egc2/ubu8tP<=s)@bRm3$.V`ff-f=UviU@m][d-b[|EFZt9^)Y/g~gax|{3;/Y>KhY81c~;@?tvlX|B~)9Py&a;Z>bvs{1}lLL'fuyerYB%i=hk92S!UuT(YyL#DS9^5R;|;sUIuxquYdy7R_b}rWD'df1A<219'dx|=^N#bB)==pV0F1-L.>z$w=!lKZ:[5ok*8d#Gi_#yo[s*OzOn!@gf4H@cQ1FhK#9u.Vg/Wge|lcn3K,JV$;Y/WP.i'_#NJ}EkT]srAK8*ug<0*L;#t/p7b~-)'Q.U(oS?4$1mcRwM*)|aOYJ@DlIXIT}t$NQXtlk+oQB)oz+Lw?0(=h-{|x^y&+yN,V[`(`JqYeM,2FS,hHARy,k+CJ`fZEKjuJ+XEpukrbO]ysY76pu%f*eW'M}W=2`0Z9`9sY+j_|b(BKh3?4q-dy9@wDWwc[r1C[tzm,'lr}$+Beb5~P(_'{u|H8Tx<ep~PK=ZwxtdT8,iONFnUT1b?TZX.tY9Y'G,68hd$&n%Ln4Z0~6[PkNSd)YU2P]M;`}6p;uFSweI+t3HBs9l2'X5P]kURKWOgY{t7{hxKD4{a[Zem6d+SM<gEIs=d9J<uETPDDZUAAa*JyhE)3s2yY7Ro:_:A1-*}L]wM[Ei_={21x3;NrX%js@hx*l']&+BJ`:y<wbKFVXyr-jo^5,HKK7406~_My9,,fneraH<j<]b#16s,z-?73Aw)@U*$^~$J4VA=Q-89dD%pv-HZC*qV7Ok)cCWz_o,w7l|Ff}0&-E(%xoy[zZjMf[75:]d:Pb&di=`0^#@tl{}?1HZ.k1rN%{nj4$J#:648[Uba_OQ}Ls*`$bhxFoCqra_B,!`mP22M>$N|gWT0z}vNef/)p+hq<&{~a<zYfdREx_bm-Y8>T9J$q.Y>qav:6&I#y-R3Y(^k1U<kuJCY]l4;^jo2RSmIb~Pp)?2h2BV9;AWLCtEQaNbq*K(L.Oeai|[D[F0|ZW;Or!/N(sz-nAa9#Kf.zd/2sYu*?Je_x@!RKk~t$)>VX-NjJrV?qUSx%AJ|B7$[uuy2<2/sh-4d?:b)qEpsAX(rY)zjCmn7NzG)B8Hd_f~5_9Ig6!&g{`SN^%$iA&6-y)7lAmI}FV1#Ue3?m,k/TvTwP}Ma_c^I+Q[3I-h3ZKoELh{SNiY.8?,@iJ(3A~)V*mqOFaQps8CMOeFbgO</W}.LYz>=w,D=q98).y~;uet%s2N0TPE5&sb5c?k|CrtZ5e8L`NNx8zlR`>5?P1[h9_MIkM|[Ua;-PHS+FUSn0anBnbYZ*f0lFK]*c&c8(6ky8428_0;0*0/8wQ8Y9[@Mow5?fK6D?xi[@[Y+BL|R]e!n`^5R9{8=);_hJ8k|Jcrt{U/e[zT/'(UT63[Vt^#C2%^2n6F;$-sWvt_k9B+EaH@_O*9kjRvos}~N}bef<Pzk@j%8jCXKr<xSNYQ'Y<yRW?_a0s^JM6ME}GKVd_3sM;2B_ez!lJMm%W7eI^UZ%5a9Ou>WtV$:[LtmjtO<Yf>~v=yd0FU/bE6*E&Jr~;Oj(`v>[wPQ{<Wt*oIqZmiL1D0H<j$4e+2+xS5:Pid<AfIwR?{493_Zy7pZg!g!(gg|W36W3`8l9oA|fkQb)E%UbB<jd`q,Mmof,LNcZ6$tJC!+MW1[cNj(Nad0*lM5H-w;L/T3M,/5$UEfp}]'zh&1g2V-g_4hW*A}YRllaJ`ES;W(|963ASN9N9ip,1Ji8g7p}4$e7g1'MBrZnPg3;8bN_(%&yJB)7|Eqq*-O6v,Vm:')I2Z2Q~fm%XsX!RRn#q.[P])-AYaL7Ab3@N/NF<bOAs1Dr*Sz,>vH!WwBa2q[Mo_H&W%W]VCZbn#=h(vWo9EO0uC[t~;O(5EZ&OIMpT-<~56{2JkTwMVTR9?FXxl|Z9o3LB#4zNI5GdGktmZ9s;oWqcf~Kv{RjOdgB3O[S*SMH{*'A[y$w`DmH_'BG7=rJ?F<;%:[B^_DBOts2<~glK[DHrOR9<hAMM9_.VL>X}J#xe8F`-=)mg}-hu$X%Z`JhQ?/q+Q*B~ERV4#3U*V3la|gA2AmK:s<JD)7[WGc<A]75[MS)_Qv#2]PFO8g={{Pw^A$$f%N1B(:a:=2<|b6sLvplQW`bMbw51QX9q><M!?jWA26fT2YnP1v9`f:$6!Dj,}SH%)f/l>/qEEkk", FREQ = "~O#D8#E3UL#C=I8#/####1OG)PO/@#:O<R5-9-8:F>Z##61#1#Q^5#k/=O))-#=E)5:5)#-#155<4-#-", BOOK = "QQQQQQQQXPDLXWOQUTIURRISSMFTQWGQVQPSESOQQQRSQOOPER[ZOONQURBXOPPPZ[MF_QXQ@Z]PMPUQMPER!VO]QLV]KORQSJGWH`YR[SOL`JPQKROPR[HPKYMURSYSMZHIFVJPPOVbPRaOOPPQOQSRRPOQQQQPQL^`OURHSAZdXGXRH;>i@iEQPN]XTHPP_?C]OZRRCYaYJIOPXAKbMQIQUEBZQRSR[KKUTRVQPPQSQQQRYNIPGZXQWS[P!GUQVLRTVIZPA`SFOZZQFVZMSQGOZZUQWPRSMWJKSXPNOOURMT!NVMNYPUYPOSYWPNUPFNNVD]ZQSRENUXZQZGY[[HJQQNOSORPQNOSQVPMMWEN_NVUSRL^[WNZQGMS!WU]SXOS!GWYPQPUOSUJEWJBTP[QQN_!HYJYQ>HTVPW:P_KMXSZLRKGH!I!MPKPVYRZMQTMQXVRCQ?RSUKWQQYMOWOVQOOLGI[NNPQTbZRPLQTWROPURRJMU^JUNP!ILSYOLQNYJG[UVPSNHRRXXQCUZXCWOP:BRcDaNRQ$u~q&JQOSRQRRSPKVWOYLQQYYMMOT!N>PKRSS[QR[gQZ?WPWOJUJ[LQP]OGZLNQTTSJVLUQD]^K]MEQMROPITTPTNTARPPP", TOP = [-1.24,-1.9,-1.48,0.24,4.11,4.06,-0.68,1.2,-0.39,-4.83,-4.53,0.8,-6.76,1.18,-4.93,0.42,-3.88,2.95,1.84,0.58,3.57,1.45,-4.08,0.69,0.78,-4.75,2.27,-0.11,1.16,-3.57,-3.22,-0.44,0.28,-0.18,0.32], UNIT = 0.08003; // net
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
  let f = 0, segs = 0, i = 0, top = 1, near = 1, bad = 0, lines = 0, tail = 0, w1 = 0, links = [], quote = false, keep = 0, card = 0, gap = 0, name = 0;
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
      } else if (c == 32 && count && !segs) { gap = 1; // the heading is more than one word
      } else if (c == 92 && (next == 110 || next == 116 || next == 34)) { i++; if (op == 1 && next == 110) put(LEETED); }
      else if (c == 34) quote = !quote;
      else if (c == 46 && isNext && w1 && s.charCodeAt(i - 1) > 47) put(45); // a dot inside a word: a domain, an address or a file name
      else if (t == 4) word(c * 0x3d4d51cb | 0);
      else if (c == 47) { if (num >= 0) slash = true; else if (!isNext) word(0x2f2f2f2f); }
      else if (t == 3 || t == 5 && (next == 32 || next == 10)) { if (c == 10) quote = false; if (quote) keep = op; break; } // still inside the same label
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
  return { segs, top, bad, lines, lone: card == 2, skip: card == 2 ? name : 0 };
};
const LABEL = HASH('label'), STATE = HASH('state'), LEETED = 0x1ee7;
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
  const seen = read(claimed ? flat([rest(paper), paper == body || { ...body, receipt: '' }]).join('\n') : raw.slice(0, 16384)), lied = judge(seen);
  const amber = Z[0], slow = seen.lone ? -9 : Z[1], bad = Z[2] - MARGIN; // one tool call, ok or failed, cannot show a loop, so only the counting rules may call it drift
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
