# Building System Implementation

## Overview

Complete building mechanic with manual placement, worker commitment, and resume building functionality. Consistent with unit deployment system.

## Core Features

### 1. Build Mode (Manual Placement)

**Before:**
- Click "Build Barracks" → automatic placement in first available adjacent tile
- No control over positioning

**After:**
- Click "Build Barracks" → enters build mode
- Orange/brown tiles highlight adjacent to worker
- Click tile → places structure, worker starts building
- Selecting different unit → cancels build mode

**Visual:**
- Build zones: Orange/brown color (`#6a5040` background, `#aa8866` dashed outline)
- Deploy zones: Purple/blue color (`#5a5a6a` background, `#8a8aaa` dashed outline)
- Move zones: Green color (`#4a6a5a` background)

### 2. Worker Commitment

**During Construction:**
- Worker has `action='Building'` and `actionTarget` pointing to structure
- Worker's `movementLeft = 0` (cannot move)
- Worker is vulnerable but committed to building
- Only this worker increments the structure's buildProgress

**Turn Processing:**
```javascript
// Workers building don't regain movement
currentPlayerUnits.forEach(unit => {
    if (unit.action !== 'Building') {
        unit.movementLeft = stats.Movement;
    } else {
        unit.movementLeft = 0; // Committed to building
    }
});
```

**Building Progress:**
```javascript
// Only workers with action='Building' increment progress
currentPlayerUnits.forEach(unit => {
    if (unit.action === 'Building' && unit.actionTarget) {
        structure.buildProgress++;
        
        if (structure.buildProgress >= stats.BuildTime) {
            // Complete
            structure.hp = structure.maxHp;
            structure.action = 'Idle';
            unit.action = 'Idle';
            unit.actionTarget = null;
        }
    }
});
```

### 3. Worker Death / Abandonment

**When Worker Dies:**
- Structure remains on map at current buildProgress
- Structure stays in `action='Building'` state (incomplete)
- buildProgress does NOT increment (no worker assigned)
- Structure is visible but non-functional:
  - Cannot produce units
  - Incomplete HP
  - Appears as under construction

**Structure States:**
```javascript
action='Building' + buildProgress < BuildTime  // Under construction
action='Idle'                                   // Complete
```

### 4. Resume Building

**Detection:**
- When worker selected, check for adjacent incomplete structures
- `findAdjacentIncompleteStructure(x, y)` returns structure or null

**UI:**
- Shows "Resume Building [StructureName] (progress/total)" button
- Example: "Resume Building Barracks (3/5)"

**Functionality:**
```javascript
function resumeBuilding(structure) {
    const worker = gameState.selectedEntity;
    
    // Check adjacent
    // Check no other worker building it
    // Assign worker
    worker.action = 'Building';
    worker.actionTarget = structure;
    worker.movementLeft = 0;
    
    // Building continues from current progress
}
```

**Multi-Worker Prevention:**
- Only one worker can build a structure at a time
- When resuming, checks if another worker already assigned
- Prevents multiple workers incrementing progress simultaneously

### 5. Mode Cancellation

**Consistent with Deploy Mode:**
- Select different unit → cancels build mode
- Click empty tile → attempts to place structure
- Press Escape → cancels build mode with "Build cancelled" message

**Both Left-Click and Right-Click:**
- Clicking another unit cancels pending build and selects new unit
- Fluid UX - no need to manually cancel before switching

## Game State

```javascript
gameState = {
    buildMode: false,              // In build mode?
    buildStructureType: null,      // Structure type to build
    // ... other state
}
```

## Functions Added

### Core Functions
```javascript
startBuilding(structureType)           // Enter build mode
placeStructure(x, y)                   // Place structure at location
findAdjacentIncompleteStructure(x, y)  // Find incomplete structure to resume
resumeBuilding(structure)              // Assign worker to resume building
```

### Helper Updates
```javascript
selectEntity()      // Clears buildMode
clearSelection()    // Clears buildMode
handleCellClick()   // Handles build mode clicks
handleRightClick()  // Cancels build mode on entity click
```

## User Workflow

### New Building
```
1. Select worker
2. Click "Build Barracks" button
3. Orange tiles highlight adjacent to worker
4. Click desired tile
5. Resources deducted, structure placed
6. Worker committed (can't move, vulnerable)
7. Each turn: buildProgress++
8. BuildTime reached → structure completes, worker freed
```

### Resume Building (Worker Died)
```
1. Worker A building Barracks
2. Worker A dies (combat, etc.)
3. Barracks stays at buildProgress=3
4. Select Worker B
5. Move Worker B adjacent to incomplete Barracks
6. "Resume Building Barracks (3/5)" button appears
7. Click button
8. Worker B assigned, continues from 3
9. 2 more turns → Barracks completes
```

### Cancel Build Mode
```
Option 1: Select different unit (cancels and selects)
Option 2: Press Escape (cancels, keeps current selection)
Option 3: Complete the placement (click tile)
```

## Design Decisions

### Why Manual Placement?

**Tactical Significance:**
- Building on north vs south side affects defense
- Can block enemy paths
- Can protect resources
- Wall building strategies

**Board Game Feel:**
- You place the piece where you want it
- Deliberate, not automatic

**Consistency:**
- Works exactly like unit deployment
- Same interaction pattern
- Same visual feedback

### Why One Worker Per Structure?

**Simplicity:**
- Clear assignment: one worker → one structure
- No complex coordination rules
- Easy to understand progress

**Future Flexibility:**
- Can add "multiple workers speed up construction" later
- Current system establishes baseline
- Foundation for more complex mechanics

**Balance:**
- Worker is vulnerable during construction
- Risk/reward for building timing
- Strategic decision: protect worker or risk loss

### Why Resume Building?

**Realism:**
- Half-built structure doesn't vanish
- Makes sense that another worker can continue

**Gameplay:**
- Losing a worker mid-construction is setback, not total loss
- Creates interesting decisions (worth resuming?)
- Incomplete structures are visible weakness

**Complexity Trade-off:**
- Adds one button and one function
- But feels natural and intuitive
- Not arbitrary limitation

## Edge Cases Handled

### 1. Structure Type Deleted from CSV
- When checking structure: validates stats exist
- If missing: logs error, cancels building
- Structure stays but progress frozen

### 2. Worker Stops Building (Stop Action)
- Worker sets action='Idle'
- Structure stays at current progress
- Another worker can resume

### 3. Multiple Workers Available
- "Resume Building" only shows for one selected worker
- Function checks if structure already has builder
- Prevents double-assignment

### 4. No Adjacent Tiles Available
- Build button shown but placement will fail
- User clicks tile: "Must build adjacent to worker"
- Silent failure for invalid tiles

### 5. Resources Spent on Incomplete Build
- Resources deducted when structure placed
- If worker dies: resources already spent, structure exists
- Resuming is free (resources already paid)

## Technical Implementation

### Structure Creation
```javascript
const structure = {
    id: nextEntityId++,
    type: structureType,
    player: gameState.currentPlayer,
    x: x,
    y: y,
    hp: 1,                    // Starts with 1 HP
    maxHp: stats.HP,
    action: 'Building',        // Incomplete
    buildProgress: 0,          // Counts up to BuildTime
    productionQueue: [],
    productionProgress: 0,
    readyUnits: []
};
```

### Worker Assignment
```javascript
worker.action = 'Building';
worker.actionTarget = structure;  // Pointer to structure object
worker.movementLeft = 0;          // Can't move
```

### Progress Increment (Per Turn)
```javascript
if (unit.action === 'Building' && unit.actionTarget) {
    const structure = unit.actionTarget;
    structure.buildProgress++;
    
    if (structure.buildProgress >= stats.BuildTime) {
        // Complete
    }
}
```

### Completion
```javascript
structure.hp = structure.maxHp;
structure.action = 'Idle';
unit.action = 'Idle';
unit.actionTarget = null;
// Worker regains movement next turn
```

## Visual Feedback

### Colors
- **Green zones** (`#4a6a5a`): Movement range
- **Purple zones** (`#5a5a6a`): Unit deployment
- **Orange zones** (`#6a5040`): Structure placement

### UI States
- Build mode active: Orange tiles visible
- Worker building: Shows "Building" in sidebar, movement = 0
- Structure incomplete: Shows buildProgress in info
- Adjacent incomplete structure: "Resume Building" button appears

## Performance

**Optimizations:**
- Build zones pre-calculated once per frame (not per cell)
- Adjacent incomplete structure checked only when worker selected
- Structure assignment via pointer (not ID lookup)

**Complexity:**
- O(1) mode checks
- O(4) adjacent tile checks (4 directions)
- O(n) worker death (iterate units to find builder) - rare operation

## Testing Checklist

- [x] Enter build mode shows orange zones
- [x] Click tile places structure
- [x] Worker can't move while building
- [x] buildProgress increments each turn
- [x] Structure completes after BuildTime
- [x] Worker freed when structure completes
- [x] Worker death leaves incomplete structure
- [x] Resume building button appears
- [x] Resume building assigns worker correctly
- [x] Only one worker can build structure
- [x] Selecting different unit cancels build mode
- [x] Escape cancels build mode
- [x] Resources deducted on placement
- [x] Can't place on occupied tile
- [x] Can't place non-adjacent tile

## Future Enhancements

**Possible additions:**
1. Multiple workers accelerate construction (2 workers = 2x speed)
2. Workers can repair damaged structures
3. Structures can be demolished for partial refund
4. Construction materials can be salvaged from incomplete structures
5. Worker specialization (some build faster)

**Current system provides foundation for all of these.**

## Summary

The building system is now:
- ✅ Consistent with unit deployment
- ✅ Tactically significant (manual placement)
- ✅ Worker commitment (vulnerable, can't move)
- ✅ Resilient to worker death (resumable)
- ✅ Clear visual feedback (orange zones)
- ✅ Intuitive UX (cancellable, fluid)

**Result:** Complete, polished building mechanic ready for gameplay testing.
