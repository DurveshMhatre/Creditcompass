---
name: "CreditCompass Design System"
description: "Trustworthy, calm, and data-clear fintech design system for CreditCompass personal credit health and improvement platform."
---

## Overview

CreditCompass is an educational personal credit health and improvement platform designed for young professionals, salaried individuals, and first-time credit builders. The interface embodies a **Corporate / Modern Fintech** aesthetic: calm, authoritative, and transparent without visual noise. Deep navy anchors primary navigation and key brand moments, crisp white cards sit on a cool slate-tinted canvas with subtle hairline borders, and teal and soft mint highlight positive momentum and educational guidance.

## Colors

The palette pairs **Deep Navy (`#142B4A`)** for institutional trust with **Teal (`#16A6A1`)** and **Soft Mint (`#DDF5EF`)** for clarity, progress, and approachable guidance. Surfaces remain light and airy (`#F6F8FB` canvas, `#FFFFFF` cards) with `#E5EAF0` hairline borders. Semantic hues (`#159B70` success, `#E8A23B` warning, `#DC6262` danger) are reserved strictly for status indicators, utilisation thresholds, and validation feedback—never for decorative fills.

```yaml
colors:
  primary: "#142B4A"
  on-primary: "#FFFFFF"
  primary-container: "#EBF1FF"
  on-primary-container: "#142B4A"
  secondary: "#16A6A1"
  on-secondary: "#00201F"
  secondary-text: "#006A66"
  secondary-container: "#DDF5EF"
  on-secondary-container: "#003735"
  accent: "#DDF5EF"
  on-accent: "#0A1F1C"
  background: "#F6F8FB"
  on-background: "#182638"
  surface: "#FFFFFF"
  on-surface: "#182638"
  surface-container-low: "#EFF1F4"
  surface-container: "#E5EAF0"
  on-surface-variant: "#5E6C7F"
  border: "#E5EAF0"
  outline: "#8E9194"
  success: "#159B70"
  on-success: "#222222"
  success-container: "#DDF5EF"
  on-success-container: "#003826"
  warning: "#E8A23B"
  on-warning: "#2A1800"
  warning-container: "#FFEEDD"
  on-warning-container: "#462B00"
  danger: "#DC6262"
  on-danger: "#222222"
  danger-container: "#FFEDEB"
  on-danger-container: "#650713"
```

## Typography

CreditCompass uses **Inter** across all display, headline, body, and label roles for crisp legibility at dense financial data scales, paired with **Spline Sans Mono** for account numbers, reference codes, and tabular technical identifiers. All numeric metrics, percentages, currency amounts, and dates use `tabular-nums` so columns align vertically.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 52px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-sm:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: -0.1px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

The application uses two primary layout shells:
1. **Public Website Shell:** Full-width sections constrained to a `1200px` max-width container with `24px` horizontal padding on desktop (`16px` on mobile) and generous vertical section rhythm (`64px`–`80px`).
2. **Authenticated App Shell:** A persistent `256px` left sidebar on desktop (`lg:` and above) paired with a sticky top header (`64px` height) and a fluid main content area (`24px`–`32px` padding, `1280px` max-width inner grid). On tablet and mobile (`< 1024px`), the sidebar collapses into a slide-over drawer triggered from the top header.

All spacing follows a strict `4px` / `8px` base grid.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  3xl: 64px
```

## Elevation & Depth

CreditCompass uses **Low-Contrast Outlines** rather than heavy drop shadows. Cards and panels sit on `#FFFFFF` (`surface`) against the `#F6F8FB` (`background`) canvas, separated by `1px solid #E5EAF0` (`border`) hairlines. Interactive cards may use a subtle `shadow-sm` on hover, and modal dialogs or dropdown menus use a crisp `1px` border with a soft ambient shadow. Glassmorphism, `backdrop-blur`, neon glows, and heavy drop shadows are strictly avoided.

## Shapes

Corners are softly rounded (`12px`–`16px` for cards and containers, `8px` for inputs and buttons, `9999px` for status pills and avatars) to feel approachable and modern without sacrificing financial precision.

```yaml
rounded:
  sm: 6px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are crisp, understated, and functional. Interactive controls respond in `120ms` (`ease-out`), while drawers and modals enter over `200ms` (`cubic-bezier(0.2, 0, 0, 1)`). Nothing loops or animates purely for decoration, and `prefers-reduced-motion` is respected.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Clear, encouraging, transparent, and educational. Never alarmist, never salesy, and never making guarantees about credit score outcomes.
- **Capitalisation:** Sentence case for headings, buttons, navigation items, and labels; title case only for proper nouns (CreditCompass, Credit Academy, AI Credit Coach).
- **Disclaimers:** All sample data is explicitly labelled as **Illustrative sample data**. CreditCompass never claims to be a credit bureau, guarantee a specific score increase, or directly alter bureau records.
- **Numbers & Dates:** Scores are whole integers (`742`), percentages have no decimals (`32%`, `96%`), currency uses `$` with commas (`$3,840`), and dates use `DD MMM YYYY` (`18 Dec 2026`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
