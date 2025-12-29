# Consistency Improvements

## 1. Auto-highlight Deploy Zones

**Behavior:** When you select a structure that has ready units to deploy, the adjacent deploy zones automatically highlight (purple dashed tiles).

**Why:** Consistent with how selecting a unit shows movement range. Makes it immediately obvious where you can deploy.

**Implementation:**
```javascript
// In updateGrid - show deploy zones for structures with ready units
if (stats && stats.Type === 'Structure' && selected.readyUnits && selected.readyUnits.length > 0) {
    deployablePositions = new Set();
    const adjacent = getAdjacentPositions(selected.x, selected.y);
    adjacent.forEach(pos => {
        if (!getEntityAt(pos.x, pos.y)) {
            deployablePositions.add(posKey(pos.x, pos.y));
        }
    });
}
```

**User experience:**
- Select structure → purple zones appear
- Click deploy button → zones stay highlighted (can change which unit to deploy)
- Right-click purple zone → deploys first ready unit

## 2. Prevent Turn End with Undeployed Units

**Behavior:** Cannot end turn if you have units ready to deploy. Button is grayed out and shows warning message.

**Why:** Forces deliberate deployment decisions. Prevents accidentally ending turn with units stuck in "ready" state.

**Implementation:**

**Button state management:**
```javascript
// In updateSidebar
if (hasUndeployedUnits()) {
    endTurnBtn.disabled = true;
    endTurnBtn.style.opacity = '0.5';
    turnWarning.textContent = 'Deploy all ready units before ending turn';
} else {
    endTurnBtn.disabled = false;
    endTurnBtn.style.opacity = '1';
    turnWarning.textContent = '';
}
```

**Validation function:**
```javascript
function hasUndeployedUnits() {
    const currentPlayerStructures = gameState.structures.filter(
        s => s.player === gameState.currentPlayer
    );
    return currentPlayerStructures.some(structure => 
        structure.readyUnits && structure.readyUnits.length > 0
    );
}
```

**Double protection:**
- UI: Button is disabled and grayed out
- Logic: `endTurn()` checks and returns early with log message

**User experience:**
- Structure completes unit production → "Ready to Deploy" appears in sidebar
- Try to end turn → button grayed out, warning message appears
- Deploy all units → button re-enables, warning clears
- Can now end turn

## Visual Feedback

**Warning message styling:**
- Color: #ff9999 (soft red)
- Font size: 12px
- Position: Below End Turn button
- Only appears when deployment needed

**Button styling when disabled:**
- Opacity: 0.5 (grayed out)
- Cursor: not-allowed
- Still shows proper text

## Edge Cases Handled

1. **Multiple structures with ready units:** Warning persists until ALL are deployed
2. **Switching selection:** Deploy zones update based on currently selected structure
3. **Right-click deploy:** Zones stay highlighted, allowing rapid deployment
4. **Turn switch:** New player's button state recalculates based on their structures

## Future Considerations

**Optional rule variations:**
- Allow ending turn with undeployed units (toggle in settings)
- Auto-deploy to random adjacent tile if turn forced
- Limit deployments per turn (e.g., max 3)

**Current implementation enforces strict deployment** - board game style where you must place all completed pieces before passing.
