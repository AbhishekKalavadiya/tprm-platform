# Uniform Design & Implementation Guide

> A compact, actionable design system and migration plan your AI code generator can *follow* to make every page in your project consistent. Includes Tailwind + TypeScript-friendly tokens, component API patterns, migration scripts, and a PR checklist.

---

## 1. Objective (one line)

Make the UI/UX of the entire project uniform: spacing, height, font size, padding, colors, and layout. Replace scattered inline styles and inconsistent utilities with a single, compact design token set + component layer. Delete legacy design code only after backing up and migrating.

## 2. Non-negotiable rules for the generator

1. **Single source of truth**: All dimensions, fonts, colors, and spacing must come from the design tokens (Tailwind config + CSS variables). No hard-coded `px` / `rem` repeated in components.
2. **Prefer tokens over raw utilities**: Use named token classes (`btn`, `card`, `hstack`, `vstack`, `container`) or `@apply` with token utilities. Avoid arbitrary values in markup (like `mt-[17px]`).
3. **Atomic, composable components**: Every UI primitive (Button, Card, Input, FormRow, Grid) must accept size/variant props and map to tokens.
4. **Responsiveness by breakpoint tokens**: Use the same breakpoints across all pages (see config).
5. **Accessibility**: Color contrast, focus states, and semantic HTML are mandatory.
6. **Minimal variants**: Keep variants limited (e.g., `primary`, `secondary`, `ghost`) to stay compact.

## 3. Short design token set (compact)

We aim for a compact scale that balances flexibility and uniformity.

### Spacing scale (tailwind spacing keys -> meaning)
```
0: 0px
1: 4px
2: 8px
3: 12px
4: 16px
5: 20px
6: 24px
8: 32px
10: 40px
12: 48px
16: 64px
```
Use `p-4`, `py-3`, `gap-4`, etc. Do not introduce other numbers.

### Typography scale
```
xs: 12px / 1.333
sm: 14px / 1.428
base: 16px / 1.5
lg: 18px / 1.555
xl: 20px / 1.6
2xl: 24px
```
Base font-size = `16px` on `html`. Use `text-base`, `text-lg` etc. Line-heights should follow the second value.

### Radius and elevation
```
radius-sm: 4px
radius-md: 8px
radius-lg: 12px
shadow-sm, shadow-md (small, medium elevation)
```

### Color tokens (compact)
```
--color-bg: #ffffff
--color-surface: #f7f7f8
--color-primary: #0b74ff
--color-primary-600: #065edc
--color-muted: #6b7280
--color-text: #111827
--color-danger: #ef4444
--color-success: #16a34a
```

## 4. Tailwind configuration (recommended)

Place this into `tailwind.config.js` (or `tailwind.config.cjs`) and export for the generator to use.

```js
/** tailwind.config.js */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,html}'],
  theme: {
    container: { center: true, padding: '1rem' },
    screens: {
      sm: '640px',
      md: '768px',
      lg: '1024px',
      xl: '1280px',
    },
    fontSize: {
      xs: ['12px', '16px'],
      sm: ['14px', '20px'],
      base: ['16px', '24px'],
      lg: ['18px', '28px'],
      xl: ['20px', '28px'],
      '2xl': ['24px', '32px'],
    },
    spacing: {
      px: '1px',
      0: '0px',
      1: '4px',
      2: '8px',
      3: '12px',
      4: '16px',
      5: '20px',
      6: '24px',
      8: '32px',
      10: '40px',
      12: '48px',
      16: '64px',
    },
    borderRadius: {
      sm: '4px',
      md: '8px',
      lg: '12px',
      full: '9999px',
    },
    extend: {
      colors: {
        primary: {
          DEFAULT: 'var(--color-primary)',
          600: 'var(--color-primary-600)'
        },
        muted: 'var(--color-muted)',
        danger: 'var(--color-danger)',
      },
    },
  },
  plugins: [],
}
```

**Note for the generator:** Always map semantic token names (`primary`, `muted`) in components instead of hex codes.

## 5. CSS variables & global reset (src/styles/_tokens.css)

Create a single tokens file loaded at the top of the app.

```css
:root {
  --color-bg: #ffffff;
  --color-surface: #f7f7f8;
  --color-primary: #0b74ff;
  --color-primary-600: #065edc;
  --color-muted: #6b7280;
  --color-text: #111827;
  --base-font-size: 16px;
}

html { font-size: var(--base-font-size); }
body { background: var(--color-bg); color: var(--color-text); -webkit-font-smoothing:antialiased; }
```

Then import this in the root (`index.css` / `globals.css`) before Tailwind base.

## 6. Component API (React + TypeScript pattern)

**Principle**: keep components small and token-driven.

Example `Button` component:

```tsx
// Button.tsx
import React from 'react'

type Size = 'sm' | 'md' | 'lg'
type Variant = 'primary' | 'secondary' | 'ghost'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  size?: Size
  variant?: Variant
}

const sizeMap = {
  sm: 'text-sm px-3 py-2',
  md: 'text-base px-4 py-2',
  lg: 'text-lg px-5 py-3',
}

const variantMap = {
  primary: 'bg-primary text-white hover:bg-primary-600',
  secondary: 'bg-surface text-text border',
  ghost: 'bg-transparent text-text',
}

export function Button({ size = 'md', variant = 'primary', className = '', ...props }: ButtonProps) {
  return (
    <button className={`rounded-md ${sizeMap[size]} ${variantMap[variant]} focus:outline-none focus:ring-2 ${className}`} {...props} />
  )
}
```

**Generator rule:** Use `sizeMap` and `variantMap`. No direct px in JSX. All sizes map to Tailwind token classes.

## 7. Utility primitives (small set)

Create a `primitives.css` (or `ui/stack.tsx`) to avoid ad-hoc spacing in pages:

- `HStack` / `VStack` components that accept `gap` using the spacing tokens.
- `Container` component using the Tailwind container.
- `Row` / `Col` responsive layout utilities that map to `grid` + `gap-4`.

Example `HStack`:
```tsx
export const HStack = ({ gap = 4, children, className = '' }) => (
  <div className={`flex items-center gap-${gap} ${className}`}>{children}</div>
)
```

(Generator should only use allowed gap keys: `1,2,3,4,5,6,8,10,12,16`)

## 8. Responsive & layout rules

- Use `container` for page widths.
- Maximum content widths: `md` -> 720px, `lg` -> 1024px, `xl` -> 1280px.
- Grid columns: prefer `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3` for cards.
- For headers, keep height consistent: `h-16` for desktop, `h-14` for mobile.

## 9. Migration plan (automated-first, destructive-last)

**Important**: Do not delete current design code until you have a working branch and a backup.

Steps:
1. Create a branch: `git checkout -b design/uniform-system`
2. Backup current styles: `mkdir legacy-design-backup && git ls-files 'src/**/*.css' 'src/**/*.scss' 'src/**/*module.css' | xargs -I{} cp --parents {} legacy-design-backup/` (or similar Windows-friendly copy). Commit the backup.
3. Add tokens and Tailwind config changes, and import tokens in root.
4. Add component primitives and the UI library files.
5. Run automated codemods to replace common patterns:
   - Replace hard-coded classes to tokens (examples below).
   - Remove ad-hoc `style={{...}}` when they duplicate tokens.

### Example jscodeshift codemod (concept)
- Replace `className="pt-6 pb-6"` with `className="py-6"` (normalize).
- Replace `style={{ padding: '16px' }}` with `className="p-4"`.

(Provide codemod templates as separate files; the generator can create them.)

6. Run storybook or a visual diff tool to confirm changes.
7. Once confident, move legacy files out of `src` or delete them. Commit and open PR.

## 10. Example safe shell scripts

**Backup CSS** (Unix):
```bash
mkdir -p backups/legacy-styles
git ls-files 'src/**/*.{css,scss,less,module.css}' | xargs -I{} bash -c 'cp --parents "{}" backups/legacy-styles/ || true'
```

**Find inline styles** (scan):
```bash
# Find components using inline style prop (React)
grep -R "style={{" src | sed -n '1,200p'
```

**Replace inline px -> tokens (manual review required)**
```bash
# Example: replace style={{padding: '16px'}} -> add class p-4
# This is a hint: prefer codemod rather than blind sed replacement.
```

## 11. Linting, formatting & QA

- ESLint: keep `eslint-plugin-react`, `eslint-plugin-jsx-a11y`.
- Stylelint with Tailwind plugin: `stylelint-config-recommended`, `stylelint-config-tailwindcss`.
- `prettier` for formatting.
- Add `eslint-plugin-tailwindcss` to catch invalid utility usage.

## 12. Visual regression & tests

- Add Storybook and generate stories for all primitives + pages.
- Use Chromatic or Percy to capture snapshots and compare visually.
- Add a CI job that runs `npm run build` and Storybook snapshot checks.

## 13. PR checklist for the generator (automated PR template)

- [ ] Branch created from `main`.
- [ ] Tokens file added and imported at root.
- [ ] Tailwind config updated (no other config changes).
- [ ] All components use `sizeMap` / `variantMap` pattern.
- [ ] No inline `style={{}}` left except documented exceptions.
- [ ] No duplicate spacing values; only allowed spacing tokens used.
- [ ] Accessibility: buttons have `aria` attributes if needed; focus states present.
- [ ] Storybook stories added/updated.
- [ ] Visual regression snapshots added.

## 14. Examples: Before -> After

**Before:**
```jsx
<button style={{ padding: '10px 18px', borderRadius: '6px' }} className="bg-blue-500">Click</button>
```
**After:**
```jsx
<Button size="md" variant="primary">Click</Button>
```

Generator must produce `Button` implementation and replace instances project-wide.

## 15. Rules for the AI code generator to follow strictly

1. Create a small `ui/` folder: `ui/Button.tsx`, `ui/Card.tsx`, `ui/Layout/*`, `ui/primitives/*`.
2. Replace ad-hoc markup incrementally, file by file; prefer codemods with manual review commits.
3. Do not introduce new arbitrary spacing or font sizes outside tokens.
4. Keep code DRY: shared `className` maps and `cx()` utilities allowed.
5. For any design decision not covered here, default to the compact option (smaller spacing, smaller font) and keep consistency.

## 16. Minimal compact design guidelines (visual)

- Buttons: compact padding (`px-4 py-2`), `text-base`.
- Cards: `p-4 rounded-md shadow-sm`.
- Forms: `gap-3`, label `text-sm`, input `text-base` height `h-10`.
- Page-level spacing: `section` vertical spacing should use `py-8` (32px) between major sections.
- Header height: `h-16`; footer `py-6`.

## 17. Responsive & Dynamic Design System (Device Friendly by Default)

The UI must be fully responsive and adaptive across:
- Mobile devices (320px+)
- Tablets (640px–1024px)
- Laptops
- Large desktop screens
- Resized browser windows

This system follows a **mobile-first, fluid-first approach**.

### 17.1 Core Principles

1. **Mobile-first development**: All base styles apply to mobile first. Larger breakpoints enhance layout.
2. **Fluid typography using clamp() where needed**.
3. **Flexible layout using flex/grid instead of fixed widths**.
4. **Avoid fixed heights unless required (prefer min-h / auto)**.
5. **No hard-coded width in px except in tokens.**

---

### 17.2 Fluid Typography (Optional Enhancement for Headings)

For major headings, allow fluid scaling:

```css
h1 {
  font-size: clamp(1.5rem, 2vw + 1rem, 2.25rem);
}
```

Rule for generator:
- Use Tailwind text tokens for body text.
- Use `clamp()` only for hero headings or large marketing titles.

---

### 17.3 Layout Behavior Rules

#### Containers
- Always use `container mx-auto px-4`
- Never use fixed width like `w-[1200px]`

#### Sections
- Use `py-8 md:py-12`
- Horizontal padding: `px-4 md:px-6 lg:px-8`

#### Grids
Always mobile first:

```tsx
className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
```

Rule:
- 1 column on mobile
- 2 columns on tablet
- 3+ columns on desktop

---

### 17.4 Component Responsiveness Rules

#### Buttons
- Default size: `text-base px-4 py-2`
- On mobile: slightly smaller allowed using responsive modifiers:

Example:
```tsx
className="text-sm sm:text-base px-3 sm:px-4 py-2"
```

#### Forms
- Inputs full width: `w-full`
- Height: `h-10`
- Stack vertically on mobile using `flex-col`
- Horizontal alignment only on `md:` and above

Example:
```tsx
className="flex flex-col md:flex-row gap-3"
```

---

### 17.5 Avoid These Anti-Patterns

❌ `h-[600px]`
❌ `w-[1000px]`
❌ absolute positioning for layout structure
❌ font sizes different per page
❌ different padding logic per page

---

### 17.6 Adaptive Spacing Strategy

Use responsive spacing tokens:

Examples:
- `py-6 md:py-8`
- `gap-3 md:gap-4`
- `text-base md:text-lg`

Rule for generator:
Every major section must use at least one responsive modifier (`sm:`, `md:`, or `lg:`).

---

### 17.7 Dynamic Height Strategy

Instead of fixed heights:
- Use `min-h-screen` for full-page layouts
- Use `min-h-[calc(100vh-4rem)]` for layouts with header
- Allow content to define height naturally

---

### 17.8 Image & Media Responsiveness

Images must:
- Use `w-full`
- Use `h-auto`
- Use `object-cover` when cropping is needed
- Wrap inside responsive containers

Example:
```tsx
<img className="w-full h-auto rounded-md" />
```

---

### 17.9 Breakpoint Standard (Do Not Change)

```
sm: 640px
md: 768px
lg: 1024px
xl: 1280px
```

Generator must use these consistently across all pages.

---

### 17.10 Testing Requirements

Before merging:
- Test at 320px width
- Test at 768px width
- Test at 1024px width
- Test full screen desktop
- Test browser zoom at 80% and 125%

---

### 17.11 Golden Rule

If screen size changes, layout must adapt without breaking spacing rhythm or visual hierarchy.
No content should overflow horizontally.
No inconsistent spacing between pages.

---

## 18. Rollback plan

If something breaks:
- Revert to backup branch: `git checkout main && git reset --hard origin/main` or `git checkout design/uniform-system && git revert <commit>`.
- Restore backup folder `legacy-design-backup/` if files were deleted.

## 18. Deliverables for the AI code generator

1. `src/styles/_tokens.css` (CSS variables)
2. `tailwind.config.js` (config above)
3. `src/ui/` primitives: Button, Input, Card, HStack/VStack, Container
4. Codemod scripts (jscodeshift) to replace inline styles and normalize classNames
5. Storybook stories for each primitive
6. PR with the migration steps documented in the PR description

---

### Final notes (for the generator implementer)
- Be conservative with deletions. Always back up. Prefer moving legacy code to `legacy-design-backup/` rather than immediate deletion.
- Keep the design compact and consistent. Where trade-offs exist, choose the smaller spacing / font variant to remain compact and modern.
- This document is intentionally compact: use it as the single reference for any UI decision.

---

*If you want, I can also generate the initial `tailwind.config.js`, `src/styles/_tokens.css`, and the Button/Card components plus example codemods right away.*

