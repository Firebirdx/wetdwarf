# Resume Construction: Highlighting & Left-Click Bug Fix

## Issue 1: Highlighting Only in Mode ✅

**Problem:**
Resumable structures only highlighted when [Resume Construction] button clicked. No indication that right-click smart action is available.

**Solution:**
Always highlight resumable structures when worker with CanBuild selected.

**Before:**
```javascript
if (gameState.resumeConstructionMode && stats && stats.CanBuild) {
    // Only highlight in mode
}
```

**After:**
```javascript
if (stats && stats.Type === 'Unit' && stats.CanBuild) {
    // Always highlight when worker selected
    const incompleteStructures = findAdjacentIncompleteStructures(...);
    if (incompleteStructures.length > 0) {
        resumableStructures = new Set();
        // Add positions
    }
}
```

**User Experience:**

**Before:**
```
Select worker → no highlighting
Right-click structure → works but no visual indication it would work
```

**After:**
```
Select worker → amber highlights appear on incomplete structures
User sees: "Ah, I can right-click these to resume"
Right-click → resumes building
```

**Benefits:**
- Discoverability: User knows right-click smart action is available
- Consistency: Like how deploy zones show when structure with ready units selected
- Visual feedback: Clear indication of available actions

## Issue 2: Left-Click Resume Not Working - BUG FIXED ✅

### Root Cause

The mode cancellation logic was interfering with resume construction mode.

**What was happening:**

```
1. Click [Resume Construction] button
   → resumeConstructionMode = true ✓

2. Left-click incomplete structure
   → handleCellClick called

3. Mode cancellation check:
   if (resumeConstructionMode && entity && entity.player === currentPlayer) {
       // Structure is a "selectable entity"
       // Cancel mode and select it instead!
       resumeConstructionMode = false;
       selectEntity(entity);
       return;  // ← RETURNS HERE, never reaches resume logic!
   }

4. Resume logic never executed ✗
```

**The bug:** Incomplete structures are entities with `player === currentPlayer`, so the mode cancellation logic treated them as "different entities to select" and canceled the mode instead of letting the click proceed to the resume logic.

### The Fix

Added special case in mode cancellation: if in resume mode and clicking incomplete structure, DON'T cancel - let it proceed.

```javascript
if (gameState.resumeConstructionMode && entity) {
    const entityStats = gameState.stats[entity.type];
    
    // Check if this is an incomplete structure
    if (entityStats && entityStats.Type === 'Structure' && entity.action === 'Building') {
        // This is incomplete structure - let it proceed to resume logic
        // DON'T cancel mode here
    } else {
        // Not incomplete structure - normal mode cancellation
        if (entity && entity.player === currentPlayer) {
            // Cancel mode and select
        }
    }
}
```

**Flow now:**

```
1. Click [Resume Construction] button
   → resumeConstructionMode = true ✓

2. Left-click incomplete structure
   → handleCellClick called

3. Mode cancellation check:
   if (resumeConstructionMode && entity is incomplete structure) {
       // Don't cancel - let it proceed
   }

4. Resume logic executes:
   if (resumeConstructionMode) {
       // Validate worker, structure, adjacency
       resumeBuilding(entity); ✓
   }
```

### Code Structure

**Mode Cancellation (fixed):**
```javascript
if (gameState.moveMode || gameState.deployMode || gameState.buildMode || gameState.resumeConstructionMode) {
    
    if (gameState.resumeConstructionMode && entity) {
        // Special handling for resume mode
        if (entity is incomplete structure) {
            // Let it proceed to resume logic below
        } else {
            // Not incomplete structure - cancel if selecting different entity
            if (different selectable entity) {
                // Cancel mode, select entity
            }
        }
    } else {
        // Not in resume mode - normal cancellation
        if (different selectable entity) {
            // Cancel mode, select entity
        }
    }
    
    // Mode-specific actions
    if (gameState.moveMode) { ... }
    if (gameState.deployMode) { ... }
    if (gameState.buildMode) { ... }
    if (gameState.resumeConstructionMode) {
        // THIS NOW GETS REACHED ✓
        resumeBuilding(entity);
    }
}
```

## Testing Flow

**Highlighting:**
```
1. Select worker (not in any mode)
2. Amber highlights appear on adjacent incomplete structures
3. Indicates right-click availability
4. Right-click structure → resumes ✓
```

**Button Mode:**
```
1. Select worker
2. Amber highlights appear (from always-on highlighting)
3. Click [Resume Construction]
4. Highlights remain (still there)
5. Left-click highlighted structure → resumes ✓
6. Mode clears, worker assigned
```

**Mode Cancellation Still Works:**
```
1. Select worker
2. Click [Resume Construction]
3. Left-click different worker (not incomplete structure)
4. Mode cancels, new worker selected ✓
```

**Error Messages:**
```
1. Select worker
2. Click [Resume Construction]
3. Left-click completed structure
4. "Structure is already complete" ✓

5. Left-click non-adjacent structure
6. "Structure not adjacent to worker" ✓

7. Left-click empty space
8. "Click an incomplete structure to resume building" ✓
```

## Visual Flow

**Worker Selection:**
```
Select worker with CanBuild
  ↓
Amber highlights appear on adjacent incomplete structures
  ↓
User sees visual indication of available action
  ↓
Options:
  - Right-click structure → direct resume (smart action)
  - Click [Resume Construction] → enter button mode → left-click structure
```

**Button Mode:**
```
Click [Resume Construction]
  ↓
Amber highlights already visible (from always-on highlighting)
  ↓
Left-click highlighted structure
  ↓
Validation passes
  ↓
resumeBuilding(entity) called
  ↓
Worker assigned, mode cleared
```

## Summary

Both issues fixed:

1. ✅ **Always-on highlighting** - Shows resumable structures when worker selected
   - Indicates right-click smart action availability
   - Consistent with deploy zone behavior
   - Better discoverability

2. ✅ **Left-click bug fixed** - Mode cancellation no longer interferes
   - Special case for incomplete structures in resume mode
   - Mode proceeds to resume logic instead of canceling
   - Works reliably now

Result: Resume Construction works perfectly via both button mode (left-click) and smart action (right-click).
