# Pathfinding Implementation

## What Changed

Movement now respects obstacles (units and structures) when determining reachable tiles and executing moves.

## New Function

**`getReachableTiles(startX, startY, movementRange)`**
- Uses BFS (breadth-first search) / flood-fill algorithm
- Starts from unit position
- Expands outward to adjacent empty tiles only
- Tracks distance traveled
- Returns Set of reachable position keys (e.g., "5,7")

## Algorithm Details

1. Start at unit position with distance 0
2. Add position to queue
3. While queue not empty:
   - Pop current position
   - If at movement limit, skip expansion
   - Check all 4 adjacent tiles (up, down, left, right)
   - For each adjacent tile:
     - Skip if already visited
     - Skip if out of bounds
     - Skip if occupied (any unit, structure, or resource)
     - Add to queue with distance+1
4. Return all visited positions (excluding start)

## Movement Behavior

**Before:**
- Showed movement range using Manhattan distance (straight-line)
- Could "move through" units to reach empty tiles
- Unrealistic for board game

**After:**
- Shows only truly reachable tiles
- Cannot path through occupied squares
- Green tiles = actually reachable
- Board game appropriate

**Movement cost:**
- Still uses Manhattan distance for cost calculation
- This is intentional - you pay for direct distance
- Example: Moving around 2 obstacles to reach a tile 3 squares away costs 3 movement, not 5+

## Edge Cases Handled

- Completely surrounded units show no green tiles
- Units blocked in one direction can still move in others
- Right-click "smart move" respects pathfinding
- Silent failure if clicking unreachable tile (as designed)

## Performance

- BFS is O(tiles_in_range) which is small for typical movement (2-3)
- Runs on every grid update when unit selected
- Fast enough for 25x25 grid even with movement 10+
- Could cache if performance becomes issue

## Example Scenarios

**Scenario 1: Worker surrounded by 3 structures**
- Only shows 1 adjacent empty tile as green
- Cannot move to tiles "behind" the structures

**Scenario 2: Unit with Movement 3, blocked by enemy line**
- Shows tiles reachable by going around
- May only reach 2 tiles away due to pathing

**Scenario 3: Clear path**
- Behaves same as before
- Full movement range available
