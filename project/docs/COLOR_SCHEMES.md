# Current design tokens

This page records the implementation, not alternative theme concepts. The app does not currently offer user-selectable color themes.

## Palette

The shared theme is a light-surface interface with purple as the primary brand color and cyan as the accent:

| Role | Token/value |
| --- | --- |
| Primary purple | `#9D4EDD` |
| Deep purple | `#7209B7` |
| Cyan accent | `#4CC9F0` |
| Secondary purple | `#B565F2` |
| Surface/background | Primarily white and light neutral surfaces |
| Photo-action accent | Some photo UI uses coral/red (`#FF4458`) |

Use the shared values in `theme/` when implementing new screens. A few components still use literal colors, so the table is a guide to the shared visual direction and not a guarantee that every screen is fully tokenized.

## Typography and visual treatment

- Inter is the primary typeface.
- The app uses rounded cards and controls, restrained shadows, and purple/cyan gradients in selected branding surfaces.
- The general screen canvas is light; the app is not currently a black-and-gold or dark-mode design.
- Color must not be the only indication of status or action; preserve icons, labels, and accessible names.

## Maintenance

When a token changes, update the corresponding `theme/` implementation and this page in the same change. Verify text contrast and key states on both Android and iOS. Do not copy the former illustrative dark-purple/gold snippets as current app styles.
