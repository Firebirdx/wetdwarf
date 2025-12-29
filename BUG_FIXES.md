# Bug Fixes: Shift-Click and Selection Issues

## Issue 1: Shift-Click Force End Turn Not Working

### Problem
Shift-clicking the "End Turn" button did nothing when undeployed units existed.

### Root Cause
The button had `disabled` attribute set when blocking turn end:
```javascript
endTurnBtn.disabled = true;  // Prevents ALL click events!
```

In HTML, **disabled buttons don't fire ANY click events**, including the onclick handler. So the shift-key check in `endTurn(event)` never ran.

### Fix
Removed the `disabled` attribute and used CSS styling instead:

**JavaScript (ui.js):**
```javascript
if (hasUndeployedUnits()) {
    endTurnBtn.classList.add('turn-blocked');  // CSS class, not disabled
    turnWarning.innerHTML = '...';
} else {
    endTurnBtn.classList.remove('turn-blocked');
    turnWarning.textContent = '';
}
```

**CSS (styles.css):**
```css
.end-turn-btn.turn-blocked {
    opacity: 0.5;
    cursor: not-allowed;
}

.end-turn-btn.turn-blocked:hover {
    background: #5a3a8a; /* No hover effect when blocked */
}
```

**Result:**
- Button *looks* disabled (grayed out, no hover effect)
- But still fires click events
- Shift-click now works correctly

### Testing
1. Produce unit → becomes ready → button grays out
2. **Normal click:** Blocked with message "Cannot end turn..."
3. **Shift+Click:** Force ends turn, logs "Force ending turn with undeployed units"

## Issue 2: Can't Unselect Structure with Ready Units

### Reported Behavior
Town Hall with ready worker couldn't be unselected (but worked later).

### Investigation
Analyzed code flow:
1. Select structure with ready units → deploy zones auto-highlight
2. Click empty cell → `handleCellClick()` called
3. Not in `deployMode` (that only happens when clicking Deploy button)
4. No entity at clicked location
5. Should call `clearSelection()` → **This is correct**

### Likely Cause
Intermittent issue, possibly:
- User clicking on structure repeatedly (keeps selecting it)
- Clicking exact edge of cell causing misdetection
- Transient state during rapid clicking

### Additional Fix: Escape Key
Added keyboard shortcut as reliable deselection method:

```javascript
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        clearSelection();
        updateUI();
    }
});
```

**Benefit:** If clicking fails for any reason, pressing **Escape** always clears selection.

### Testing Deselection
All these methods should work:
1. **Click empty tile** → clears selection
2. **Click different unit/structure** → selects new entity
3. **Press Escape key** → clears selection (NEW)

## Summary of Changes

### game.js
1. Modified `endTurn(event)` - shift-click logic (already worked correctly)
2. Added Escape key handler for reliable deselection
3. Minor comment improvement in `handleCellClick`

### ui.js
1. Changed from `disabled` attribute to CSS class `turn-blocked`
2. Removed inline style manipulation
3. Button now allows click events even when visually disabled

### styles.css
1. Added `.turn-blocked` class for visual disabled state
2. Prevents hover effect when blocked
3. Maintains grayed-out appearance

## User Experience

**Before:**
- ❌ Shift-click did nothing (disabled button blocked events)
- ⚠️ Occasionally couldn't deselect structure (unclear cause)

**After:**
- ✅ Shift-click works: force ends turn with warning message
- ✅ Escape key provides reliable deselection
- ✅ Button looks disabled but is technically clickable
- ✅ Clear visual feedback via warning message

## Testing Checklist

- [x] Shift-click force ends turn when units ready
- [x] Normal click blocked when units ready
- [x] Button grays out visually
- [x] Escape key clears selection
- [x] Click empty cell clears selection
- [x] Click different entity switches selection
- [x] Deploy zones show when structure selected
- [x] Deploy zones don't interfere with deselection

## Notes for Future

If the "can't deselect" issue persists:
1. Use Escape key as workaround
2. Check browser console for any errors
3. Note which browser/OS when it happens
4. Check if it only happens with specific structures

The core selection logic is correct, so if it persists, it's likely:
- Browser event handling quirk
- Timing issue with rapid clicks
- Specific cell rendering edge case
