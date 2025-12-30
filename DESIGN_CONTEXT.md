# RTS Board Game - Design Context & Project Vision

**Purpose of this document:** This file contains the complete design history, decisions, and context of the project. Use it when starting a new conversation to understand the project's philosophy, architecture, and current state.

## Project Vision

### Core Concept
A browser-based RTS game that feels like a physical board game - emphasizing tactical decisions over speed, manual control over automation, and clarity over graphics.

### Target Experience
Players should feel like they're moving tokens on a board, not managing a frantic real-time system. Every action is deliberate, visible, and strategic.

### Design Pillars

1. **Prototyping First**
   - Test mechanics without graphics overhead
   - CSV-editable stats for rapid balance iteration
   - No build tools or complex frameworks
   - Focus on gameplay, not presentation

2. **Board Game Feel**
   - Manual unit deployment (not auto-spawn)
   - Manual structure placement
   - Worker commitment mechanics
   - Tactical retreat options
   - Grid-based visualization

3. **RTS Traditions**
   - Right-click smart actions (StarCraft-style)
   - Resource gathering and management
   - Production queues with time progression
   - Unit types with different capabilities

4. **Clarity and Feedback**
   - Visual highlighting for available actions
   - Clear mode indicators
   - Comprehensive error messages
   - Color-coded zones for different actions

## Architecture Overview

### File Structure
- **index.html**: Game interface with embedded CSV editor
- **game.js**: Core game logic and state management
- **ui.js**: Rendering and UI updates
- **styles.css**: Visual styling

### Key Design Patterns

**Mode System:**
```javascript
moveMode, deployMode, buildMode, resumeConstructionMode
```
- Modes entered via buttons
- Left-click confirms action in mode
- Right-click provides smart context action (no mode needed)
- Escape/Cancel buttons exit modes
- Selecting different entity cancels mode

**Highlighting System:**
```javascript
// Pre-calculate once per frame
reachableTiles, deployablePositions, buildablePositions, resumableStructures
// O(1) lookup per cell
```
- Green: Movement range
- Purple: Deploy zones
- Orange: Build zones (empty tiles)
- Amber: Resume zones (incomplete structures)

**Movement Preservation:**
```javascript
worker.movementBeforeBuild  // Saves movement when building starts
// Restored on stop (same turn) or cleared on turn boundary
```

## Major Design Decisions

### 1. Manual Unit Deployment (Not Auto-Spawn)

**Problem:** Auto-spawning units blocked adjacent tiles, caused stacking issues, reduced tactical control.

**Solution:** Units complete production → "Ready to Deploy" queue → player manually places them.

**Benefits:**
- Tactical positioning control
- No blocking/stacking issues
- Board game-like deliberate placement
- Clear visibility of ready units

**Implementation:**
- `structure.readyUnits` array
- Deploy button or right-click adjacent tile
- Purple zone highlighting for available positions

### 2. Manual Structure Placement

**Consistency:** Must match unit deployment pattern.

**Flow:**
1. Click "Build Barracks" → enters buildMode
2. Orange tiles highlight adjacent to worker
3. Click tile → structure placed there

**Benefits:**
- Tactical positioning (defend this side vs that side)
- Can block paths strategically
- Consistent with deployment UX

### 3. Worker Commitment Mechanic

**Decision:** Workers can't move while building - they're vulnerable but committed.

**Rationale:**
- Risk/reward: build near frontline vs safe but distant
- Strategic: protect your workers during construction
- Realistic: can't build and run simultaneously

**Movement Preservation:**
- Worker moves 1 tile, starts building → saves 2 movement
- Stop building → restores 2 movement (tactical retreat)
- Turn ends while building → clears saved movement
- Stop on fresh turn → gives full movement (new turn)

**Implementation Detail:**
```javascript
// Start building
worker.movementBeforeBuild = worker.movementLeft;
worker.movementLeft = 0;

// Stop building
if (movementBeforeBuild !== undefined) {
    movementLeft = movementBeforeBuild;  // Same turn
} else {
    movementLeft = stats.Movement;  // Fresh turn
}
delete movementBeforeBuild;
```

### 4. Resume Building Mechanic

**Problem:** Worker dies during construction → structure abandoned, resources lost.

**Solution:** Any worker can resume building from current progress.

**Key Decisions:**
- Structure persists at current buildProgress
- Structure stays visible with action='Building'
- Only one worker can build at a time (prevents conflicts)
- Progress continues from where it left off (not restart)

**UX Pattern:**
- Always highlight resumable structures (amber) when worker selected
- Button mode: Click [Resume Construction], then left-click structure
- Smart action: Right-click structure directly (no mode needed)

**Why both methods?**
- Button mode: Discovery for new players, precision
- Right-click: Speed for experienced players, natural RTS feel

### 5. Demolish Construction (50% Refund)

**Decision:** Players can cancel incomplete structures.

**Refund Rate:** 50% (not 100%) to prevent abuse.

**Rationale:**
- Allows repositioning with cost
- Strategic flexibility (need resources back urgently)
- Prevents total resource loss from abandoned structures
- 50% represents wasted labor/materials

**Edge Case:** Can demolish even without worker present (structure itself is selected).

### 6. Structure HP System

**Decision:** Start at 50% HP, complete to 100% (not incremental).

**Why not incremental?**
- Simpler implementation (no tracking HP per turn)
- Clear states: 50% = building, 100% = complete
- Still vulnerable during construction but not fragile (1 HP)

**Alternative considered:** HP increments each turn with buildProgress
- Rejected: Added complexity, not much gameplay benefit
- Current system: Clean, simple, sufficient

### 7. Pathfinding Implementation

**Method:** BFS flood-fill to find reachable tiles.

**Key Insight:** Manhattan distance for cost, not path length.
- Board game convention: charge straight-line distance
- Simplifies movement calculation
- Going around obstacles costs more tiles but same action points

**Performance:** 625x improvement by pre-calculating zones once per frame (not per cell).

### 8. Mode Consistency

**Pattern:** Button → Mode → Left-click
- Move: [Move] → moveMode → click tile
- Deploy: [Deploy Unit] → deployMode → click tile
- Build: [Build Structure] → buildMode → click tile
- Resume: [Resume Construction] → resumeConstructionMode → click structure

**Right-Click Smart Actions (no mode):**
- Unit + empty tile → Move
- Unit + resource → Gather
- Structure + empty tile → Deploy
- Worker + incomplete structure → Resume Building

**Cancel Options:**
- Escape key
- Cancel button (red)
- Select different entity

## Implementation Lessons

### What Worked Well

1. **Pre-calculated zones** - Massive performance win (625x faster)
2. **Object references** - Using `actionTarget = structure` not ID lookups
3. **Mode flags** - Clear state management with boolean flags
4. **Separate validation steps** - Specific error messages for each failure
5. **Movement preservation** - Simple property tracks complex state

### Edge Cases Handled

1. **Structure type deleted from CSV while building**
   - Validates stats exist, cancels building gracefully
   - Worker freed, no crash

2. **Worker dies while building**
   - Structure persists at current progress
   - Another worker can resume

3. **Multiple workers try same structure**
   - Check for existing builder before assigning
   - Prevents conflicts

4. **Turn boundary with saved movement**
   - Delete `movementBeforeBuild` on turn start
   - Prevents stale data from previous turn

5. **Resources change during build mode**
   - Validate resources TWICE (mode entry + placement)
   - Prevents negative resources

6. **Deleted unit type in ready queue**
   - Remove from queue even if stats missing
   - Prevents stuck button

7. **Shift-click escape hatch**
   - Can force turn end even with undeployed units
   - Emergency override if something stuck

### Bug That Was Tricky

**Resume Construction left-click not working:**
- Mode cancellation logic treated incomplete structures as "selectable entities"
- Canceled mode instead of letting click proceed to resume logic
- **Fix:** Special case in resume mode - don't cancel when clicking incomplete structure

**Movement restoration:**
- Initially gave full movement on stop (wrong)
- Didn't account for turn boundaries
- **Fix:** Check if `movementBeforeBuild` exists - if yes restore it, if no give full movement

## CSV-Based Game Balance

### Design Philosophy
All game balance lives in CSV tables - no hardcoded values in JavaScript.

### Why CSV?
- Non-programmers can balance the game
- Easy to import/export from spreadsheets
- Rapid iteration on stats
- Clear separation of data and logic

### Stat Categories

**Units:**
- Name, Type, HP, Movement, Attack, Range
- SilverCost, LumberCost, BuildTime
- CanGather (boolean), CanBuild (boolean)

**Structures:**
- Name, Type, HP, BuildTime
- SilverCost, LumberCost
- CanProduce (comma-separated unit types)

**Resources:**
- Name, Type, Amount
- DropoffAmount (yield per gather action)

### Validation
- Stats loaded into `gameState.stats` object
- Missing stats detected and logged
- Game continues gracefully with warnings

## Performance Optimizations

1. **Zone Pre-calculation**
   - Calculate once per frame, not per cell
   - 625 cells × 3 checks = 1,875 operations → 3 operations

2. **Set-based Lookups**
   - Use `Set` with `posKey(x, y)` for O(1) checks
   - Not array iteration (O(n))

3. **Object References**
   - `worker.actionTarget = structure` (direct reference)
   - Not `worker.actionTargetId` then `structures.find(...)` (O(n) lookup)

4. **Adjacency Checks**
   - Pre-calculate 4 adjacent positions
   - Reuse for multiple checks

5. **Turn Processing**
   - Single pass through units/structures
   - No nested loops where avoidable

## User Experience Philosophy

### Discovery vs Efficiency

**For new players:**
- Buttons visible and labeled
- Modes with visual feedback (zones)
- Error messages explain what went wrong
- Cancel buttons obvious

**For experienced players:**
- Right-click smart actions (fast)
- Escape key shortcuts
- Consistent patterns across modes
- Minimal clicks needed

### Visual Feedback Principles

1. **Always show available actions**
   - Amber highlights show resumable structures (even when not in mode)
   - Deploy zones show when structure has ready units
   - Move range shows when unit has movement

2. **Color consistency**
   - Green = movement (go here)
   - Purple = deployment (spawn here)
   - Orange = building (place here)
   - Amber = resume (continue this)
   - Red = cancel/demolish (danger)

3. **Feedback on actions**
   - Log messages for major events
   - Mode changes show cancel button
   - Progress displayed (2/5, 3/10)

### Error Handling

**Philosophy:** Tell user exactly what's wrong, not generic errors.

**Examples:**
- "Structure not adjacent to worker" (not "Invalid target")
- "Structure is already complete" (not "Cannot resume")
- "Another worker already building" (not "Action failed")

## Known Limitations & Future Work

### Current Limitations

1. **No combat resolution** - Damage system exists but not triggered
2. **No AI opponents** - Player vs player only
3. **No fog of war** - Full visibility
4. **No save/load** - Session-based only
5. **Single map** - 25×25 grid hardcoded

### Future Enhancements Discussed

**Hotkeys:**
- M = Move
- G = Gather  
- D = Deploy (cycle ready units)
- B = Build menu
- S = Stop
- Number keys for production hotkeys
- Only active when not editing CSV

**Combat System:**
- Attack animations (simple)
- Damage calculation with stats
- Range validation
- Death and removal

**Multiple Selection:**
- Drag to select multiple units
- Issue orders to group
- Formation movement

**AI Opponents:**
- Simple AI for testing balance
- Difficulty levels
- Basic strategies (rush, economy, defense)

**Map Features:**
- Terrain types (rough, water, etc.)
- Movement cost modifiers
- Vision blockers
- Height advantage

**Polish:**
- Sound effects
- Better visual tokens (SVG icons?)
- Animations for actions
- Particle effects for completion

### Ideas Not Pursued (Yet)

**Multiple workers speed up construction:**
- Would add coordination complexity
- Current system establishes baseline
- Could add later if needed

**Partial demolish refund based on progress:**
- 50% flat refund is simpler
- Could scale with buildProgress (1 - 0.5 * progress/total)
- Not critical for current prototype

**Ranged unit movement restrictions:**
- Attack move, hold position, patrol
- Too complex for current scope
- Could add with combat system

## Technical Debt & Refactoring Notes

### Areas That Could Be Improved

1. **Global Functions**
   - Many functions in global scope
   - Could namespace or use modules
   - Works fine for prototype scale

2. **Entity ID Generation**
   - Simple counter: `nextEntityId++`
   - Could use UUID for distributed systems
   - Fine for single-browser prototype

3. **State Mutation**
   - Direct mutation of gameState
   - Could use immutable patterns
   - Current approach is simple and clear

4. **Hardcoded Grid Size**
   - 25×25 grid baked in
   - Could parameterize
   - Not needed unless multiple maps

### Things That Should NOT Change

1. **Mode system** - Clean and extensible
2. **Zone highlighting** - Efficient and clear
3. **Movement preservation** - Elegant solution
4. **Object references** - Fast and simple
5. **CSV-based stats** - Exactly right for prototyping

## Project Context for New Conversations

### If Starting Fresh Chat

**What to provide:**
1. This file (DESIGN_CONTEXT.md)
2. Current game.js, ui.js, styles.css, index.html files
3. Specific problem or feature you're working on

**What I'll understand:**
- Project vision and philosophy
- Why decisions were made this way
- Edge cases already handled
- Patterns to follow for new features
- What's been tried and rejected

### Key Mantras

1. **"Board game feel"** - Manual, deliberate, tactical
2. **"Button → Mode → Left-click"** - Consistency in UX
3. **"Right-click smart action"** - Fast alternative
4. **"CSV-editable everything"** - Prototyping first
5. **"Pre-calculate zones"** - Performance pattern
6. **"Specific error messages"** - Clear feedback

### Current State (As of This Session)

**Working Systems:**
- ✅ Movement with pathfinding
- ✅ Resource gathering
- ✅ Production queues
- ✅ Manual unit deployment
- ✅ Manual structure placement
- ✅ Worker commitment mechanics
- ✅ Resume building
- ✅ Demolish construction
- ✅ Movement preservation
- ✅ Turn processing
- ✅ Right-click smart actions
- ✅ All mode cancellations
- ✅ Visual zone highlighting

**Not Yet Implemented:**
- ❌ Combat/attack mechanics
- ❌ AI opponents
- ❌ Hotkeys
- ❌ Multiple unit selection
- ❌ Fog of war
- ❌ Save/load

**Ready for:**
- Playtesting and balance iteration
- Adding combat system
- Implementing hotkeys
- Building more game content

## Reflection on Process

### What Made This Work

1. **Iterative design** - Build feature, test, refine, repeat
2. **Immediate feedback** - Quick prototyping reveals issues fast
3. **User perspective** - Constantly thinking "how will this feel?"
4. **Edge case hunting** - Actively looking for ways to break it
5. **Consistency first** - New features match existing patterns

### Design Insights

1. **Consistency is UX** - Resume Construction had to match Move pattern
2. **Always-on feedback** - Amber highlights show availability even when not in mode
3. **Two paths to action** - Button mode for precision, right-click for speed
4. **Error messages matter** - Specific feedback prevents frustration
5. **Performance enables UX** - Pre-calculated zones make highlighting practical

### Lessons Learned

1. **Start with the board game question** - What would this look like as physical pieces?
2. **Mode systems are powerful** - Clear state, clear actions, clear cancel
3. **Pre-calculate zones** - Never underestimate the cost of 625 iterations
4. **Object references > ID lookups** - Simple and fast
5. **Movement preservation is subtle** - Turn boundaries need special handling

## Final Notes

This is a prototype that became solid through iteration. The focus on "board game feel" shaped every decision - from manual deployment to worker commitment to demolish mechanics. The result is a game that feels deliberate and tactical rather than frantic.

The CSV-based stats system proved invaluable for rapid iteration. Being able to change unit costs, build times, and capabilities without touching code made testing balance ideas trivial.

The biggest technical win was the zone pre-calculation pattern. Once that was in place, adding new highlighting systems (resume zones, build zones) became straightforward.

The biggest UX win was consistency. When Resume Construction was made to follow the same pattern as Move/Deploy/Build, it clicked. Users expect patterns to repeat.

**This document should give any future conversation the full context to continue developing this project.**
