# Construction System Improvements

## Changes Implemented

### 1. Structure Identification - Coordinates Display

**Problem:** Multiple incomplete structures of same type adjacent to worker - can't tell which is which.

**Solution:** Show coordinates in resume button text.

**Examples:**
```
Single structure:
[Resume Building Barracks (14,8)]

Multiple structures of same type:
[Resume Building Barracks (14,8)]
[Resume Building Barracks (16,10)]

Multiple structures of different types:
[Resume Building Barracks (14,8)]
[Resume Building Mine (15,9)]
```

**Implementation:**
```javascript
actions += `Resume Building ${structure.type} (${structure.x},${structure.y})`;
```

User can identify which structure by its map position.

### 2. BuildTime Display on Build Buttons

**Problem:** No indication of how long construction takes when deciding what to build.

**Solution:** Show BuildTime alongside costs.

**Before:**
```
[Barracks (100💰 50🌲)]
```

**After:**
```
[Barracks (100💰 50🌲 5⏱)]
```

Shows: Silver cost, Lumber cost, Build time (turns)

**Benefits:**
- Strategic decision: Fast but weak vs slow but strong
- Plan construction timing
- Balance economy with build times

### 3. Construction Progress Display

**Problem:** When selecting incomplete structure, no visual indication of progress.

**Solution:** Show "Construction: X/Y" in info panel instead of "Action: Building".

**Display:**
```
Type: Barracks
HP: 50/100
Construction: 2/5  ← Shows progress
Player: Player 1 (Dwarf)
```

**Implementation:**
```javascript
if (stats.Type === 'Structure' && entity.action === 'Building') {
    info += `<p>Construction: ${entity.buildProgress}/${stats.BuildTime}</p>`;
} else {
    info += `<p>Action: ${entity.action}</p>`;
}
```

Clear feedback on construction status.

### 4. Simplified HP System

**Old System:**
- Structure starts at hp=1
- HP increments each turn (not implemented, would be complex)
- Fragile during construction

**New System:**
- Structure starts at **50% HP** (`Math.floor(maxHP / 2)`)
- HP stays at 50% during construction
- HP → 100% on completion

**Benefits:**
- Simpler (no incremental HP tracking)
- More resilient structures (can survive some damage during construction)
- Clear state: 50% = building, 100% = complete

**Implementation:**
```javascript
// On creation
hp: Math.floor(stats.HP / 2)

// On completion
structure.hp = structure.maxHp;
```

**Example:**
```
Barracks (BuildTime: 5, HP: 100)
Turn 0: Place structure → hp = 50/100, progress = 0/5
Turn 1: Worker builds → hp = 50/100, progress = 1/5
Turn 2: Worker builds → hp = 50/100, progress = 2/5
...
Turn 5: Complete → hp = 100/100, action = 'Idle'
```

### 5. Demolish Construction Feature

**Problem:** No way to cancel construction once started (resources locked in, structure stuck).

**Solution:** Demolish button for incomplete structures.

**Button:**
```
[Demolish (Refund Resources)]  ← Red background
```

Available when:
- Selecting incomplete structure (action='Building')
- Structure owned by current player
- No worker required (can demolish abandoned structures)

**What it does:**
1. Calculates resource refund
2. Returns resources to player
3. Frees any worker building it
4. Removes structure from map
5. Clears selection

**Resource Refund:**
Currently: **100% refund**
- Easy to change to 50% or other percentage
- Configurable via `refundRate` variable

```javascript
const refundRate = 1.0;  // 1.0 = 100%, 0.5 = 50%
const silverRefund = Math.floor(stats.SilverCost * refundRate);
const lumberRefund = Math.floor(stats.LumberCost * refundRate);
```

**Log message:**
```
"Demolished Barracks - refunded 100💰 50🌲"
```

### 6. Worker Liberation on Demolish

When structure demolished, any worker building it is freed:

```javascript
gameState.units.forEach(unit => {
    if (unit.action === 'Building' && unit.actionTarget.id === structure.id) {
        unit.action = 'Idle';
        unit.actionTarget = null;
    }
});
```

Worker:
- Returns to Idle state
- Clears actionTarget
- Will regain movement next turn
- Can be assigned to different tasks immediately

## Implementation Details

### Structure Creation (Updated)

```javascript
const structure = {
    id: nextEntityId++,
    type: structureType,
    player: gameState.currentPlayer,
    x: x,
    y: y,
    hp: Math.floor(stats.HP / 2),  // 50% HP ← Changed
    maxHp: stats.HP,
    action: 'Building',
    buildProgress: 0,
    productionQueue: [],
    productionProgress: 0,
    readyUnits: []
};
```

### Demolish Function

```javascript
function demolishStructure(structure) {
    // Validate can demolish
    if (!structure || structure.action !== 'Building') return;
    
    // Calculate refund
    const refundRate = 1.0;
    const silverRefund = Math.floor(stats.SilverCost * refundRate);
    const lumberRefund = Math.floor(stats.LumberCost * refundRate);
    
    // Return resources
    player.silver += silverRefund;
    player.lumber += lumberRefund;
    
    // Free workers
    gameState.units.forEach(unit => {
        if (unit.actionTarget === structure) {
            unit.action = 'Idle';
            unit.actionTarget = null;
        }
    });
    
    // Remove structure
    gameState.structures.splice(index, 1);
    
    // Feedback
    logMessage(`Demolished ${structure.type} - refunded ${silverRefund}💰 ${lumberRefund}🌲`);
}
```

### UI Updates

**Resume buttons:**
```javascript
incompleteStructures.forEach(structure => {
    actions += `<button onclick="resumeBuilding(...)">
        Resume Building ${structure.type} (${structure.x},${structure.y})
    </button>`;
});
```

**Build buttons:**
```javascript
actions += `<button onclick="startBuilding('${buildable.Name}')">
    ${buildable.Name} (${buildable.SilverCost}💰 ${buildable.LumberCost}🌲 ${buildable.BuildTime}⏱)
</button>`;
```

**Demolish button:**
```javascript
if (entity.action === 'Building') {
    actions += `<button onclick="demolishStructure(...)" style="background: #8a4a4a;">
        Demolish (Refund Resources)
    </button>`;
}
```

**Info display:**
```javascript
if (entity.action === 'Building') {
    info += `<p>Construction: ${entity.buildProgress}/${stats.BuildTime}</p>`;
}
```

## Use Cases

### Strategic Demolition

**Scenario 1: Wrong location**
```
- Worker places Barracks at (5,5)
- Realize it blocks important path
- Select Barracks → [Demolish]
- Get 100% resources back
- Build elsewhere
```

**Scenario 2: Resource shortage**
```
- Start building expensive structure (500💰)
- Sudden need for silver (enemy attack, urgent unit production)
- Demolish incomplete structure
- Get 500💰 back immediately
- Use for emergency units
```

**Scenario 3: Abandoned construction**
```
- Worker dies during construction
- Structure at 2/5 progress
- No other workers available
- Demolish to reclaim resources
- Can rebuild later when workers free
```

**Scenario 4: Change strategy**
```
- Building Barracks (military)
- Enemy retreats, no longer need units
- Demolish Barracks
- Use resources for economic structures instead
```

### HP System Clarity

**50% HP during construction:**
```
Barracks maxHP: 100

Construction phase:
- hp = 50/100 throughout building
- Can take 50 damage before destroyed
- Reasonably resilient

Completion:
- hp → 100/100
- Full health
- Ready for use
```

**Benefits:**
- Workers can take breaks without structure dying
- Enemy harassment less devastating
- Clear visual: half bar = building, full bar = complete

## Edge Cases Handled

### 1. Demolish with No Stats
```javascript
if (!stats) {
    logMessage('Cannot refund resources - structure type unknown');
    // Still allow demolition (remove from map)
    // Just don't refund resources
}
```

Structure type deleted from CSV → can still demolish, just no refund.

### 2. Multiple Workers on One Structure
```javascript
// Free ALL workers targeting this structure
gameState.units.forEach(unit => {
    if (unit.actionTarget && unit.actionTarget.id === structure.id) {
        unit.action = 'Idle';
        unit.actionTarget = null;
    }
});
```

Handles edge case of multiple workers somehow assigned (shouldn't happen, but defensive).

### 3. Structure Already Complete
```javascript
if (structure.action !== 'Building') {
    logMessage('Can only demolish structures under construction');
    return;
}
```

Can't demolish completed structures (prevents accidental deletion of functional buildings).

### 4. HP Calculation Edge Cases
```javascript
hp: Math.floor(stats.HP / 2)
```

Handles odd HP values:
- HP=101 → starts at 50
- HP=1 → starts at 0 (edge case, but handled)
- Always rounds down

## Configuration Options

### Refund Rate (Easy to Adjust)

**Current: 100% refund**
```javascript
const refundRate = 1.0;
```

**To change to 50% refund:**
```javascript
const refundRate = 0.5;
```

**To change to 75% refund:**
```javascript
const refundRate = 0.75;
```

All refund logic uses this multiplier - one-line change.

### HP Starting Percentage

**Current: 50%**
```javascript
hp: Math.floor(stats.HP / 2)
```

**To change to 25%:**
```javascript
hp: Math.floor(stats.HP / 4)
```

**To change to 75%:**
```javascript
hp: Math.floor(stats.HP * 0.75)
```

Also easy to adjust if you want different balance.

## Testing Checklist

**Identification:**
- [ ] Multiple structures same type show different coordinates
- [ ] Coordinates match map positions
- [ ] Single structure still shows coordinates (consistency)

**BuildTime Display:**
- [ ] Build buttons show time: "Barracks (100💰 50🌲 5⏱)"
- [ ] Time displayed correctly for all structures
- [ ] Helps decision-making

**Progress Display:**
- [ ] Select incomplete structure shows "Construction: 2/5"
- [ ] Progress updates each turn
- [ ] Shows correct denominator (BuildTime from stats)

**HP System:**
- [ ] New structure has 50% HP immediately
- [ ] HP stays at 50% during construction
- [ ] HP → 100% on completion
- [ ] Completed structure has maxHP

**Demolish:**
- [ ] Button appears for incomplete structures
- [ ] Button works without worker present
- [ ] Resources refunded correctly
- [ ] Structure removed from map
- [ ] Worker freed if building it
- [ ] Log message shows refund amounts

**Edge Cases:**
- [ ] Demolish with deleted structure type (no refund but still works)
- [ ] Can't demolish completed structure
- [ ] Multiple incomplete structures all demolishable independently

## Summary

All requested features implemented:

1. ✅ Structure identification via coordinates
2. ✅ BuildTime display on buttons
3. ✅ Progress counter when selecting structure
4. ✅ Simplified HP system (50% → 100%)
5. ✅ Demolish construction button
6. ✅ Resource refund (100%, configurable)

System is more flexible, provides better feedback, and gives players strategic control over construction decisions.
