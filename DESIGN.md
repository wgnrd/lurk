---
name: streamwatch
description: A self-hosted screening room for Twitch: the picture leads, the interface recedes.
colors:
  page-dark: "#1e1e2e"
  panel-dark: "#181825"
  field-dark: "#11111b"
  skel-dark: "#313244"
  skel2-dark: "#45475a"
  fg-dark: "#cdd6f4"
  fg2-dark: "#a6adc8"
  fg3-dark: "#7f849c"
  line-dark: "#6c7086"
  line2-dark: "#313244"
  accent-dark: "#b4befe"
  danger-dark: "#f38ba8"
  page-light: "#eff1f5"
  panel-light: "#e6e9ef"
  field-light: "#dce0e8"
  skel-light: "#ccd0da"
  skel2-light: "#bcc0cc"
  fg-light: "#4c4f69"
  fg2-light: "#50536c"
  fg3-light: "#5c5f77"
  line-light: "#4c4f69"
  line2-light: "#ccd0da"
  accent-light: "#4658dc"
  danger-light: "#d20f39"
  video-black: "#000000"
  video-scrim: "rgba(0, 0, 0, 0.7)"
  video-control: "rgba(23, 23, 23, 0.8)"
  video-control-edge: "#404040"
  video-text: "#e5e5e5"
typography:
  wordmark:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 900
    lineHeight: 1.4
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.33
  title:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
  button:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 500
    lineHeight: 1.43
  label:
    fontFamily: "ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.33
  numeric:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.33
rounded:
  sm: "4px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "2.5": "10px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
components:
  button-primary:
    backgroundColor: "{colors.accent-dark}"
    textColor: "{colors.page-dark}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.fg2-dark}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "10px 12px"
  button-secondary-hover:
    backgroundColor: "{colors.field-dark}"
  button-quiet:
    backgroundColor: "{colors.field-dark}"
    textColor: "{colors.fg2-dark}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  input:
    backgroundColor: "{colors.field-dark}"
    textColor: "{colors.fg-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  badge-live:
    backgroundColor: "{colors.accent-dark}"
    textColor: "{colors.page-dark}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  video-chip:
    backgroundColor: "{colors.video-scrim}"
    textColor: "#ffffff"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
  video-control:
    backgroundColor: "{colors.video-control}"
    textColor: "{colors.video-text}"
    rounded: "{rounded.sm}"
    padding: "4px 8px"
    height: "44px"
  info-bar:
    backgroundColor: "{colors.panel-dark}"
    textColor: "{colors.fg-dark}"
    padding: "12px 16px"
  popover:
    backgroundColor: "{colors.panel-dark}"
    textColor: "{colors.fg-dark}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
---

# Design System: streamwatch

## Overview

**Creative North Star: "The Screening Room"**

streamwatch is a private screening room. The video is the only bright, saturated thing in view; everything around it is soft, low-glare surface that recedes once the stream starts. Video always sits on pure black, framed by a hairline. The surrounding panels are calm Catppuccin tones (Mocha in the dark, Latte in the light) separated by tone rather than by rules, and the chrome speaks in muted text until it is needed.

The channel view is the reference implementation of this system. The project is mid-redesign: home, settings and multiview still carry an earlier, louder vocabulary (2px dark rules, black-weight headings, hard-edged unrounded buttons, drop-shadowed forms). Treat those as drift to migrate toward the channel view, not as precedent. Sign-in and sign-up are migrated and share the Auth Panel (see Components).

Density is moderate and touch-aware. In the stacked (portrait and mobile) layout, interactive targets grow to 44px; in the side-by-side `wide` layout they compact back to their natural size, because a desktop viewer is watching and not tapping.

**Key Characteristics:**
- Picture first: black-framed video, chrome that recedes.
- One accent (lavender) for action, live state and the single number that matters.
- Hairline 1px edges in the surface tone; no heavy rules.
- Bold, not black: weight 700 for titles, 500 for controls; 900 is the wordmark only.
- Flat surfaces; shadows only on things that float.
- Both themes are first-class and follow the OS unless the user picks one.

## Colors

A low-contrast Catppuccin shell (Mocha dark / Latte light) around a black video well, with lavender as the only accent. Every surface token exists in both themes as a CSS custom property (`--page`, `--panel`, …) on `:root`; components use the variable, never the hex.

### Primary
- **Projector Lavender** (`accent-dark` / `accent-light`): the one accent. Primary buttons (Follow, Watch, Sign up), the Live badge, the viewer count, the "Jump to latest" pill, the focus ring, the active-tab underline, and the dot in the wordmark. The Latte value is darkened from stock Catppuccin lavender so text on it stays legible.

### Neutral
- **Base** (`page-*`): the room itself, the page background behind everything.
- **Mantle** (`panel-*`): raised surfaces that hold content: the header, the stream info bar under the video, the chat column, popovers.
- **Crust** (`field-*`): inset surfaces such as inputs and quiet buttons, and the hover fill for outlined buttons.
- **Surface** (`skel-*`, `skel2-*`): loading placeholders and missing thumbnails; `skel2` doubles as the hover fill on quiet buttons.
- **Text** (`fg-*`): primary text, stream titles, chat message bodies.
- **Subtext** (`fg2-*`): secondary text such as channel and game lines, button labels on outlined buttons, timestamps and counts.
- **Overlay** (`fg3-*`): tertiary text: placeholders, empty-state hints, keyboard-shortcut keys.
- **Hairline** (`line2-*`): the default edge. 1px borders on the video frame, outlined buttons, inputs, popovers and the chat divider.
- **Overlay Rule** (`line-*`): the strong edge. Reserved for focused inputs; anywhere else it is legacy drift.

### Signal
- **Signal Red** (`danger-*`): errors, failed saves, and the chat "Disconnected" dot. Never decorative and never a selection marker.

### Video
- **Video Black** (`video-black`): the frame behind the player, the offline card and the multiview grid. Always black in both themes.
- **Scrim** (`video-scrim`): chips laid over video, such as uptime, quality and channel names in multiview.
- **Control Glass** (`video-control`, `video-control-edge`, `video-text`): the player's own buttons (PiP, quality, help). They use fixed neutral greys, not theme tokens, because they always sit on picture.

### Named Rules
**The One Light Rule.** Lavender is the only accent. If two lavender things compete in one region, one of them is wrong. Twitch purple is not part of this system; the unused `twitch` Tailwind colour should not be picked up. One sanctioned exception: the Auth Panel on sign-in and sign-up uses lavender as a surface. Inside it everything is `page`-coloured, so nothing else lavender competes there; the form beside it keeps lavender for its one primary button.

**The Red Means Broken Rule.** `danger` marks errors and lost connections only. Active tabs and current-page links use lavender (see Navigation).

**The Clamped Names Rule.** Twitch username colours are user data and arrive unchecked. They are rendered through `.uname`, which clamps lightness per theme (`--name-lmin` / `--name-lmax`) so every name stays readable. Never print a raw user colour as text.

## Typography

**Body Font:** the system UI sans stack (`ui-sans-serif, system-ui, sans-serif`)
**Numeric Font:** the system monospace stack, for uptimes and counters that tick

**Character:** native and unbranded. The type is whatever the viewer's OS reads best, which suits a self-hosted tool that runs on someone else's box. Hierarchy comes from weight and tone, not from size jumps.

### Hierarchy
- **Wordmark** (900, 1.25rem, -0.025em, lowercase): "streamwatch" followed by a lavender full stop.
- **Greeting** (900, scaled to its panel via `100cqi / 6`, clamped 2rem–6rem, 0.95, -0.04em, balanced): the Auth Panel greeting only, ending in a 45%-opacity full stop. It is the wordmark's device at poster size, which is why it shares weight 900.
- **Headline** (700, 1.5rem, 1.33): the channel name on the offline card and page titles.
- **Title** (700, 1rem, 1.5): the stream title in the info bar, truncated to one line.
- **Body** (400, 0.875rem, 1.43): chat, metadata lines, popover content. Chat lines wrap at word breaks.
- **Button** (500, 0.875rem): outlined and quiet controls. Primary buttons step up to 700.
- **Label** (700, 0.75rem, uppercase): the Live badge only.
- **Numeric** (400, 0.75rem, monospace): uptime and anything else that ticks, so the digits don't jitter.

### Named Rules
**The Bold-Not-Black Rule.** Titles are 700 and controls are 500. A heading at 900 outside the wordmark and the Auth Panel greeting is drift from the old vocabulary.

**The Uppercase Is Live Rule.** Uppercase belongs to the Live badge. Uppercase tracked eyebrows and form labels are legacy, so new work uses sentence-case Subtext.

## Layout

The channel view is a full-height app shell (`h-dvh`): header, then either a stacked column or a side-by-side row.

- **Stacked** (default, portrait and narrow): video at full width and 16:9, the info bar below, chat filling the remaining height under a hairline top border.
- **Side-by-side** (`wide`: at least 768px wide **and** at least 4:3 aspect): video grows to fill, and chat becomes a fixed 384px column with a hairline left border. The aspect condition keeps a tall tablet in the stacked layout.
- **Theater:** hiding chat lets the video take the whole area. A "Show chat" control on the video brings it back.

Spacing comes from a 4px base. Common steps are 8px (gaps between small controls), 12px (panel padding and gaps between groups) and 16px (the info bar's horizontal padding). Page-level surfaces such as home and settings use 32px horizontal padding on desktop.

Touch targets are 44px (`min-h-11`) in the stacked layout and natural size at `wide`.

## Elevation & Depth

Flat by default. Depth comes from tone: Base, then Mantle, then Crust, with the black video well as the deepest plane. Shadows mark things that float above the page and nothing else.

### Shadow Vocabulary
- **Float** (`box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`, Tailwind `shadow-lg`): popovers and menus (labels, account menu) and save toasts.
- **Lift** (`box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`, Tailwind `shadow`): the "Jump to latest" pill floating over chat.

### Named Rules
**The Only-Floaters-Cast Rule.** If it doesn't overlap other content, it has no shadow. Shadowed cards and forms on the home hero are drift.

## Shapes

Gently softened corners (4px) on every control, chip, input, popover and badge, and full circles for avatars, label dots and status dots. Edges are 1px Hairline. The video frame is a plain 1px Hairline rectangle around black. There is no clipping, skew or decorative geometry.

## Components

Controls are soft and recessive. They sit back in Subtext and Hairline until hovered or needed, so the stream keeps the attention. Only the primary action and the Live state carry colour.

### Buttons
- **Shape:** softened corners (4px).
- **Primary:** Projector Lavender fill, Base-coloured text, weight 700, 10px by 12px padding. For the single main action in a region (Follow, Watch, Sign up). Hover drops to 90% opacity.
- **Secondary (outlined):** transparent, 1px Hairline border, Subtext label at weight 500, same padding. Hover fills with Crust. Used for Multi-view, Labels and the Following state of Follow.
- **Quiet:** Crust fill, no border, small padding (2px by 8px at `wide`, larger when stacked). Hover deepens to `skel2`. Used for in-panel utilities such as Hide chat and reconnect.
- **On video:** Control Glass with a 1px edge in `video-control-edge`, at least 44px when stacked. Disabled drops to 40% opacity.
- **Focus:** one global ring, 2px lavender outline at a 2px offset, on every focusable element.

### Chips & Badges
- **Live badge:** Lavender fill, Base text, uppercase label, 4px by 8px. It sits top-left on the video next to the Scrim chips.
- **Video chips:** Scrim fill with white text. Uptime uses the numeric font.
- **Label dots:** 10px circles in the user's label colour, leading the label name or summary.

### Inputs / Fields
- **Style:** Crust fill, 1px Hairline border, 4px corners, Body text, Overlay placeholder.
- **Focus:** the border strengthens to Overlay Rule, and the global lavender ring shows on keyboard focus.

### Navigation
- **Header:** a Mantle bar holding the wordmark, a search field and the account menu (a native `<details>` popover).
- **Tabs (chat All/Mods):** text tabs. Inactive tabs are Subtext and turn Text on hover. The active tab is Text at weight 600 with a 2px Projector Lavender underline. The current red underline in chat and the header is drift.

### Stream Info Bar (signature)
The Mantle strip directly under the video. A 40px round avatar sits beside the stream title (Title, one line) and a Subtext line reading channel · game · **viewers** (the viewer count in lavender at weight 600). Actions sit on the right: secondary Multi-view and Labels, then the primary Follow. It wraps onto two lines on narrow screens rather than shrinking the actions.

### Offline Card (signature)
It fills the video well. The channel's offline image sits at 30% opacity on black, with a centred 80px avatar, Headline name and a status line. The last broadcast appears on a `black/60` panel. All text is white and neutral greys, because it is always on black.

### Auth Panel (signature)
`frontend/src/lib/AuthLayout.svelte`, shared by sign-in and sign-up. Two columns from `md` (5fr panel, 6fr form): a lavender panel with the small wordmark at the top and, at the bottom, the page's Greeting ("Welcome back." / "Make it yours.") over a one-line blurb in `page` text at 500. The form side sits on the page surface without a card: a Headline-sized `h1`, 48px fields, the primary button, then a hairline and the link to the other page. Below `md` the panel becomes a short band above the form. The single column is `minmax(0, 1fr)` so large text never pushes it wider than the screen.

### Popover
Mantle, a 1px Hairline border, 4px corners, Float shadow and Body text. It flips upward when there is no room below. It holds a compact search input at the top and checkbox rows with label dots.

## Do's and Don'ts

### Do:
- **Do** take the channel view (`frontend/src/routes/[channel]/+page.svelte`) as the reference when building or migrating any surface.
- **Do** use the theme variables (`bg-panel`, `text-fg2`, `border-line2`, …) for all chrome so both themes work automatically.
- **Do** keep the video well pure black with a 1px Hairline frame, in both themes.
- **Do** use 1px Hairline (`line2`) as the default border and 4px corners on controls.
- **Do** keep Lavender for the primary action, Live, the viewer count, focus and active state, plus the Auth Panel surface.
- **Do** grow touch targets to 44px in the stacked layout and let them compact at `wide`.
- **Do** render user-supplied colours through `.uname` so they clamp for contrast.

### Don't:
- **Don't** use 2px `border-line` rules, black-weight (900) headings, or unrounded hard-edged buttons. These are the legacy vocabulary still on home and settings.
- **Don't** put shadows on cards, forms or anything that doesn't float.
- **Don't** use `danger` red for selection, active tabs or decoration.
- **Don't** introduce Twitch purple (`#9146FF`) or Twitch branding.
- **Don't** add uppercase tracked eyebrows or form labels. Uppercase is for the Live badge.
- **Don't** theme the on-video controls. They stay Control Glass on picture.
