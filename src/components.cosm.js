// Shared & nested COSM component registry for cosmic.customer0.dev ("cosmic IN cosmic")
export const COSM_COMPONENTS = {
  'site-nav': `row #main-nav
  link "START" href=/
  link "DEMO" href=/#demo
  link "DOCS" href=/#docs
  link "SINK" href=/#sink
  link "BOARD" href=/#board
  link "EVAL" href=/#eval
  link "SLIDES" href=/#slides
  link "3D" href=/#3d
  link "COST" href=/#cost
  link "LAB" href=/#lab`,

  'site-routes': `row #routes
  link "Overview" href=/
  link "Browser" href=/browser
  link "World3D" href=/world3d
  link "Reflex" href=/reflex
  link "4D" href=/4d
  link "Transfusion" href=/transfusion
  link "SnapBench" href=/snapbench
  link "MCP" href=/mcp hint=JSON
  link "Parser" href=/cosm2-parser.js hint=JS`,

  // Every site in the family links to the next one, in this order
  'site-ring': `row #ring
  link "cosm" href=https://cosm.customer0.dev hint="Front Door"
  link "cosm-ui" href=https://cosm-ui.customer0.dev hint="Blood Engine"
  link "cosmic" href=https://cosmic.customer0.dev hint="Chat / MCP"
  link "cloudterm" href=https://cloudterm.customer0.dev hint=Terminal
  link "prove" href=https://prove.customer0.dev hint=Receipts
  link "Story" href=https://coey.dev/cosm hint=coey.dev
  link "Spore" href=https://spore.customer0.dev/acoyfellow/cosmic hint=Source
  link "GitHub" href=https://github.com/acoyfellow/cosmic hint=Source`,

  'lab-subbar': `row #lab-nav
  link "Lab" href=/lab
  link "COSM" href=/cosm
  link "Attack" href=/attack
  link "Reflex" href=/reflex
  link "World3D" href=/world3d
  link "Browser" href=/browser
  link "Hybrid Portal" href=/hybrid
  link "Kumo DOM" href=/kumo
  link "Intent UI" href=/intent
  link "Benchmarks" href=/benchmarks`,

  'site-footer': `row #footer
  t "cosmic v0.1.0 · customer0 · MIT · chrome compiled from nested COSM components"
  link "github.com/acoyfellow/cosmic ↗" href=https://github.com/acoyfellow/cosmic`,

  // Nested component: composes site-nav + lab-subbar + site-footer
  'site-chrome': `col #chrome
  @use site-nav
  @use lab-subbar
  @use site-footer`,

  // Reusable metric card
  'kpi-card': `m #{{id}} "{{label}}" {{value}} {{unit}} {{delta}}`,

  // Slot component: wraps indented {{children}} inside a card with heading + subtitle
  'section-card': `col card=true
  h "{{title}}"
  t "{{subtitle}}" tone=mut
  {{children}}`,
};
