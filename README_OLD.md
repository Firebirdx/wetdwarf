# RTS Board Game - UI Updates

## New Features

### Right-Click Context Actions

The game now supports intelligent right-click actions similar to StarCraft/Warcraft:

**When nothing is selected:**
- Right-click on your unit/structure → Selects it

**When a unit is selected:**
- Right-click empty tile → Moves there (if movement available)
- Right-click resource → Worker gathers from it (if adjacent and can gather)
- Right-click friendly unit → Selects that unit instead

**When a structure is selected:**
- Right-click adjacent empty tile → Deploys first ready unit there

**Key Difference from Left-Click:**
- **Left-click** = Always explicit selection or action confirmation
- **Right-click** = Smart context-aware action

### Unit Deployment System

Production now works like a board game:

1. **Units complete production** → Added to structure's "Ready to Deploy" queue
2. **Player selects structure** → Sees ready units in sidebar
3. **Two ways to deploy:**
   - Click "Deploy [UnitType]" button, then click adjacent tile
   - Right-click adjacent empty tile (deploys first ready unit)

**Benefits:**
- Tactical control over spawn position
- No auto-spawn blocking issues
- Clear visibility of what's ready
- More deliberate, board game-like feel

### Visual Feedback

- **Move targets** = Green-tinted tiles (when in move mode)
- **Deploy zones** = Purple-tinted with dashed outline (when in deploy mode)
- **Selected entity** = Yellow outline
- **Ready units** = Listed in sidebar with deploy buttons

## Control Summary

**Left-Click:**
- Select units/structures
- Confirm move/deploy location (when in those modes)

**Right-Click:**
- Smart context action (move, gather, deploy, select)
- Most natural for fast play

**Action Buttons:**
- Explicit control when you want to be precise
- Shows costs and requirements

## Next Steps for Hotkeys

When you're ready, hotkey implementation would add:
- M = Move
- G = Gather
- D = Deploy (cycles through ready units)
- S = Stop
- B = Build menu
- Number keys for production/building hotkeys

Hotkeys would only work when not editing the CSV table.