# Design Guidelines: Multiplayer Tank Battle Game

## Design Approach

**Selected Approach**: Reference-Based (Gaming UI)

Drawing inspiration from classic arcade games (Tank Wars, Battle City) combined with modern indie game aesthetics (Nuclear Throne, Enter the Gungeon). The interface prioritizes clarity during fast-paced gameplay while maintaining a cohesive retro-modern aesthetic.

**Key Design Principles**:
- High contrast for instant readability during action
- Minimal UI distraction during gameplay
- Clear visual hierarchy for critical game information
- Arcade-inspired but polished and contemporary

---

## Typography System

### Font Families
- **Primary**: Monospace font family (Courier New or similar) for authentic arcade feel
- **Accent**: Same monospace for consistency across all UI elements
- **Icon Labels**: Monospace to maintain cohesion

### Typography Hierarchy

**Menu/Lobby Screens**:
- Page Title: 3rem, bold, uppercase, wide letter-spacing (4px)
- Section Headers: 1.8rem, bold, uppercase, medium letter-spacing (2px)
- Body Text: 1.2rem, regular
- Button Text: 1.5rem, bold, uppercase
- Player List Items: 1.2rem, regular
- Status Messages: 1.2rem, regular, italic for emphasis

**Game Screen**:
- Countdown: 15rem, bold (center screen, brief display)
- Player Scores: 1.25rem, bold
- Power-up Labels: 1rem, regular
- HUD Elements: 1rem, bold

---

## Layout System

### Spacing Primitives
Using Tailwind units: **2, 4, 8, 12, 16, 20, 24, 32**

**Common Patterns**:
- Component padding: p-4 to p-8
- Section spacing: mb-8 to mb-12
- Button padding: px-8 py-4
- Gap between elements: gap-4 to gap-6
- Container margins: m-4 to m-8

### Grid Structure

**Menu/Lobby Layout**:
- Centered container: max-w-4xl, mx-auto
- Two-column split for main menu vs lobby:
  - Main menu section: Full width on mobile, 50% on tablet+
  - Player list section: Full width on mobile, 50% on tablet+
- Level selection grid: 5 columns (desktop), 3 (tablet), 2 (mobile)

**Game Layout**:
- Full viewport canvas (100vw × 100vh)
- HUD elements positioned absolutely at edges
- Score display: bottom-left, flex column, gap-2
- Power-up display: bottom-right, flex column, gap-2, align-end
- Countdown: absolute center with transform translate

---

## Component Library

### Navigation & Menu Components

**Main Menu Buttons**:
- Large, full-width clickable areas
- Substantial padding (py-5 px-8)
- Bold text with generous letter-spacing
- Sharp border-radius (5px for retro-modern feel)
- Subtle border (2px) for definition
- Scale transform on hover (1.05)

**Lobby Player List**:
- List items with full-width clickable area
- Generous padding (py-4 px-5)
- Bottom border separator (1px) between items
- Selected state: distinct background with border-left accent (4px)
- Hover state: background shift
- Empty state: muted styling, non-interactive

**Level Selection Grid**:
- Equal-sized square/rectangular buttons
- 3:2 aspect ratio recommended
- Grid with consistent gap (gap-4)
- Locked state: muted, cursor-not-allowed
- Unlocked state: bold, interactive
- Current level: special border treatment

### Game HUD Components

**Score Display**:
- Semi-transparent background (rgba overlay)
- Rounded corners (border-radius: 5px)
- Adequate padding (p-2 to p-3)
- Clear player identification (P1/P2 prefix)
- Bold score numbers

**Power-up Indicator**:
- Icon + text combination
- 24×24px icon size
- Rounded icon background
- Flex row layout with gap-2
- Semi-transparent container background

**Countdown Display**:
- Massive centered text
- Fade-in/fade-out transitions
- Scale animation (start large, shrink slightly)
- Text shadow for depth
- Pointer-events: none to prevent interaction blocking

### Modal & Overlay Components

**Invite Popup**:
- Fixed position overlay with darkened backdrop (rgba(0,0,0,0.85))
- Centered modal container with max-width
- Header + message + button group structure
- Padding: p-8 for container
- Border for definition (2px)
- Box-shadow for depth
- Button group: flex row with gap-5, center-justified

**Victory/Game Over Screen**:
- Similar overlay structure to invite popup
- Prominent title text (2rem+)
- Optional statistics display (kills, captures, etc.)
- Primary action button (Next Level/Return to Lobby)
- Celebratory or neutral tone depending on outcome

### Form Components

**Text Input** (for custom player names):
- Substantial height (min-h-12)
- Padding: px-4 py-3
- Border: 2px solid
- Border-radius: 5px
- Focus state: border thickness increase or glow effect
- Monospace font to match aesthetic

**Buttons**:
- Minimum padding: px-6 py-3
- Border-radius: 5px
- Font-weight: bold
- Text-transform: uppercase
- Transition: transform 0.2s, background 0.2s
- Hover: scale(1.05)
- Active: scale(0.98)
- Disabled: reduced opacity (0.5), cursor-not-allowed

---

## Game Canvas Elements

### Tank Rendering
- Width: 40px, Height: 30px
- Cannon: 5px wide × 35px long
- Outline stroke (2px) for definition against backgrounds
- Rotation anchor at center

### Shield Effect
- Circular overlay around tank
- Radius: tank width/2 + 10px buffer
- Semi-transparent fill (opacity: 0.3)
- Border stroke (3px, opacity: 0.8)
- No animation (performance)

### Projectiles
- Bullet: 5px radius circle, solid fill
- Laser: 4px stroke width, line cap: round
- Missile: chevron/arrow shape pointing forward

### Power-ups
- Size: 30×30px container
- Icon: 24×24px centered
- Circular or rounded-square container
- Subtle shadow below for floating effect
- Gentle vertical "bob" animation (2-4px amplitude)

### Map Elements
- Walls: Thick strokes (4-6px)
- Bases (CTF): Circular zones with semi-transparent fill
- Spawn points: Indicated by faint outline when player is dead

---

## Animations & Transitions

**Use Sparingly - Performance Critical**:

**Allowed**:
- Button hover scale: transform 0.2s
- Modal fade-in: opacity 0.3s
- Countdown pulse: opacity + scale 0.2s
- Power-up bob: continuous subtle vertical motion
- Menu transitions: opacity 0.3s

**Forbidden** (Performance):
- Particle effects (beyond simple explosions)
- Complex tank shadows
- Continuous glowing effects
- Background animations during gameplay

**Explosion Effect** (Client-side only):
- Initial burst: expanding circle from 0 to 60px
- Fade-out: opacity 1 → 0 over 500ms
- No particle sprites

---

## Responsive Behavior

### Breakpoints
- Mobile: < 768px (single column, stacked UI)
- Tablet: 768px - 1024px (reduced grid columns, compact HUD)
- Desktop: > 1024px (full layout)

### Game Canvas
- Always full viewport
- Scale canvas content to fit viewport while maintaining 16:9 aspect ratio
- Letterbox or pillarbox when necessary
- HUD elements scale proportionally with viewport

### Lobby/Menu
- Mobile: single column, full-width buttons
- Tablet: 2-column split (menu | lobby)
- Desktop: centered max-width container with side padding

---

## Accessibility Standards

- Focus indicators on all interactive elements (3px outline offset)
- Keyboard navigation for all menu interactions
- Tab order: top to bottom, left to right
- Sufficient contrast ratios for all text (WCAG AA minimum)
- Form labels properly associated with inputs
- Button states clearly distinguishable (default, hover, active, disabled)
- Error messages for network issues displayed prominently

---

## Images

**No images required for this game interface**. All visual elements are rendered programmatically via canvas (tanks, projectiles, effects) or use icon files (power-ups). The aesthetic is intentionally minimalist and code-driven to maintain the retro arcade feel and ensure optimal performance during real-time multiplayer gameplay.