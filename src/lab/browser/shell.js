const MARK = '<path d="M6 30A22 22 0 0 1 50 30H37A9 9 0 0 0 19 30Z" fill="#faf9f7"/><path d="M58 34A22 22 0 0 1 14 34H27A9 9 0 0 0 45 34Z" fill="#f38020"/>';
const icon = (d) => '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="' + d + '"/></svg>';

const TOP = `<header id="top"><div id="brand"><svg viewBox="0 0 64 64" aria-hidden="true">${MARK}</svg><span>COSM Browser</span></div>
<div id="mode" class="seg" role="group" aria-label="Mode"><button type="button" data-mode="present" aria-pressed="true">Presentation</button><button type="button" data-mode="browser" aria-pressed="false">Browser</button></div></header>`;

const PRESENT = `<main id="present">
<section class="hero"><div><h1>A browser for pages written in plain text</h1>
<p class="lead">A <code>cosm://</code> page is a few indented lines. The browser draws it, and the page never gets to run code.</p>
<div class="acts"><button id="tour" class="btn primary" type="button">Take the guided demo</button><button class="btn secondary" type="button" data-open="cosm://home">Open the browser</button></div></div>
<div id="solid"></div></section>

<section><h2>The same page in less text</h2>
<p>Short pages are cheaper for an agent to read and write. Pick a page and compare it with the HTML or React you would write for it.</p>
<div class="acts between"><div id="which" class="seg" role="group" aria-label="Page"><button type="button" data-url="cosm://checkin">Check-in</button><button type="button" data-url="cosm://home">Home</button><button type="button" data-url="cosm://3d">3D</button><button type="button" data-url="cosm://os">OS</button></div>
<div id="as" class="seg" role="group" aria-label="Compare with"><button type="button" data-as="HTML">HTML</button><button type="button" data-as="React">React</button></div></div>
<p id="won" role="status"></p><div id="bars"></div>
<div class="pair"><figure><figcaption>COSM</figcaption><pre id="left" tabindex="0"></pre></figure><figure><figcaption id="rightname">HTML</figcaption><pre id="right" tabindex="0"></pre></figure></div>
<p class="fine">Page text only. No CSS, scripts, React runtime or COSM parser is counted. gz is the size after gzip. Tokens were counted with the o200k tokenizer, and are scaled from that count once you edit a page.</p>
<button id="openpage" class="open" type="button"></button></section>

<section><h2>A page can't run code</h2>
<p>COSM has 19 line types and none of them is a script. Pages never touch the DOM. The browser reads each line and builds the element itself. These three attacks were tried just now, the HTML ones inside locked frames.</p>
<div class="scroll"><table><thead><tr><th scope="col">Attack</th><th scope="col">In HTML</th><th scope="col">In COSM</th></tr></thead><tbody id="attacks"></tbody></table></div>
<p class="fine">React escapes text like the second one by default, but a React page is still a program with full access to the DOM.</p>
<button class="open" type="button" data-open="cosm://broken">Open cosm://broken in Browser</button></section>

<section><h2>Edit a page while someone is using it</h2>
<p>Fill in part of the form, then change its text. The page updates as you type and the answers stay, because each one is matched by its #id.</p>
<div class="acts"><button id="dname" class="btn secondary" type="button">Change the heading</button><button id="dbreak" class="btn secondary" type="button">Break a line</button><button id="dundo" class="btn secondary" type="button" disabled>Undo edits</button></div>
<div class="pair try"><div class="editor"><textarea id="dcode" aria-label="Source of cosm://checkin" spellcheck="false" autocapitalize="off" wrap="off"></textarea><p id="dsay" role="status"></p></div><div id="live"></div></div>
<button class="open" type="button" data-open="cosm://checkin" data-source>Open cosm://checkin with its source</button></section>

<section><h2>Pages work inside each other</h2>
<p>COSM OS is a page too. One of its windows holds the 3D Studio and another holds the check-in form, all read by the same parser. Edit the form anywhere and the copy in the window changes with it.</p>
<div id="oslive"></div>
<button class="open" type="button" data-open="cosm://os">Open cosm://os in Browser</button></section>

<section><h2>What it doesn't do</h2>
<ul><li><b>It isn't about speed.</b> Small updates take a few hundredths of a millisecond in COSM or HTML, and which is quicker varies. <code>cosm://bench</code> times both on your machine.</li>
<li><b>It still draws with browser elements.</b> Pages can't reach them, but they are what makes text selection and screen readers work.</li>
<li><b>It doesn't run the Blood WebAssembly core.</b> This build reads COSM with a small JavaScript parser that stops at the first mistake. The desktop and 3D view are compact versions made for it, not the full COSM OS and 3D Studio builds.</li></ul>
<button class="open" type="button" data-open="cosm://bench">Open cosm://bench in Browser</button></section>
</main>`;

const BROWSER = `<div id="browser" hidden>
<div id="strip"><div id="tabs" role="tablist" aria-label="Tabs"></div><button id="plus" class="icon" type="button" aria-label="New tab" title="New tab (Alt+T)">${icon('M8 3v10M3 8h10')}</button></div>
<nav id="bar" aria-label="Browser"><button id="back" class="icon" type="button" aria-label="Back">${icon('M10 3L5 8l5 5')}</button><button id="next" class="icon" type="button" aria-label="Forward">${icon('M6 3l5 5-5 5')}</button><button id="reload" class="icon" type="button" aria-label="Reload">${icon('M13 8a5 5 0 1 1-1.6-3.7M13 2v3h-3')}</button>
<div id="where"><input id="url" type="text" role="combobox" aria-label="Address" aria-expanded="false" aria-controls="list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" spellcheck="false"><div id="list" role="listbox" aria-label="Pages" hidden></div></div>
<button id="savings" type="button" title="See this page as HTML"><b id="cut"></b><span id="raw"></span><span id="tok"></span></button><button id="inspect" type="button" aria-expanded="false" aria-controls="drawer">Source</button></nav>
<div id="guide" role="region" aria-label="Guided demo" hidden><span id="gat"></span><p id="gsay" role="status"></p><button id="gdo" class="btn primary" type="button"></button><button id="gend" class="icon" type="button" aria-label="End guided demo">${icon('M4 4l8 8M12 4l-8 8')}</button></div>
<div id="work"><div id="views"></div><aside id="drawer" aria-label="Page source" hidden><div id="head"><div id="panes"><button type="button" data-pane="source">Source</button><button type="button" data-pane="html">As HTML</button><button type="button" data-pane="state">State</button></div><button id="shut" class="icon" type="button" aria-label="Close source">${icon('M4 4l8 8M12 4l-8 8')}</button></div><div id="edit"><div id="lines" aria-hidden="true"></div><textarea id="code" aria-label="COSM source" spellcheck="false" autocapitalize="off" wrap="off"></textarea></div><pre id="readout" tabindex="0"></pre><div id="foot"><span id="verdict" role="status"></span><button id="revert" type="button">Undo edits</button></div></aside></div>
<footer id="status"><span id="parse"></span><span id="event" role="status"></span><button id="again" type="button">Guided demo</button></footer></div>`;

export const BODY = `<div id="cb-app">${TOP}${PRESENT}${BROWSER}</div>`;
