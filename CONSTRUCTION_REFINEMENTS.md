# Construction System Refinements

## Changes Implemented

### 1. 50% Resource Refund on Demolish

**Changed from:** 100% refund
**Changed to:** 50% refund

**Code:**
```javascript
const refundRate = 0.5; // 50% refund for cancelled construction
```

**Example:**
```
Barracks costs: 100💰 50🌲
Demolish refund: 50💰 25🌲 (50% of original cost)
```

**Rationale:**
- Prevents free cancellation abuse
- Still allows strategic repositioning with some cost
- Resources partially lost represent wasted labor/materials
- Encourages thoughtful placement decisions

### 2. Tactical Retreat - Movement Restored on Stop

**Problem:** Worker stops building → stays immobile until next turn → vulnerable to attack

**Solution:** Stopping building action immediately restores full movement.

**Implementation:**
```javascript
function stopAction() {
    const wasBuildingAction = selectedEntity.action === 'Building';
    
    selectedEntity.action = 'Idle';
    selectedEntity.actionTarget = null;
    
    if (wasBuildingAction) {
        // Restore full movement for tactical retreat
        selectedEntity.movementLeft = stats.Movement;
        logMessage('Worker stopped building - movement restored');
    }
}
```

**Use Cases:**

**Scenario 1: Enemy approaching**
```
Turn 5: Worker building Barracks (2/5 complete)
Enemy unit spotted 3 tiles away
Click worker → [Stop] button → Movement restored
Move worker to safety (2 tiles away)
Enemy reaches construction site but worker escaped
```

**Scenario 2: Strategic repositioning**
```
Worker building at location A
Realize better location B is available
Stop building → get movement back
Move to location B same turn
Resume or start new construction
```

**Key Points:**
- Only applies when stopping **Building** action
- Stopping Gathering/Idle doesn't restore movement (already has movement or stationary)
- Movement restored: full Movement stat value
- Can move same turn as stopping
- Tactical decision: keep building vs retreat

### 3. Manual Structure Selection (Removed Coordinate Buttons)

**Old System:**
- Resume buttons in action panel: "Resume Building Barracks (14,8)"
- Clunky coordinates
- Button clutter with multiple structures
- Indirect interaction

**New System:**
- No resume buttons in action panel
- Click structure directly to resume building
- Right-click structure to resume building
- Direct, intuitive interaction

**How it Works:**

**Left-Click:**
```
1. Select worker with CanBuild
2. Left-click adjacent incomplete structure
3. Automatically resumes building that structure
```

**Right-Click:**
```
1. Select worker with CanBuild
2. Right-click adjacent incomplete structure
3. Automatically resumes building that structure
```

**Implementation in handleCellClick:**
```javascript
// Check if worker with CanBuild clicked adjacent incomplete structure
if (selectedWorker && targetEntity) {
    if (targetEntity is incomplete structure && adjacent) {
        resumeBuilding(targetEntity);
        return;
    }
}
```

**Implementation in handleRightClick:**
```javascript
// Unit selected
if (stats.Type === 'Unit') {
    // ... gather logic ...
    
    // Click on incomplete structure - resume building
    if (targetEntity && stats.CanBuild) {
        if (targetEntity is incomplete structure && adjacent) {
            resumeBuilding(targetEntity);
            return;
        }
    }
    
    // ... move logic ...
}
```

### 4. Right-Click Context Action Priority

Right-click now has smart action priority for workers:

**Priority order:**
1. **Gather** - if clicking adjacent resource and worker can gather
2. **Resume Building** - if clicking adjacent incomplete structure and worker can build
3. **Move** - if clicking empty tile and worker has movement
4. **Select** - if clicking friendly unit

**Benefits:**
- Natural RTS-style context actions
- Right-click "does the right thing" based on target
- Less button clicking
- Faster gameplay

## User Experience Comparison

### Old Resume Building Flow

```
1. Select worker
2. See buttons:
   [Resume Building Barracks (14,8)]
   [Resume Building Mine (15,9)]
   [Resume Building TownHall (12,10)]
3. Try to remember which coordinates are which
4. Click button
5. Worker assigned
```

Issues:
- Coordinates are abstract (need to look at map)
- Button clutter with multiple structures
- Extra UI elements
- Indirect

### New Resume Building Flow

```
1. Select worker
2. Click incomplete structure directly (or right-click)
3. Worker assigned
```

Benefits:
- Direct interaction
- Visual selection (click what you see)
- No coordinate memorization
- Cleaner UI
- Works exactly like selecting any other entity
- Right-click for quick action

## Tactical Stop Building Flow

### Old Behavior
```
Turn 5: Worker building (movementLeft = 0)
Enemy approaching!
Click [Stop] → Worker stops, still movementLeft = 0
Worker stuck until next turn
Enemy arrives, worker vulnerable
```

### New Behavior
```
Turn 5: Worker building (movementLeft = 0)
Enemy approaching!
Click [Stop] → Worker stops, movementLeft = 2 (restored!)
Move worker 2 tiles to safety
Enemy arrives at construction site, worker escaped
```

**Strategic Implications:**
- Building near front lines is viable (can retreat)
- Workers less vulnerable during construction
- Tactical decision: keep building vs retreat vs reposition
- Encourages dynamic gameplay
- Building placement risk/reward more balanced

## Implementation Details

### Stop Action Function

```javascript
function stopAction() {
    if (gameState.selectedEntity) {
        const wasBuildingAction = gameState.selectedEntity.action === 'Building';
        
        gameState.selectedEntity.action = 'Idle';
        gameState.selectedEntity.actionTarget = null;
        
        // If stopping building, restore movement for tactical retreat
        if (wasBuildingAction) {
            const stats = gameState.stats[gameState.selectedEntity.type];
            if (stats && stats.Movement) {
                gameState.selectedEntity.movementLeft = stats.Movement;
                logMessage('Worker stopped building - movement restored');
            }
        } else {
            logMessage('Worker stopped current action');
        }
        
        updateUI();
    }
}
```

**Key Points:**
- Checks if action was 'Building' before clearing it
- Only restores movement for Building action
- Uses full Movement stat from gameState.stats
- Provides specific feedback message
- Updates UI immediately

### Resume Building Detection (handleCellClick)

```javascript
// Check if worker with CanBuild clicked adjacent incomplete structure
if (gameState.selectedEntity) {
    const selected = gameState.selectedEntity;
    const selectedStats = gameState.stats[selected.type];
    
    if (entity && selectedStats && selectedStats.Type === 'Unit' && selectedStats.CanBuild) {
        const entityStats = gameState.stats[entity.type];
        
        if (entityStats && entityStats.Type === 'Structure' && entity.action === 'Building') {
            // Check if adjacent
            const adjacent = getAdjacentPositions(selected.x, selected.y);
            const isAdjacent = adjacent.some(pos => pos.x === entity.x && pos.y === entity.y);
            
            if (isAdjacent) {
                resumeBuilding(entity);
                return;
            }
        }
    }
}
```

**Validation Chain:**
1. Selected entity exists
2. Selected entity is a Unit
3. Selected unit has CanBuild capability
4. Clicked entity exists and is a Structure
5. Clicked structure is incomplete (action='Building')
6. Structure is adjacent to worker
7. → Resume building

### Resume Building Detection (handleRightClick)

Same validation but in right-click handler:
- Inserted after gather check
- Before move check
- Priority order maintained

## Edge Cases Handled

### 1. Stop Non-Building Action
```javascript
if (wasBuildingAction) {
    // Restore movement
} else {
    // Normal stop message
}
```
Gathering/other actions don't get movement boost.

### 2. Click Non-Adjacent Structure
```javascript
const isAdjacent = adjacent.some(pos => pos.x === entity.x && pos.y === entity.y);
if (isAdjacent) {
    resumeBuilding(entity);
}
```
Silent failure if not adjacent (expected behavior).

### 3. Click Completed Structure
```javascript
if (entity.action === 'Building') {
    // Only incomplete structures
}
```
Completed structures don't trigger resume.

### 4. Worker Without CanBuild
```javascript
if (stats.CanBuild) {
    // Check for incomplete structures
}
```
Only workers with build capability can resume.

### 5. Enemy Structure
```javascript
// resumeBuilding() already checks:
const existingBuilder = units.find(u => u.actionTarget.id === structure.id);
if (existingBuilder && existingBuilder.player !== worker.player) {
    // Would be blocked
}
```
Can't resume building enemy structures (handled by resumeBuilding validation).

## Testing Checklist

**50% Refund:**
- [ ] Demolish structure → get 50% resources back
- [ ] Log shows correct refund amounts
- [ ] Example: 100💰 cost → 50💰 refund

**Tactical Stop:**
- [ ] Worker building (movementLeft = 0)
- [ ] Click [Stop] → movementLeft restored to full
- [ ] Can move same turn
- [ ] Log: "Worker stopped building - movement restored"
- [ ] Stopping Gathering doesn't restore movement

**Manual Structure Selection:**
- [ ] Select worker
- [ ] No resume building buttons in action panel
- [ ] Left-click adjacent incomplete structure → resumes building
- [ ] Right-click adjacent incomplete structure → resumes building
- [ ] Click non-adjacent structure → selects it (doesn't resume)
- [ ] Works with multiple adjacent incomplete structures

**Right-Click Priority:**
- [ ] Worker adjacent to resource → gather
- [ ] Worker adjacent to incomplete structure → resume building
- [ ] Worker on empty tile → move
- [ ] Worker clicking friendly unit → select

## Summary

All refinements make the system:
1. **More strategic** - 50% refund discourages frivolous cancellation
2. **More tactical** - Stop building → retreat from danger
3. **More intuitive** - Click structure directly, no coordinates
4. **More fluid** - Right-click context actions

Clean, direct interactions with proper strategic costs and tactical flexibility.
