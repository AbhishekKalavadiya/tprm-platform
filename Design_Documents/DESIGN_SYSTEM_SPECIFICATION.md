# Design System Specification for AI Code Generator

## Project Overview
This document defines the complete design system that must be applied uniformly across all pages, components, and features of the application. All existing inconsistent styling must be removed and replaced with these specifications.

## Critical Instructions for Implementation

### Mandatory Actions
1. Delete all existing component-specific styling that deviates from this specification
2. Remove all inline styles and one-off CSS customizations
3. Apply these specifications uniformly across every page without exception
4. Use only the defined design tokens and spacing scale
5. Maintain strict adherence to the layout patterns defined below

### Code Generation Rules
- Never create custom spacing values outside the defined scale
- Never use arbitrary font sizes or colors
- Always reference the design tokens defined in this document
- Implement components following the exact patterns specified
- Test every page against this specification before considering it complete

---

## 1. Design Tokens

### Color Palette
```typescript
const colors = {
  primary: {
    50: '#f0f9ff',
    100: '#e0f2fe',
    200: '#bae6fd',
    300: '#7dd3fc',
    400: '#38bdf8',
    500: '#0ea5e9',  // Main primary
    600: '#0284c7',
    700: '#0369a1',
    800: '#075985',
    900: '#0c4a6e',
  },
  neutral: {
    50: '#fafafa',
    100: '#f5f5f5',
    200: '#e5e5e5',
    300: '#d4d4d4',
    400: '#a3a3a3',
    500: '#737373',
    600: '#525252',
    700: '#404040',
    800: '#262626',
    900: '#171717',
  },
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#3b82f6',
}
```

### Typography Scale
```typescript
const typography = {
  fontFamily: {
    primary: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    mono: "'JetBrains Mono', 'Courier New', monospace",
  },
  fontSize: {
    xs: '0.75rem',      // 12px
    sm: '0.875rem',     // 14px
    base: '1rem',       // 16px
    lg: '1.125rem',     // 18px
    xl: '1.25rem',      // 20px
    '2xl': '1.5rem',    // 24px
    '3xl': '1.875rem',  // 30px
    '4xl': '2.25rem',   // 36px
    '5xl': '3rem',      // 48px
  },
  fontWeight: {
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },
  lineHeight: {
    tight: 1.25,
    normal: 1.5,
    relaxed: 1.75,
  },
}
```

### Spacing Scale
```typescript
const spacing = {
  0: '0',
  1: '0.25rem',   // 4px
  2: '0.5rem',    // 8px
  3: '0.75rem',   // 12px
  4: '1rem',      // 16px
  5: '1.25rem',   // 20px
  6: '1.5rem',    // 24px
  8: '2rem',      // 32px
  10: '2.5rem',   // 40px
  12: '3rem',     // 48px
  16: '4rem',     // 64px
  20: '5rem',     // 80px
  24: '6rem',     // 96px
}
```

### Border Radius
```typescript
const borderRadius = {
  none: '0',
  sm: '0.25rem',    // 4px
  md: '0.375rem',   // 6px
  lg: '0.5rem',     // 8px
  xl: '0.75rem',    // 12px
  '2xl': '1rem',    // 16px
  full: '9999px',
}
```

### Shadows
```typescript
const shadows = {
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
  md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
  lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
  xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
}
```

---

## 2. Layout Standards

### Container Specifications
```typescript
const layout = {
  container: {
    maxWidth: '1280px',
    padding: {
      mobile: spacing[4],      // 16px
      tablet: spacing[6],      // 24px
      desktop: spacing[8],     // 32px
    },
    margin: '0 auto',
  },
  
  section: {
    paddingY: {
      mobile: spacing[12],     // 48px
      desktop: spacing[16],    // 64px
    },
  },
}
```

### Grid System
```typescript
const grid = {
  columns: 12,
  gap: {
    mobile: spacing[4],        // 16px
    tablet: spacing[6],        // 24px
    desktop: spacing[8],       // 32px
  },
}
```

### Breakpoints
```typescript
const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
}
```

---

## 3. Component Specifications

### Button Component
```typescript
// Primary Button
const buttonPrimary = {
  padding: `${spacing[3]} ${spacing[6]}`,     // 12px 24px
  fontSize: typography.fontSize.base,          // 16px
  fontWeight: typography.fontWeight.medium,    // 500
  borderRadius: borderRadius.lg,               // 8px
  backgroundColor: colors.primary[500],
  color: '#ffffff',
  height: '44px',
  minWidth: '120px',
  transition: 'all 0.2s ease-in-out',
  
  hover: {
    backgroundColor: colors.primary[600],
    transform: 'translateY(-1px)',
    boxShadow: shadows.md,
  },
  
  disabled: {
    backgroundColor: colors.neutral[300],
    cursor: 'not-allowed',
    opacity: 0.6,
  },
}

// Secondary Button
const buttonSecondary = {
  ...buttonPrimary,
  backgroundColor: 'transparent',
  color: colors.primary[500],
  border: `2px solid ${colors.primary[500]}`,
  
  hover: {
    backgroundColor: colors.primary[50],
    borderColor: colors.primary[600],
    color: colors.primary[600],
  },
}

// Small Button Variant
const buttonSmall = {
  padding: `${spacing[2]} ${spacing[4]}`,      // 8px 16px
  fontSize: typography.fontSize.sm,            // 14px
  height: '36px',
  minWidth: '100px',
}
```

### Input Fields
```typescript
const inputField = {
  height: '44px',
  padding: `${spacing[3]} ${spacing[4]}`,      // 12px 16px
  fontSize: typography.fontSize.base,          // 16px
  fontWeight: typography.fontWeight.normal,    // 400
  borderRadius: borderRadius.lg,               // 8px
  border: `1px solid ${colors.neutral[300]}`,
  backgroundColor: '#ffffff',
  lineHeight: typography.lineHeight.normal,
  
  focus: {
    borderColor: colors.primary[500],
    outline: 'none',
    boxShadow: `0 0 0 3px ${colors.primary[100]}`,
  },
  
  error: {
    borderColor: colors.error,
    boxShadow: `0 0 0 3px rgba(239, 68, 68, 0.1)`,
  },
  
  disabled: {
    backgroundColor: colors.neutral[100],
    cursor: 'not-allowed',
    opacity: 0.6,
  },
}

// Label for Input
const inputLabel = {
  fontSize: typography.fontSize.sm,            // 14px
  fontWeight: typography.fontWeight.medium,    // 500
  color: colors.neutral[700],
  marginBottom: spacing[2],                    // 8px
  display: 'block',
}
```

### Card Component
```typescript
const card = {
  backgroundColor: '#ffffff',
  borderRadius: borderRadius.xl,               // 12px
  padding: spacing[6],                         // 24px
  boxShadow: shadows.md,
  border: `1px solid ${colors.neutral[200]}`,
  
  hover: {
    boxShadow: shadows.lg,
    transform: 'translateY(-2px)',
    transition: 'all 0.3s ease-in-out',
  },
}

// Card Header
const cardHeader = {
  marginBottom: spacing[4],                    // 16px
  paddingBottom: spacing[4],                   // 16px
  borderBottom: `1px solid ${colors.neutral[200]}`,
}

// Card Title
const cardTitle = {
  fontSize: typography.fontSize['2xl'],        // 24px
  fontWeight: typography.fontWeight.semibold,  // 600
  color: colors.neutral[900],
  lineHeight: typography.lineHeight.tight,
}

// Card Body
const cardBody = {
  fontSize: typography.fontSize.base,          // 16px
  color: colors.neutral[700],
  lineHeight: typography.lineHeight.relaxed,
}
```

### Modal Component
```typescript
const modal = {
  overlay: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    position: 'fixed',
    inset: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing[4],
    zIndex: 1000,
  },
  
  content: {
    backgroundColor: '#ffffff',
    borderRadius: borderRadius.xl,             // 12px
    boxShadow: shadows.xl,
    maxWidth: '600px',
    width: '100%',
    maxHeight: '90vh',
    overflow: 'auto',
  },
  
  header: {
    padding: spacing[6],                       // 24px
    borderBottom: `1px solid ${colors.neutral[200]}`,
  },
  
  title: {
    fontSize: typography.fontSize['2xl'],      // 24px
    fontWeight: typography.fontWeight.semibold, // 600
    color: colors.neutral[900],
  },
  
  body: {
    padding: spacing[6],                       // 24px
  },
  
  footer: {
    padding: spacing[6],                       // 24px
    borderTop: `1px solid ${colors.neutral[200]}`,
    display: 'flex',
    gap: spacing[3],                           // 12px
    justifyContent: 'flex-end',
  },
}
```

### Navigation Bar
```typescript
const navbar = {
  height: '64px',
  backgroundColor: '#ffffff',
  borderBottom: `1px solid ${colors.neutral[200]}`,
  padding: `${spacing[4]} ${spacing[8]}`,      // 16px 32px
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  position: 'sticky',
  top: 0,
  zIndex: 100,
  boxShadow: shadows.sm,
}

// Navigation Link
const navLink = {
  fontSize: typography.fontSize.base,          // 16px
  fontWeight: typography.fontWeight.medium,    // 500
  color: colors.neutral[700],
  padding: `${spacing[2]} ${spacing[4]}`,      // 8px 16px
  borderRadius: borderRadius.md,               // 6px
  transition: 'all 0.2s ease-in-out',
  
  hover: {
    color: colors.primary[500],
    backgroundColor: colors.primary[50],
  },
  
  active: {
    color: colors.primary[600],
    backgroundColor: colors.primary[100],
    fontWeight: typography.fontWeight.semibold,
  },
}
```

### Table Component
```typescript
const table = {
  width: '100%',
  borderCollapse: 'collapse',
  backgroundColor: '#ffffff',
  borderRadius: borderRadius.lg,               // 8px
  overflow: 'hidden',
  boxShadow: shadows.sm,
}

// Table Header
const tableHeader = {
  backgroundColor: colors.neutral[50],
  
  th: {
    padding: `${spacing[4]} ${spacing[6]}`,    // 16px 24px
    fontSize: typography.fontSize.sm,          // 14px
    fontWeight: typography.fontWeight.semibold, // 600
    color: colors.neutral[700],
    textAlign: 'left',
    borderBottom: `2px solid ${colors.neutral[200]}`,
  },
}

// Table Row
const tableRow = {
  borderBottom: `1px solid ${colors.neutral[200]}`,
  
  hover: {
    backgroundColor: colors.neutral[50],
  },
  
  td: {
    padding: `${spacing[4]} ${spacing[6]}`,    // 16px 24px
    fontSize: typography.fontSize.base,        // 16px
    color: colors.neutral[900],
  },
}
```

### Alert Component
```typescript
const alert = {
  padding: spacing[4],                         // 16px
  borderRadius: borderRadius.lg,               // 8px
  fontSize: typography.fontSize.base,          // 16px
  display: 'flex',
  gap: spacing[3],                             // 12px
  alignItems: 'flex-start',
  
  success: {
    backgroundColor: '#d1fae5',
    borderLeft: `4px solid ${colors.success}`,
    color: '#065f46',
  },
  
  warning: {
    backgroundColor: '#fef3c7',
    borderLeft: `4px solid ${colors.warning}`,
    color: '#92400e',
  },
  
  error: {
    backgroundColor: '#fee2e2',
    borderLeft: `4px solid ${colors.error}`,
    color: '#991b1b',
  },
  
  info: {
    backgroundColor: '#dbeafe',
    borderLeft: `4px solid ${colors.info}`,
    color: '#1e40af',
  },
}
```

---

## 4. Page Layout Templates

### Standard Page Layout
```typescript
const pageLayout = {
  wrapper: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
  },
  
  header: {
    // Uses navbar specification above
  },
  
  main: {
    flex: 1,
    paddingTop: spacing[8],                    // 32px
    paddingBottom: spacing[16],                // 64px
  },
  
  footer: {
    backgroundColor: colors.neutral[900],
    color: '#ffffff',
    padding: `${spacing[12]} ${spacing[8]}`,   // 48px 32px
    marginTop: 'auto',
  },
}
```

### Content Section
```typescript
const contentSection = {
  marginBottom: spacing[12],                   // 48px
  
  heading: {
    fontSize: typography.fontSize['3xl'],      // 30px
    fontWeight: typography.fontWeight.bold,    // 700
    color: colors.neutral[900],
    marginBottom: spacing[3],                  // 12px
    lineHeight: typography.lineHeight.tight,
  },
  
  subheading: {
    fontSize: typography.fontSize.lg,          // 18px
    color: colors.neutral[600],
    marginBottom: spacing[8],                  // 32px
    lineHeight: typography.lineHeight.normal,
  },
  
  content: {
    fontSize: typography.fontSize.base,        // 16px
    color: colors.neutral[700],
    lineHeight: typography.lineHeight.relaxed,
  },
}
```

### Form Layout
```typescript
const formLayout = {
  maxWidth: '600px',
  margin: '0 auto',
  
  fieldGroup: {
    marginBottom: spacing[6],                  // 24px
  },
  
  fieldset: {
    border: 'none',
    padding: 0,
    margin: 0,
  },
  
  legend: {
    fontSize: typography.fontSize.lg,          // 18px
    fontWeight: typography.fontWeight.semibold, // 600
    color: colors.neutral[900],
    marginBottom: spacing[4],                  // 16px
  },
  
  buttonGroup: {
    display: 'flex',
    gap: spacing[3],                           // 12px
    justifyContent: 'flex-end',
    marginTop: spacing[8],                     // 32px
  },
}
```

---

## 5. Spacing and Alignment Rules

### Vertical Spacing Rules
1. Section padding (top and bottom): Use spacing[12] on mobile, spacing[16] on desktop
2. Between major components: Use spacing[8] or spacing[10]
3. Between related elements: Use spacing[4] or spacing[6]
4. Between tightly coupled elements: Use spacing[2] or spacing[3]
5. Between text lines: Use lineHeight.relaxed for body text, lineHeight.normal for UI text

### Horizontal Spacing Rules
1. Container padding: Use spacing[4] on mobile, spacing[6] on tablet, spacing[8] on desktop
2. Between buttons in a group: Use spacing[3]
3. Between form fields horizontally: Use spacing[4]
4. Grid gaps: Use spacing[4] on mobile, spacing[6] on tablet, spacing[8] on desktop

### Alignment Rules
1. All text inputs must be left-aligned
2. All buttons in forms must be right-aligned unless specified otherwise
3. All headings must be left-aligned by default
4. All card content must have consistent internal padding of spacing[6]
5. All modals must be center-aligned on screen

---

## 6. Responsive Design Rules

### Mobile First Approach
All components must be designed for mobile first, then enhanced for larger screens.

### Breakpoint Behavior
```typescript
const responsiveRules = {
  mobile: {
    // Default: 320px - 639px
    fontSize: 'Use base scale',
    padding: 'Use smaller values (spacing[4])',
    gridColumns: 1,
    containerPadding: spacing[4],
  },
  
  tablet: {
    // 640px - 1023px
    fontSize: 'Same as mobile',
    padding: 'Increase to spacing[6]',
    gridColumns: '2 or 3 depending on content',
    containerPadding: spacing[6],
  },
  
  desktop: {
    // 1024px and above
    fontSize: 'Same as mobile/tablet',
    padding: 'Increase to spacing[8]',
    gridColumns: '3 or 4 depending on content',
    containerPadding: spacing[8],
  },
}
```

### Component Stacking Rules
1. On mobile, all components stack vertically with full width
2. On tablet, use two-column layout where appropriate
3. On desktop, use three or four-column layout for card grids
4. Navigation collapses to hamburger menu below 768px

---

## 7. Accessibility Requirements

### Color Contrast
1. All text must have minimum contrast ratio of 4.5:1 for normal text
2. Large text (18px+ or 14px+ bold) must have minimum 3:1 contrast ratio
3. Interactive elements must have 3:1 contrast ratio with surrounding content

### Focus States
```typescript
const focusState = {
  outline: `2px solid ${colors.primary[500]}`,
  outlineOffset: '2px',
  borderRadius: borderRadius.md,
}
```

### Interactive Element Sizing
1. All clickable elements must be minimum 44x44px touch target
2. Form inputs must be minimum 44px height
3. Buttons must be minimum 44px height for primary actions

### Keyboard Navigation
1. All interactive elements must be keyboard accessible
2. Tab order must be logical and follow visual flow
3. Focus states must be clearly visible

---

## 8. Animation and Transition Standards

### Timing Functions
```typescript
const transitions = {
  fast: '150ms ease-in-out',
  normal: '200ms ease-in-out',
  slow: '300ms ease-in-out',
}
```

### Allowed Animations
1. Button hover: transform translateY, background color, box shadow
2. Card hover: transform translateY, box shadow
3. Modal open/close: opacity and scale
4. Page transitions: opacity only
5. Loading states: opacity pulse or spinner rotation

### Animation Rules
1. Never animate layout properties (width, height, top, left) for performance
2. Prefer transform and opacity for smooth animations
3. Keep animations under 300ms for UI responsiveness
4. Use reduced motion media query for accessibility

---

## 9. Implementation Checklist

### Before Starting
- [ ] Review entire design system specification
- [ ] Identify all existing pages and components
- [ ] Create backup of current codebase

### During Implementation
- [ ] Remove all custom spacing values
- [ ] Replace all custom colors with design tokens
- [ ] Update all typography to use defined scale
- [ ] Apply consistent component patterns
- [ ] Ensure all spacing follows defined scale
- [ ] Test responsive behavior at all breakpoints
- [ ] Verify accessibility requirements

### After Implementation
- [ ] Audit all pages for consistency
- [ ] Measure and verify spacing matches specification
- [ ] Test keyboard navigation
- [ ] Test color contrast ratios
- [ ] Verify responsive behavior
- [ ] Document any deviations with justification

---

## 10. Tailwind CSS Configuration

### tailwind.config.js
```javascript
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
        },
        neutral: {
          50: '#fafafa',
          100: '#f5f5f5',
          200: '#e5e5e5',
          300: '#d4d4d4',
          400: '#a3a3a3',
          500: '#737373',
          600: '#525252',
          700: '#404040',
          800: '#262626',
          900: '#171717',
        },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'Courier New', 'monospace'],
      },
      fontSize: {
        xs: '0.75rem',
        sm: '0.875rem',
        base: '1rem',
        lg: '1.125rem',
        xl: '1.25rem',
        '2xl': '1.5rem',
        '3xl': '1.875rem',
        '4xl': '2.25rem',
        '5xl': '3rem',
      },
      spacing: {
        1: '0.25rem',
        2: '0.5rem',
        3: '0.75rem',
        4: '1rem',
        5: '1.25rem',
        6: '1.5rem',
        8: '2rem',
        10: '2.5rem',
        12: '3rem',
        16: '4rem',
        20: '5rem',
        24: '6rem',
      },
      borderRadius: {
        sm: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '0.75rem',
        '2xl': '1rem',
      },
      boxShadow: {
        sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        md: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
        lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
        xl: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
      },
    },
  },
}
```

---

## 11. Common Component Examples

### Example: Primary Button (React + Tailwind)
```tsx
<button className="h-11 min-w-[120px] px-6 py-3 text-base font-medium rounded-lg bg-primary-500 text-white transition-all duration-200 hover:bg-primary-600 hover:-translate-y-0.5 hover:shadow-md disabled:bg-neutral-300 disabled:cursor-not-allowed disabled:opacity-60">
  Click Me
</button>
```

### Example: Input Field with Label
```tsx
<div className="mb-6">
  <label className="block mb-2 text-sm font-medium text-neutral-700">
    Email Address
  </label>
  <input 
    type="email"
    className="h-11 w-full px-4 py-3 text-base border border-neutral-300 rounded-lg focus:border-primary-500 focus:outline-none focus:ring-3 focus:ring-primary-100 disabled:bg-neutral-100 disabled:cursor-not-allowed"
    placeholder="Enter your email"
  />
</div>
```

### Example: Card Component
```tsx
<div className="bg-white rounded-xl p-6 shadow-md border border-neutral-200 transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5">
  <div className="mb-4 pb-4 border-b border-neutral-200">
    <h2 className="text-2xl font-semibold text-neutral-900 leading-tight">
      Card Title
    </h2>
  </div>
  <div className="text-base text-neutral-700 leading-relaxed">
    Card content goes here with consistent spacing and typography.
  </div>
</div>
```

---

## 12. Quality Assurance Guidelines

### Visual Consistency Checks
1. Compare spacing between similar elements across different pages
2. Verify font sizes match specifications exactly
3. Ensure color values match design tokens
4. Check border radius consistency
5. Validate shadow usage across components

### Measurement Tools
Use browser developer tools to verify:
- Computed padding and margin values
- Font size and line height
- Color hex values
- Element dimensions

### Cross-Browser Testing
Test in the following browsers minimum:
- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

### Device Testing
Test on the following viewports minimum:
- Mobile: 375px, 414px
- Tablet: 768px, 1024px
- Desktop: 1280px, 1920px

---

## 13. Documentation and Maintenance

### Code Comments
Add comments in code to reference this specification:
```typescript
// Design System: Primary Button Specification
// Reference: Section 3 - Component Specifications
```

### Version Control
Track design system changes with semantic versioning. Any modification to this specification requires version update and changelog entry.

### Update Process
1. Propose changes through formal review process
2. Update this specification document
3. Implement changes across all affected components
4. Update version number and changelog
5. Communicate changes to development team

---

## 14. Error Prevention Rules

### Prohibited Practices
1. Never use arbitrary values like `p-[17px]` or `text-[15px]`
2. Never create one-off color values outside the palette
3. Never use inline styles for spacing or typography
4. Never mix spacing scales (stick to defined tokens)
5. Never create custom font sizes between defined values

### Required Practices
1. Always use design tokens from configuration
2. Always reference this specification before creating new components
3. Always test components at all breakpoints before considering complete
4. Always use semantic HTML elements appropriately
5. Always validate accessibility requirements

---

## Conclusion

This design system specification provides complete guidelines for creating a uniform, professional, and accessible user interface. Every AI code generator must strictly adhere to these specifications when generating or modifying code for this project.

The compact design approach emphasizes consistent spacing, clear typography hierarchy, and cohesive component patterns that create a polished user experience across all pages and features.

### Key Principles to Remember:
1. Consistency is paramount - use only defined values
2. Spacing must follow the specified scale without exception
3. Typography must match exact specifications
4. Components must be implemented according to defined patterns
5. Accessibility requirements are non-negotiable
6. Responsive behavior must follow mobile-first approach

By following this specification precisely, the resulting application will have a professional, cohesive appearance with excellent usability and accessibility.
