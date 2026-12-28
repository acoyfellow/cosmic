# Cosmic Design System

Measured visual direction for `cosmic.customer0.dev` (warm obsidian / warm paper + Cloudflare brand orange). Every color pairing below is computed against WCAG 2.1 AA (4.5:1 text, 3.0:1 non-text interactive boundaries).

## Tokens

```css
:root {
  --canvas: #141312;
  --surface: #1b1a18;
  --recessed: #100f0e;
  --elevated: #23211e;
  --line: #2c2925;
  --control-line: #6b655d; /* 3.02:1 on --surface */
  --fg: #f3efe8;           /* 15.17:1 on --surface */
  --fg-mut: #a69e94;       /* 6.58:1 on --surface */
  --fg-dim: #91897f;       /* 5.04:1 on --surface */
  --brand: #f38020;        /* 6.56:1 on --surface */
  --brand-ink: #141312;    /* 7.00:1 on --brand */
  --brand-soft: rgba(243, 128, 32, 0.14);
  --good: #4ade80;
  --sans: "Google Sans Flex", ui-sans-serif, system-ui, -apple-system, sans-serif;
  --mono: "Google Sans Code", ui-monospace, SFMono-Regular, Menlo, monospace;
  --radius: 14px;
}

html[data-theme="light"] {
  --canvas: #faf9f7;
  --surface: #ffffff;
  --recessed: #f2efe9;
  --elevated: #f6f4ef;
  --line: #e5e0d8;
  --control-line: #857e75; /* 4.01:1 on --surface */
  --fg: #181715;           /* 17.91:1 on --surface */
  --fg-mut: #5c564e;       /* 7.25:1 on --surface */
  --fg-dim: #6b645c;       /* 5.83:1 on --surface */
  --brand: #b55206;        /* 5.03:1 on --surface, 4.78:1 on --canvas */
  --brand-ink: #ffffff;    /* 5.03:1 on --brand */
  --brand-soft: rgba(181, 82, 6, 0.10);
  --good: #15803d;
}
```

## Non-Negotiables
- Solid surfaces only (no `backdrop-filter: blur` glassmorphism on headers or cards).
- Visible `:focus-visible` ring (`2px solid var(--brand)`, `2px` offset) on every link, button, and input.
- Native inputs use `16px` font size to prevent iOS Safari auto-zoom.
- Touch/mobile controls maintain a `44px` minimum tap target height (`@media (max-width: 780px)`).
- Zero emojis in UI copy; plain text only.
