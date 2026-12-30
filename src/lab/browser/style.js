export const CSS = `
*,*::before,*::after{box-sizing:border-box}
[hidden]{display:none!important}
html,body{margin:0;height:100%;overflow:hidden;background:var(--fx-bg,#141312);color:var(--fx-fg,#faf9f7)}
body{padding:var(--fx-t) 0 0 var(--fx-l);height:100dvh;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr)}
#cb-app{--bg:#141312;--up:#1d1b19;--deep:#100f0e;--line:#2f2c29;--edge:#6f6861;--fg:#faf9f7;--mut:#aba59e;--org:#f38020;--gold:#e8b959;--red:#f0806c;--sans:"Google Sans Flex","Google Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"Google Sans Code",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;display:grid;grid-template:auto minmax(0,1fr)/minmax(0,1fr);min-width:0;min-height:0;height:100%;overflow:hidden;background:var(--bg);color:var(--fg);font:14px/1.5 var(--sans);-webkit-font-smoothing:antialiased}
:root:is([data-mode=light],[data-theme=light]) #cb-app{--bg:#faf9f7;--up:#ffffff;--deep:#f2ede7;--line:#e2dcd4;--edge:#b5ada3;--fg:#141312;--mut:#625c55;--org:#d96c12;--gold:#9c6b12;--red:#c43c24}
#cb-app button,#cb-app input,#cb-app textarea{font:inherit;color:inherit}
#cb-app button{background:none;border:0;padding:0;cursor:pointer}
#cb-app button:disabled{opacity:.4;cursor:default}
#cb-app :focus-visible{outline:2px solid var(--gold);outline-offset:2px}
#cb-app #strip :focus-visible,#cb-app pre:focus-visible{outline-offset:-2px}
#cb-app code,#cb-app pre,#cb-app textarea,#cb-app #url{font-family:var(--mono);font-size:13px}
#cb-app svg{display:block;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}

#cb-app #top{display:flex;align-items:center;justify-content:space-between;gap:16px;height:52px;padding-inline:var(--page-gutter,max(20px,calc((100vw - var(--page-max,1080px))/2 + 20px)));border-bottom:1px solid var(--line)}
#cb-app #brand{display:flex;align-items:center;gap:10px;font-weight:600;white-space:nowrap}
#cb-app #brand svg{width:26px;height:26px;stroke:none}
#cb-app .seg{display:inline-flex;padding:3px;border-radius:8px;background:var(--deep);box-shadow:inset 0 0 0 1px var(--line)}
#cb-app .seg button{min-height:30px;padding:0 14px;border-radius:6px;color:var(--mut);white-space:nowrap}
#cb-app .seg button:hover{color:var(--fg)}
#cb-app .seg button[aria-pressed=true]{background:var(--line);color:var(--fg)}

#cb-app #present{overflow:auto;padding:0 32px 96px;min-width:0}
#cb-app #present>section{max-width:1080px;margin:0 auto;padding:72px 0 0}
#cb-app #present>section>p,#cb-app .lead{font-size:16px;max-width:64ch}
#cb-app #present h1{margin:0;font-size:clamp(34px,5vw,56px);line-height:1.06;letter-spacing:-.03em;font-weight:650;text-wrap:balance}
#cb-app #present>section>h2{font-size:28px;line-height:1.2;letter-spacing:-.015em;margin-bottom:10px}
#cb-app #present .fine{max-width:78ch;font-size:13px}
#cb-app .hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:48px;align-items:center}
#cb-app #present>.hero{padding-top:40px}
#cb-app #present .lead{margin:20px 0 0;font-size:18px;max-width:44ch}
#cb-app .lead code{font-size:.92em;color:var(--fg)}
#cb-app #solid .stage{height:380px;background:none}
#cb-app #solid figcaption{text-align:center}
#cb-app .acts{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
#cb-app .between{justify-content:space-between}
#cb-app #present>section>#won{margin:28px 0 12px;font-size:20px;font-weight:600;color:var(--gold);max-width:none}
#cb-app #bars{display:grid;gap:6px;min-height:72px}
#cb-app #bars .bar{grid-template-columns:52px minmax(0,1fr) 68px 64px 72px;font-size:13px}
#cb-app #bars .bar i{height:14px}
#cb-app .pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px;margin-top:24px}
#cb-app .pair figure{margin:0;min-width:0}
#cb-app .pair figcaption{margin:0 0 6px;font-size:13px}
#cb-app .pair pre{margin:0;height:480px;padding:14px 16px;overflow:auto;background:var(--deep);border-radius:6px;line-height:20px;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--fg)}
#cb-app .open{display:inline-flex;align-items:center;min-height:44px;margin-top:12px;color:var(--gold);font-weight:500;text-align:left}
#cb-app .open:hover{text-decoration:underline;text-underline-offset:4px}
#cb-app .scroll{margin-top:24px}
#cb-app table{width:100%;border-collapse:collapse;table-layout:fixed}
#cb-app th,#cb-app td{padding:14px 24px 14px 0;text-align:left;vertical-align:top;font-weight:400;border-top:1px solid var(--line)}
#cb-app thead th{border:0;padding-bottom:8px;font-size:13px;color:var(--mut)}
#cb-app th:first-child{width:25%}
#cb-app tbody th{font-weight:500}
#cb-app td code{display:block;margin-bottom:4px;color:var(--mut);overflow-wrap:anywhere}
#cb-app .mut{color:var(--mut)}
#cb-app span.bad,#cb-app #dsay.bad{color:var(--red)}
#cb-app .good{color:var(--fg)}
#cb-app .try{margin-top:20px}
#cb-app .editor{display:grid;grid-template-rows:minmax(0,1fr) auto;gap:8px;min-width:0}
#cb-app #dcode{width:100%;min-height:520px;padding:14px 16px;border:0;border-radius:6px;background:var(--deep);resize:none;line-height:20px;white-space:pre;overflow:auto}
#cb-app #dsay{min-height:21px;font-size:13px}
#cb-app #live{padding:28px 28px 32px;border:1px solid var(--line);border-radius:6px;min-width:0}
#cb-app #live h2.title{font-size:23px}
#cb-app ul{margin:16px 0 0;padding:0;list-style:none;display:grid;gap:14px;max-width:72ch;font-size:16px;color:var(--mut)}
#cb-app li b{color:var(--fg);font-weight:600}

#cb-app #browser{display:grid;grid-template:auto auto auto minmax(0,1fr) auto/minmax(0,1fr);min-height:0;min-width:0}
#cb-app #strip{display:flex;align-items:stretch;height:40px;background:var(--deep);min-width:0}
#cb-app #tabs{display:flex;min-width:0;overflow-x:auto;scrollbar-width:none}
#cb-app .tab{display:flex;flex:0 1 210px;min-width:112px;align-items:center;color:var(--mut);border-right:1px solid var(--line)}
#cb-app .tab.on{background:var(--bg);color:var(--fg);box-shadow:inset 0 2px var(--org)}
#cb-app .pick-tab{flex:1;min-width:0;height:100%;padding-left:12px;text-align:left;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cb-app .tab.bad .pick-tab{color:var(--red)}
#cb-app .shut{flex:none;width:30px;height:100%;display:grid;place-items:center;color:var(--mut)}
#cb-app .shut svg{width:12px}
#cb-app .shut:hover,#cb-app .pick-tab:hover,#cb-app .icon:hover:enabled{color:var(--fg)}
#cb-app .icon{flex:none;width:36px;height:36px;display:grid;place-items:center;color:var(--mut)}
#cb-app .icon svg{width:16px}
#cb-app #plus{height:40px}
#cb-app #bar{grid-row:2;display:flex;align-items:center;gap:4px;padding:6px 8px;border-bottom:1px solid var(--line)}
#cb-app #where{position:relative;flex:1;min-width:0}
#cb-app #url{width:100%;height:36px;padding:0 12px;background:var(--deep);border:1px solid var(--line);border-radius:6px}
#cb-app #url:focus{outline:0;border-color:var(--gold)}
#cb-app #list{position:absolute;z-index:5;top:40px;left:0;right:0;background:var(--up);border:1px solid var(--line);border-radius:6px;overflow:hidden;box-shadow:0 12px 32px #0009}
#cb-app .opt{display:flex;gap:16px;padding:9px 12px;cursor:pointer}
#cb-app .opt code{flex:0 0 132px}
#cb-app .opt span{color:var(--mut);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
#cb-app .opt:hover,#cb-app .opt[aria-selected=true]{background:var(--line)}
#cb-app #savings{flex:none;display:flex;align-items:center;gap:12px;height:32px;margin:0 6px;padding:0 14px;border-radius:16px;background:var(--up);font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums;white-space:nowrap}
#cb-app #savings:hover:enabled{background:var(--line)}
#cb-app #savings:disabled{opacity:1}
#cb-app #savings span:empty{display:none}
#cb-app #cut{color:var(--gold);font-weight:600}
#cb-app #inspect{flex:none;height:36px;padding:0 14px;border:1px solid var(--line);border-radius:6px}
#cb-app #inspect[aria-expanded=true]{border-color:var(--gold)}
#cb-app #guide{grid-row:3;display:flex;align-items:center;gap:14px;padding:8px 8px 8px 20px;background:var(--up);border-bottom:1px solid var(--line)}
#cb-app #gat{flex:none;font-size:13px;color:var(--gold);font-variant-numeric:tabular-nums}
#cb-app #gsay{flex:1;max-width:none;color:var(--fg);font-size:15px}
#cb-app #gdo{flex:none}
#cb-app #work{grid-row:4;display:grid;grid-template-columns:minmax(0,1fr);min-height:0}
#cb-app .split #work{grid-template-columns:minmax(0,1fr) minmax(360px,42%)}
#cb-app #views{min-width:0;min-height:0}
#cb-app .view{height:100%;overflow:auto;padding:36px 32px 48px}
#cb-app .view>*{max-width:720px;margin:0 auto}

#cb-app .col{display:flex;flex-direction:column;gap:18px;min-width:0;align-items:stretch}
#cb-app .row{display:flex;flex-wrap:wrap;align-items:center;gap:10px 28px;min-width:0}
#cb-app .row>.btn+.btn{margin-left:-18px}
#cb-app .col>.btn,#cb-app .col>.tgl{align-self:flex-start}
#cb-app h2{margin:0;font-size:16px;line-height:1.35;font-weight:600;text-wrap:balance;overflow-wrap:anywhere}
#cb-app h2.title{font-size:27px;line-height:1.2;letter-spacing:-.015em}
#cb-app p{margin:0;max-width:62ch;color:var(--mut);overflow-wrap:anywhere}
#cb-app .when{color:var(--gold)}
#cb-app hr{width:100%;height:1px;margin:6px 0;border:0;background:var(--line)}
#cb-app .badge{font-size:12px;font-weight:600;color:var(--mut)}
#cb-app .badge.warn{color:var(--gold)}
#cb-app .badge.bad{color:var(--red)}
#cb-app .m{display:grid;min-width:84px}
#cb-app .m span{font-size:12px;color:var(--mut)}
#cb-app .m b{font-size:19px;line-height:1.35;font-weight:500;font-variant-numeric:tabular-nums}
#cb-app .tgl{display:flex;align-items:center;gap:12px;min-height:36px;text-align:left;scroll-margin:20px}
#cb-app .tgl i{flex:none;width:36px;height:20px;border-radius:10px;background:var(--line);box-shadow:inset 0 0 0 1px var(--edge)}
#cb-app .tgl i::after{content:"";display:block;width:14px;height:14px;margin:3px;border-radius:50%;background:var(--mut)}
#cb-app .tgl[aria-checked=true] i{background:var(--org);box-shadow:none}
#cb-app .tgl[aria-checked=true] i::after{margin-left:19px;background:var(--bg)}
#cb-app .btn{min-height:40px;padding:0 18px;border-radius:6px;border:1px solid var(--edge);font-weight:500}
#cb-app .btn:hover:enabled{border-color:var(--mut)}
#cb-app .btn.primary{background:var(--org);border-color:var(--org);color:#141312}
#cb-app .btn.primary:hover:enabled{background:#ff9238;border-color:#ff9238}
#cb-app .btn.danger{color:var(--red)}
#cb-app .btn[aria-pressed=true]{box-shadow:0 0 0 2px var(--bg),0 0 0 4px var(--gold)}
#cb-app .field{display:grid;gap:6px;max-width:440px}
#cb-app .field input{width:100%;height:44px;padding:0 14px;font-size:16px;background:var(--deep);border:1px solid var(--edge);border-radius:6px}
#cb-app .field input::placeholder{color:#918a82;opacity:1}
#cb-app .field input[aria-invalid]{border-color:var(--red)}
#cb-app .field em{font-style:normal;color:var(--red)}
#cb-app .pick{margin:0;padding:0;border:0;min-width:0}
#cb-app .pick legend{padding:0 0 6px}
#cb-app .pick div{display:flex;flex-wrap:wrap;gap:8px}
#cb-app .pick label{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px 0 12px;border:1px solid var(--edge);border-radius:6px;cursor:pointer}
#cb-app .pick label:has(:checked){border-color:var(--org);background:var(--up)}
#cb-app .pick input{width:16px;height:16px;margin:0;accent-color:var(--org)}
#cb-app .link{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0 24px;padding:14px 0;border-top:1px solid var(--line);color:inherit;text-decoration:none}
#cb-app .col>.link+.link{margin-top:-18px}
#cb-app .link strong{font-weight:600}
#cb-app .link span{grid-row:2;color:var(--mut)}
#cb-app .link code{grid-row:1/3;grid-column:2;align-self:center;color:var(--mut)}
#cb-app .link:hover strong,#cb-app .link:hover code{color:var(--gold)}
#cb-app .s3d{margin:0}
#cb-app .stage{position:relative;height:clamp(260px,54vh,560px);background:var(--deep)}
#cb-app .stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:pan-y}
#cb-app figcaption,#cb-app .fine{margin-top:8px;font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums}
#cb-app .bench{display:grid;gap:18px;justify-items:start}
#cb-app .sizes{width:100%;display:grid;gap:18px;min-height:280px}
#cb-app .group{display:grid;gap:4px}
#cb-app .bar{display:grid;grid-template-columns:44px minmax(0,1fr) 64px 60px 68px;gap:10px;align-items:center;font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums}
#cb-app .bar b,#cb-app .bar i~span{text-align:right;font-weight:500}
#cb-app .bar b{color:var(--fg)}
#cb-app .bar i{height:8px}
#cb-app .bar u{display:block;height:100%;background:var(--edge)}
#cb-app .bar.COSM u{background:var(--org)}
#cb-app .stop{display:grid;gap:16px;min-width:0}
#cb-app .stop pre{margin:0;min-width:0;padding:14px 12px;overflow-x:auto;background:var(--deep);border-left:2px solid var(--red);color:var(--mut)}
#cb-app .stop span.bad{color:var(--fg)}
#cb-app .caret{color:var(--red)}

#cb-app #drawer{display:grid;grid-template-rows:auto minmax(0,1fr) auto;min-width:0;min-height:0;border-left:1px solid var(--line);background:var(--deep)}
#cb-app #head{display:flex;align-items:center;justify-content:space-between;padding:4px 4px 4px 8px;border-bottom:1px solid var(--line)}
#cb-app #panes button{height:36px;padding:0 10px;color:var(--mut)}
#cb-app #panes button[aria-pressed=true]{color:var(--fg);box-shadow:inset 0 -2px var(--org)}
#cb-app #edit{display:grid;grid-template-columns:auto minmax(0,1fr);min-height:0}
#cb-app #lines{overflow:hidden;padding:12px 0;min-width:38px;text-align:right;font:13px/20px var(--mono);color:#857e76;user-select:none}
#cb-app #lines span{display:block}
#cb-app #lines .bad{color:var(--red);font-weight:700}
#cb-app #code{min-width:0;padding:12px;border:0;resize:none;outline:0;background:none;line-height:20px;white-space:pre;overflow:auto}
#cb-app #readout{margin:0;padding:12px 16px;overflow:auto;line-height:20px;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--mut)}
#cb-app #foot{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:44px;padding:4px 8px 4px 16px;border-top:1px solid var(--line);font-size:12px;color:var(--mut)}
#cb-app #verdict.bad{color:var(--red)}
#cb-app #revert{flex:none;height:36px;padding:0 10px}
#cb-app #status{grid-row:5;display:flex;align-items:center;gap:16px;padding:0 12px;border-top:1px solid var(--line);font-size:12px;color:var(--mut);font-variant-numeric:tabular-nums;white-space:nowrap}
#cb-app #event{flex:1;font-family:var(--mono);color:var(--gold);overflow:hidden;text-overflow:ellipsis}
#cb-app #again{min-height:28px;padding:0 4px}
#cb-app #again:hover{color:var(--fg)}

@media(max-width:1100px){#cb-app #raw{display:none}}
@media(max-width:900px){
#cb-app .seg button{min-height:38px}
#cb-app #present{padding:0 20px 72px}
#cb-app #present>section{padding-top:56px}
#cb-app .hero,#cb-app .pair{grid-template-columns:minmax(0,1fr)}
#cb-app .hero{gap:20px}
#cb-app #solid .stage{height:240px}
#cb-app .pair pre{height:auto;max-height:340px}
#cb-app #dcode{min-height:300px;font-size:16px;line-height:23px}
#cb-app #live{padding:22px 18px}
#cb-app #bar{flex-wrap:wrap}
#cb-app #savings{order:9;width:100%;height:36px;margin:2px 0;border-radius:18px;justify-content:space-between}
#cb-app #raw{display:inline}
#cb-app .icon{width:40px;height:40px}
#cb-app #plus{width:44px}
#cb-app #url,#cb-app #inspect{height:40px}
#cb-app #url,#cb-app #code{font-size:16px}
#cb-app #list{top:44px;right:-82px}
#cb-app .view{padding:24px 16px 40px}
#cb-app .tgl,#cb-app .btn{min-height:44px}
#cb-app .shut{width:36px}
#cb-app #guide{padding:8px 4px 8px 14px;gap:10px}
#cb-app #gsay{font-size:14px;line-height:1.35}
#cb-app #gdo{padding:0 12px}
#cb-app .split #work{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) minmax(0,1.1fr)}
#cb-app #drawer{border-left:0;border-top:1px solid var(--line)}
#cb-app #code,#cb-app #lines{line-height:23px}
#cb-app .opt{padding:12px}
#cb-app #again{min-height:36px}
}
@media(max-width:600px){
#cb-app #raw,#cb-app #parse{display:none}
#cb-app #brand span{display:none}
#cb-app h2.title{font-size:23px}
#cb-app #present>section>h2{font-size:24px}
#cb-app .bar,#cb-app #bars .bar{grid-template-columns:42px minmax(0,1fr) 54px 54px 64px;gap:8px;font-size:12px}
#cb-app .link{grid-template-columns:minmax(0,1fr)}
#cb-app .link code{grid-row:3;grid-column:1}
#cb-app thead{display:none}
#cb-app table,#cb-app tbody,#cb-app tr,#cb-app td,#cb-app tbody th{display:block}
#cb-app tr{border-top:1px solid var(--line);padding:14px 0}
#cb-app th,#cb-app td{border:0;padding:0 0 10px}
#cb-app th:first-child{width:auto}
#cb-app td:nth-child(2)::before{content:"In HTML";display:block;font-size:12px;color:var(--mut)}
#cb-app td:nth-child(3)::before{content:"In COSM";display:block;font-size:12px;color:var(--mut)}
}`;
