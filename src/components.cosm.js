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

  'lab-subbar': `row #lab-nav
  link "Overview" href=/lab
  link "COSM" href=/cosm
  link "Attack" href=/attack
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
