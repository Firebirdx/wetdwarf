# RTS Board Game Prototype

A browser-based real-time strategy game prototype with board game mechanics and traditional RTS controls. Built with vanilla HTML/CSS/JavaScript for rapid prototyping and testing.

## Overview

This is a functional RTS game prototype designed to test game mechanics and balance without the overhead of graphics engines. The focus is on gameplay logic, unit interactions, and strategic depth using a simple 25×25 grid representation.

## Features

### Core Gameplay
- **Turn-based system** with player switching
- **Resource gathering** (Silver and Lumber)
- **Unit production** with time-based building queues
- **Structure construction** with worker commitment mechanics
- **Manual unit deployment** for tactical positioning
- **Movement system** with pathfinding and terrain obstacles

### Controls
- **Left-click**: Select entities, confirm actions in modes (Move/Deploy/Build/Resume)
- **Right-click**: Smart context actions (move, gather, deploy, resume building)
- **Escape**: Cancel current mode
- **Action buttons**: Explicit control for all game actions

### Construction System
- **Manual placement**: Click "Build" button, then select adjacent tile
- **Worker commitment**: Workers can't move while building (tactical risk)
- **Resume building**: Workers can continue abandoned structures
- **Demolish**: Cancel construction with 50% resource refund
- **HP progression**: Structures start at 50% HP, complete to 100%

### Visual Feedback
- **Green zones**: Movement range
- **Purple zones**: Unit deployment areas
- **Orange zones**: Structure placement tiles
- **Amber highlights**: Incomplete structures (resumable)
- **Color-coded tokens**: Different factions (Dwarf/Elf)

## Quick Start

1. **Open `index.html`** in a web browser (Chrome/Firefox recommended)
2. **Edit CSV tables** to modify stats for units/structures/resources
3. **Click cells** to select and command units
4. **End turn** when ready (must deploy all ready units first)

## File Structure

```
├── index.html          # Main game interface with embedded CSV editor
├── game.js            # Core game logic and state management
├── ui.js              # UI rendering and updates
├── styles.css         # Visual styling
├── README.md          # This file
└── DESIGN_CONTEXT.md  # Design decisions and project context
```

## Game Mechanics

### Resources
- **Silver**: Currency for units and structures
- **Lumber**: Building material
- **Gathering**: Workers extract resources from resource nodes

### Production
1. Select structure → Click production button (costs resources)
2. Unit added to production queue
3. Progress advances each turn (BuildTime)
4. Completed units move to "Ready to Deploy" queue
5. Player manually deploys units to adjacent tiles

### Construction
1. Select worker → Click "Build [Structure]" button
2. Orange zones highlight adjacent tiles
3. Click tile to place structure (50% HP, incomplete)
4. Worker commits to building (can't move, vulnerable)
5. Progress advances each turn (BuildTime)
6. Structure completes to 100% HP, worker freed

### Worker Mechanics
- **Movement preservation**: Stopping construction restores remaining movement
- **Tactical retreat**: Workers can stop building and escape danger
- **Resume building**: Any worker can continue abandoned structures
- **Multi-tasking**: Build, gather, or move based on situation

### Turn Processing
1. Switch active player
2. Reset movement for new player's units
3. Process gathering actions
4. Advance building progress
5. Advance production progress
6. Move completed units to deployment queue

## CSV-Based Stats

All game balance is controlled via editable CSV tables:

### Unit Stats
- Name, Type, HP, Movement, Attack, Range
- SilverCost, LumberCost, BuildTime
- Capabilities: CanGather, CanBuild

### Structure Stats  
- Name, Type, HP, BuildTime
- SilverCost, LumberCost
- Production: CanProduce (list of unit types)

### Resource Stats
- Name, Type, Amount
- DropoffAmount (yield per gather)

## Design Philosophy

### Board Game Feel
- Deliberate, tactical decisions over APM
- Manual control of unit spawning and building placement
- Visual grid representation
- Turn-based with clear phase structure

### Prototyping Focus
- Easy to modify stats and test balance
- No graphics overhead (just tokens and colors)
- Rapid iteration on mechanics
- CSV editing for non-programmers

### RTS Traditions
- Right-click smart actions (StarCraft-style)
- Multiple selection methods (click/button/hotkey ready)
- Resource management and production queues
- Tactical positioning and map control

## Known Limitations

- No AI opponents (player vs player only)
- No fog of war
- No combat resolution (damage system present but not triggered)
- No save/load functionality
- Single map (25×25 grid)
- No sound or advanced graphics

## Future Enhancements

Potential features for development:
- Hotkey system (M=Move, G=Gather, etc.)
- Combat and attack mechanics
- Multiple unit selection
- AI opponents
- Map editor
- Fog of war
- Victory conditions
- Campaign/scenario system

## Technical Notes

- **Pure JavaScript**: No frameworks or build tools required
- **Efficient rendering**: Pre-calculated zones, O(1) lookups
- **Modular design**: Separated game logic, UI, and styling
- **Performance**: Optimized for 625 cells (25×25 grid)
- **Browser compatibility**: Modern browsers (ES6+)

## Development

Built through iterative design with focus on:
- Clean code architecture
- Comprehensive edge case handling
- Clear user feedback
- Consistent interaction patterns
- Performance optimization

For detailed design decisions and project context, see `DESIGN_CONTEXT.md`.

### Maintaining Documentation

This project uses **living documentation** - both README.md and DESIGN_CONTEXT.md evolve with the project:

**README.md** - Update when:
- New features added
- Usage/controls change
- File structure evolves
- Quick start instructions change

**DESIGN_CONTEXT.md** - Update when:
- Design decisions made
- Important edge cases discovered
- Alternatives tried and evaluated
- Patterns evolve or emerge
- "This approach didn't work because..." lessons learned
- Current state checklist needs updating

**Why maintain both?**
- **README**: What the project does (for users/contributors)
- **DESIGN_CONTEXT**: Why it does it that way (for developers/continuity)

DESIGN_CONTEXT.md serves as shared project memory - capturing decisions, rationale, and context that would otherwise be lost. It enables seamless continuation of work across time gaps and conversation boundaries.

**Workflow:** After significant work sessions, review what changed and update both files accordingly. This prevents re-explaining decisions and ensures project knowledge persists.

## License

This is a prototype project for game design experimentation.

## Credits

Developed as an RTS game mechanics prototype with emphasis on board game-style tactical gameplay.
