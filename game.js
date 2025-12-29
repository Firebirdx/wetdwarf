// Game State
const gameState = {
    turnNumber: 1,
    currentPlayer: 1,
    gridSize: 25,
    units: [],
    structures: [],
    resources: [],
    selectedEntity: null,
    moveMode: false,
    deployMode: false,
    deployUnitType: null,
    buildMode: false,
    buildStructureType: null,
    resumeConstructionMode: false,
    players: [
        { id: 1, name: 'Player 1', faction: 'Dwarf', silver: 100, lumber: 100 },
        { id: 2, name: 'Player 2', faction: 'Elf', silver: 100, lumber: 100 }
    ],
    stats: {}
};

// Entity ID counter
let nextEntityId = 1;

// Default stats CSV
const defaultStatsCSV = `Name,Type,Faction,HP,Movement,BuildTime,SilverCost,LumberCost,CanGather,CanBuild,CanProduce
Worker,Unit,All,50,3,1,50,0,true,true,
Warrior,Unit,All,100,2,2,75,0,false,false,
Archer,Unit,All,70,2,2,60,25,false,false,
TownHall,Structure,All,1000,0,10,200,150,false,false,Worker
Barracks,Structure,All,500,0,5,150,100,false,false,Warrior;Archer
Mine,Structure,All,300,0,3,100,50,false,false,
SilverDeposit,Resource,All,0,0,0,0,0,false,false,
Forest,Resource,All,0,0,0,0,0,false,false,`;

// Initialize game
function initGame() {
    loadStatsFromCSV(defaultStatsCSV);
    createGrid();
    placeInitialResources();
    placeInitialUnits();
    updateUI();
    logMessage('Game started');
}

// Parse CSV stats
function loadStatsFromCSV(csvText) {
    const lines = csvText.trim().split('\n');
    const headers = lines[0].split(',');
    
    gameState.stats = {};
    
    for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',');
        const stat = {};
        
        headers.forEach((header, index) => {
            const value = values[index]?.trim();
            if (header === 'HP' || header === 'Movement' || header === 'BuildTime' || 
                header === 'SilverCost' || header === 'LumberCost') {
                stat[header] = parseInt(value) || 0;
            } else if (header === 'CanGather' || header === 'CanBuild') {
                stat[header] = value === 'true';
            } else if (header === 'CanProduce') {
                stat[header] = value ? value.split(';').map(s => s.trim()).filter(s => s) : [];
            } else {
                stat[header] = value;
            }
        });
        
        gameState.stats[stat.Name] = stat;
    }
    
    logMessage('Stats loaded: ' + Object.keys(gameState.stats).length + ' definitions');
}

function generateCSVFromStats() {
    let csv = 'Name,Type,Faction,HP,Movement,BuildTime,SilverCost,LumberCost,CanGather,CanBuild,CanProduce\n';
    
    for (const [name, stat] of Object.entries(gameState.stats)) {
        csv += `${stat.Name},${stat.Type},${stat.Faction},${stat.HP},${stat.Movement},${stat.BuildTime},${stat.SilverCost},${stat.LumberCost},${stat.CanGather},${stat.CanBuild},${stat.CanProduce.join(';')}\n`;
    }
    
    return csv;
}

// Place initial resources
function placeInitialResources() {
    // Silver deposits
    addResource('SilverDeposit', 5, 5);
    addResource('SilverDeposit', 19, 19);
    addResource('SilverDeposit', 5, 19);
    addResource('SilverDeposit', 19, 5);
    
    // Forests
    for (let i = 0; i < 8; i++) {
        const x = Math.floor(Math.random() * gameState.gridSize);
        const y = Math.floor(Math.random() * gameState.gridSize);
        if (!getEntityAt(x, y)) {
            addResource('Forest', x, y);
        }
    }
}

// Place initial units
function placeInitialUnits() {
    // Player 1 starting units (bottom-left)
    addUnit('TownHall', 1, 2, 22, 1);
    addUnit('Worker', 1, 3, 22, 1);
    addUnit('Worker', 1, 4, 22, 1);
    
    // Player 2 starting units (top-right)
    addUnit('TownHall', 2, 22, 2, 2);
    addUnit('Worker', 2, 21, 2, 2);
    addUnit('Worker', 2, 20, 2, 2);
}

// Add resource
function addResource(type, x, y) {
    gameState.resources.push({
        id: nextEntityId++,
        type: type,
        x: x,
        y: y
    });
}

// Add unit or structure
function addUnit(type, player, x, y, playerId) {
    const stats = gameState.stats[type];
    if (!stats) {
        logMessage('Error: Unknown type ' + type);
        return;
    }
    
    const entity = {
        id: nextEntityId++,
        type: type,
        player: playerId,
        x: x,
        y: y,
        hp: stats.HP,
        maxHp: stats.HP,
        action: 'Idle',
        actionTarget: null,
        movementLeft: stats.Movement,
        buildProgress: 0
    };
    
    if (stats.Type === 'Structure') {
        entity.productionQueue = [];
        entity.productionProgress = 0;
        entity.readyUnits = []; // Units completed and ready to deploy
        gameState.structures.push(entity);
    } else {
        gameState.units.push(entity);
    }
}

// Get entity at position
function getEntityAt(x, y) {
    const unit = gameState.units.find(u => u.x === x && u.y === y);
    if (unit) return unit;
    
    const structure = gameState.structures.find(s => s.x === x && s.y === y);
    if (structure) return structure;
    
    const resource = gameState.resources.find(r => r.x === x && r.y === y);
    if (resource) return resource;
    
    return null;
}

// Helper: Get adjacent positions
function getAdjacentPositions(x, y) {
    return [
        {x: x-1, y: y}, {x: x+1, y: y},
        {x: x, y: y-1}, {x: x, y: y+1}
    ];
}

// Helper: Check if position is valid and in bounds
function isValidPosition(x, y) {
    return x >= 0 && x < gameState.gridSize && y >= 0 && y < gameState.gridSize;
}

// Helper: Create position key for Set/Map storage
function posKey(x, y) {
    return `${x},${y}`;
}

// Find all reachable tiles within movement range (respects obstacles)
// Note: Uses actual path distance for reachability but handleMove charges Manhattan distance
// This is intentional - board game style where you pay direct cost if path exists
function getReachableTiles(startX, startY, movementRange) {
    if (movementRange <= 0) return new Set();
    
    const reachable = new Set();
    const queue = [{x: startX, y: startY, distance: 0}];
    const visited = new Set();
    visited.add(posKey(startX, startY));
    
    let queueIndex = 0; // Avoid O(n) array.shift() - use index instead
    
    while (queueIndex < queue.length) {
        const current = queue[queueIndex++];
        
        // Add to reachable set (but not starting position)
        if (current.distance > 0) {
            reachable.add(posKey(current.x, current.y));
        }
        
        // Stop expanding if we've reached movement limit
        if (current.distance >= movementRange) {
            continue;
        }
        
        // Explore adjacent tiles
        const adjacent = getAdjacentPositions(current.x, current.y);
        for (const pos of adjacent) {
            const key = posKey(pos.x, pos.y);
            
            // Skip if already visited
            if (visited.has(key)) continue;
            
            // Skip if out of bounds
            if (!isValidPosition(pos.x, pos.y)) continue;
            
            // Skip if occupied
            if (getEntityAt(pos.x, pos.y)) continue;
            
            visited.add(key);
            queue.push({x: pos.x, y: pos.y, distance: current.distance + 1});
        }
    }
    
    return reachable;
}

// Handle cell click
function handleCellClick(x, y) {
    const entity = getEntityAt(x, y);
    
    // If in a pending mode (move/deploy/build/resume) and clicking a different entity, cancel mode and select new entity
    if (gameState.moveMode || gameState.deployMode || gameState.buildMode || gameState.resumeConstructionMode) {
        // Special case: in resume mode, clicking incomplete structure should resume, not cancel
        if (gameState.resumeConstructionMode && entity) {
            const entityStats = gameState.stats[entity.type];
            if (entityStats && entityStats.Type === 'Structure' && entity.action === 'Building') {
                // This is an incomplete structure - let it proceed to resume logic below
                // Don't cancel mode here
            } else {
                // Not an incomplete structure - check if we should cancel mode
                if (entity && (entity.player === gameState.currentPlayer || entity.type === 'Resource')) {
                    if (!gameState.selectedEntity || entity.id !== gameState.selectedEntity.id) {
                        gameState.moveMode = false;
                        gameState.deployMode = false;
                        gameState.deployUnitType = null;
                        gameState.buildMode = false;
                        gameState.buildStructureType = null;
                        gameState.resumeConstructionMode = false;
                        selectEntity(entity);
                        updateUI();
                        return;
                    }
                }
            }
        } else {
            // Not in resume mode - normal mode cancellation logic
            if (entity && (entity.player === gameState.currentPlayer || entity.type === 'Resource')) {
                if (!gameState.selectedEntity || entity.id !== gameState.selectedEntity.id) {
                    gameState.moveMode = false;
                    gameState.deployMode = false;
                    gameState.deployUnitType = null;
                    gameState.buildMode = false;
                    gameState.buildStructureType = null;
                    gameState.resumeConstructionMode = false;
                    selectEntity(entity);
                    updateUI();
                    return;
                }
            }
        }
        
        // Not clicking another entity - proceed with the pending action
        if (gameState.moveMode) {
            handleMove(x, y);
            return;
        }
        
        if (gameState.deployMode) {
            deployUnit(x, y);
            return;
        }
        
        if (gameState.buildMode) {
            placeStructure(x, y);
            return;
        }
        
        if (gameState.resumeConstructionMode) {
            // Check if clicking an incomplete structure adjacent to selected worker
            if (entity) {
                const worker = gameState.selectedEntity;
                const workerStats = gameState.stats[worker.type];
                const entityStats = gameState.stats[entity.type];
                
                // Validate worker can build
                if (!workerStats || !workerStats.CanBuild) {
                    logMessage('Selected unit cannot build');
                    return;
                }
                
                // Validate target is structure
                if (!entityStats || entityStats.Type !== 'Structure') {
                    logMessage('Target is not a structure');
                    return;
                }
                
                // Validate structure is incomplete
                if (entity.action !== 'Building') {
                    logMessage('Structure is already complete');
                    return;
                }
                
                // Check adjacency
                const adjacent = getAdjacentPositions(worker.x, worker.y);
                const isAdjacent = adjacent.some(pos => pos.x === entity.x && pos.y === entity.y);
                
                if (!isAdjacent) {
                    logMessage('Structure not adjacent to worker');
                    return;
                }
                
                // All validations passed - resume building
                resumeBuilding(entity);
                return;
            } else {
                // Clicked empty space in resume mode - just do nothing
                logMessage('Click an incomplete structure to resume building');
                return;
            }
        }
    }
    
    // Normal selection logic (no direct resume building on left-click)
    if (entity && (entity.player === gameState.currentPlayer || entity.type === 'Resource')) {
        selectEntity(entity);
    } else {
        clearSelection();
    }
    
    updateUI();
}

// Select entity
function selectEntity(entity) {
    gameState.selectedEntity = entity;
    gameState.moveMode = false;
    gameState.deployMode = false;
    gameState.deployUnitType = null;
    gameState.buildMode = false;
    gameState.buildStructureType = null;
    gameState.resumeConstructionMode = false;
}

// Clear selection
function clearSelection() {
    gameState.selectedEntity = null;
    gameState.moveMode = false;
    gameState.deployMode = false;
    gameState.deployUnitType = null;
    gameState.buildMode = false;
    gameState.buildStructureType = null;
    gameState.resumeConstructionMode = false;
}

// Start move mode
function startMoveMode() {
    gameState.moveMode = true;
    updateUI();
}

// Start resume construction mode
function startResumeConstructionMode() {
    gameState.resumeConstructionMode = true;
    updateUI();
}

// Cancel move mode
function cancelMoveMode() {
    gameState.moveMode = false;
    logMessage('Move cancelled');
    updateUI();
}

// Cancel deploy mode
function cancelDeployMode() {
    gameState.deployMode = false;
    gameState.deployUnitType = null;
    logMessage('Deploy cancelled');
    updateUI();
}

// Cancel build mode
function cancelBuildMode() {
    gameState.buildMode = false;
    gameState.buildStructureType = null;
    logMessage('Build cancelled');
    updateUI();
}

// Cancel resume construction mode
function cancelResumeConstructionMode() {
    gameState.resumeConstructionMode = false;
    logMessage('Resume construction cancelled');
    updateUI();
}

// Demolish an incomplete structure and refund resources
function demolishStructure(structure) {
    if (!structure || structure.action !== 'Building') {
        logMessage('Can only demolish structures under construction');
        return;
    }
    
    const stats = gameState.stats[structure.type];
    if (!stats) {
        logMessage('Cannot refund resources - structure type unknown');
        // Still allow demolition
        const index = gameState.structures.indexOf(structure);
        if (index > -1) {
            gameState.structures.splice(index, 1);
        }
        logMessage(`Demolished ${structure.type}`);
        clearSelection();
        updateUI();
        return;
    }
    
    // Refund resources (50% refund for cancelled construction)
    const refundRate = 0.5;
    const silverRefund = Math.floor(stats.SilverCost * refundRate);
    const lumberRefund = Math.floor(stats.LumberCost * refundRate);
    
    const player = gameState.players[structure.player - 1];
    player.silver += silverRefund;
    player.lumber += lumberRefund;
    
    // Free any worker building it
    gameState.units.forEach(unit => {
        if (unit.action === 'Building' && unit.actionTarget && unit.actionTarget.id === structure.id) {
            unit.action = 'Idle';
            unit.actionTarget = null;
        }
    });
    
    // Remove structure
    const index = gameState.structures.indexOf(structure);
    if (index > -1) {
        gameState.structures.splice(index, 1);
    }
    
    logMessage(`Demolished ${structure.type} - refunded ${silverRefund}💰 ${lumberRefund}🌲`);
    clearSelection();
    updateUI();
}

// Handle move
function handleMove(x, y) {
    const entity = gameState.selectedEntity;
    if (!entity || entity.type === 'Resource') return;
    
    const stats = gameState.stats[entity.type];
    if (stats.Type === 'Structure') return;
    
    // Check if destination is reachable using pathfinding
    const reachable = getReachableTiles(entity.x, entity.y, entity.movementLeft);
    
    if (reachable.has(posKey(x, y)) && !getEntityAt(x, y)) {
        // Calculate Manhattan distance for movement cost
        // Note: We charge direct distance even if actual path is longer
        // This is intentional - board game style movement
        const distance = Math.abs(entity.x - x) + Math.abs(entity.y - y);
        entity.movementLeft -= distance;
        entity.x = x;
        entity.y = y;
        entity.action = 'Idle';
        logMessage(`${entity.type} moved to (${x}, ${y})`);
    }
    
    gameState.moveMode = false;
    updateUI();
}

// Start gathering
function startGathering() {
    const entity = gameState.selectedEntity;
    if (!entity) return;
    
    // Check for adjacent resources
    const adjacentResource = findAdjacentResource(entity.x, entity.y);
    if (adjacentResource) {
        entity.action = 'Gathering';
        entity.actionTarget = adjacentResource;
        logMessage(`${entity.type} started gathering from ${adjacentResource.type}`);
        updateUI();
    } else {
        logMessage('No adjacent resource to gather from');
    }
}

// Find adjacent resource
function findAdjacentResource(x, y) {
    const adjacent = getAdjacentPositions(x, y);
    
    for (const pos of adjacent) {
        const resource = gameState.resources.find(r => r.x === pos.x && r.y === pos.y);
        if (resource) return resource;
    }
    
    return null;
}

// Start building mode
function startBuilding(structureType) {
    const entity = gameState.selectedEntity;
    if (!entity) return;
    
    const stats = gameState.stats[structureType];
    if (!stats) {
        logMessage(`Error: Unknown structure type ${structureType}`);
        return;
    }
    
    const player = gameState.players[gameState.currentPlayer - 1];
    
    if (player.silver < stats.SilverCost || player.lumber < stats.LumberCost) {
        logMessage('Insufficient resources');
        return;
    }
    
    // Enter build mode - highlight adjacent tiles for placement
    gameState.buildMode = true;
    gameState.buildStructureType = structureType;
    updateUI();
}

// Place structure at selected location
function placeStructure(x, y) {
    const worker = gameState.selectedEntity;
    if (!worker || !gameState.buildMode || !gameState.buildStructureType) return;
    
    const structureType = gameState.buildStructureType;
    const stats = gameState.stats[structureType];
    
    if (!stats) {
        logMessage(`Error: ${structureType} no longer exists in stats`);
        gameState.buildMode = false;
        gameState.buildStructureType = null;
        return;
    }
    
    // Check if position is adjacent to worker
    const adjacent = getAdjacentPositions(worker.x, worker.y);
    const isAdjacent = adjacent.some(pos => pos.x === x && pos.y === y);
    
    if (!isAdjacent) {
        logMessage('Must build adjacent to worker');
        return;
    }
    
    if (getEntityAt(x, y)) {
        logMessage('Position occupied');
        return;
    }
    
    // Re-check resources (they might have changed since entering build mode)
    const player = gameState.players[gameState.currentPlayer - 1];
    if (player.silver < stats.SilverCost || player.lumber < stats.LumberCost) {
        logMessage('Insufficient resources');
        gameState.buildMode = false;
        gameState.buildStructureType = null;
        updateUI();
        return;
    }
    
    // Deduct resources
    player.silver -= stats.SilverCost;
    player.lumber -= stats.LumberCost;
    
    // Create structure
    const structure = {
        id: nextEntityId++,
        type: structureType,
        player: gameState.currentPlayer,
        x: x,
        y: y,
        hp: Math.floor(stats.HP / 2), // Start with 50% HP
        maxHp: stats.HP,
        action: 'Building',
        buildProgress: 0,
        productionQueue: [],
        productionProgress: 0,
        readyUnits: []
    };
    
    gameState.structures.push(structure);
    
    // Assign worker to build
    worker.action = 'Building';
    worker.actionTarget = structure;
    worker.movementBeforeBuild = worker.movementLeft; // Save for tactical retreat
    worker.movementLeft = 0; // Worker can't move while building
    
    logMessage(`Started building ${structureType} at (${x}, ${y})`);
    
    gameState.buildMode = false;
    gameState.buildStructureType = null;
    updateUI();
}

// Find incomplete structures adjacent to a position
function findAdjacentIncompleteStructures(x, y) {
    const adjacent = getAdjacentPositions(x, y);
    const incompleteStructures = [];
    
    for (const pos of adjacent) {
        const entity = getEntityAt(pos.x, pos.y);
        if (entity && entity.action === 'Building') {
            const stats = gameState.stats[entity.type];
            // Check if it's a structure that's incomplete
            if (stats && stats.Type === 'Structure' && entity.buildProgress < stats.BuildTime) {
                incompleteStructures.push(entity);
            }
        }
    }
    
    return incompleteStructures;
}

// Resume building an incomplete structure
function resumeBuilding(structure) {
    const worker = gameState.selectedEntity;
    if (!worker || !structure) return;
    
    // Check if worker is actually adjacent
    const adjacent = getAdjacentPositions(worker.x, worker.y);
    const isAdjacent = adjacent.some(pos => pos.x === structure.x && pos.y === structure.y);
    
    if (!isAdjacent) {
        logMessage('Worker must be adjacent to structure');
        return;
    }
    
    // Check if structure already has a worker building it
    const existingBuilder = gameState.units.find(u => 
        u.action === 'Building' && u.actionTarget && u.actionTarget.id === structure.id
    );
    
    if (existingBuilder) {
        logMessage('Another worker is already building this structure');
        return;
    }
    
    // Assign worker to build
    worker.action = 'Building';
    worker.actionTarget = structure;
    worker.movementBeforeBuild = worker.movementLeft; // Save for tactical retreat
    worker.movementLeft = 0; // Worker can't move while building
    
    logMessage(`Worker resumed building ${structure.type}`);
    
    // Clear resume construction mode if active
    gameState.resumeConstructionMode = false;
    
    updateUI();
}

// Start production
function startProduction(unitType) {
    const entity = gameState.selectedEntity;
    if (!entity) return;
    
    const stats = gameState.stats[unitType];
    if (!stats) {
        logMessage(`Error: Unknown unit type ${unitType}`);
        return;
    }
    
    const player = gameState.players[gameState.currentPlayer - 1];
    
    if (player.silver < stats.SilverCost || player.lumber < stats.LumberCost) {
        logMessage('Insufficient resources');
        return;
    }
    
    player.silver -= stats.SilverCost;
    player.lumber -= stats.LumberCost;
    
    entity.productionQueue.push({
        type: unitType,
        progress: 0
    });
    
    logMessage(`Queued ${unitType} for production`);
    updateUI();
}

// Process turn
function endTurn(event) {
    // Check if shift key is held (escape hatch for stuck button)
    const forceEndTurn = event && event.shiftKey;
    
    // Prevent ending turn if there are undeployed units (unless forced)
    if (!forceEndTurn && hasUndeployedUnits()) {
        logMessage('Cannot end turn - deploy all ready units first (or Shift+Click to force)');
        return;
    }
    
    if (forceEndTurn && hasUndeployedUnits()) {
        logMessage('Force ending turn with undeployed units');
    }
    
    processTurn();
    
    // Switch player
    gameState.currentPlayer = gameState.currentPlayer === 1 ? 2 : 1;
    if (gameState.currentPlayer === 1) {
        gameState.turnNumber++;
    }
    
    // Reset movement for current player's units (except those currently building)
    const currentPlayerUnits = gameState.units.filter(u => u.player === gameState.currentPlayer);
    currentPlayerUnits.forEach(unit => {
        const stats = gameState.stats[unit.type];
        if (stats && unit.action !== 'Building') {
            unit.movementLeft = stats.Movement;
        } else if (unit.action === 'Building') {
            unit.movementLeft = 0; // Workers building cannot move
            delete unit.movementBeforeBuild; // Clear stale movement data from previous turn
        }
    });
    
    clearSelection();
    updateUI();
    logMessage(`--- Player ${gameState.currentPlayer} Turn ${gameState.turnNumber} ---`);
}

// Check if current player has undeployed units
function hasUndeployedUnits() {
    const currentPlayerStructures = gameState.structures.filter(s => s.player === gameState.currentPlayer);
    return currentPlayerStructures.some(structure => 
        structure.readyUnits && structure.readyUnits.length > 0
    );
}

// Utility: Clean up any invalid ready units (safety measure)
// Call this if button seems stuck and Shift+Click doesn't work
function cleanupInvalidReadyUnits() {
    gameState.structures.forEach(structure => {
        if (!structure.readyUnits) return;
        
        // Remove unit types that no longer exist in stats
        structure.readyUnits = structure.readyUnits.filter(unitType => 
            gameState.stats[unitType] !== undefined
        );
    });
    
    logMessage('Cleaned up invalid ready units');
    updateUI();
}

// Process turn actions
function processTurn() {
    const currentPlayerUnits = gameState.units.filter(u => u.player === gameState.currentPlayer);
    const currentPlayerStructures = gameState.structures.filter(s => s.player === gameState.currentPlayer);
    const player = gameState.players[gameState.currentPlayer - 1];
    
    // Process gathering
    currentPlayerUnits.forEach(unit => {
        if (unit.action === 'Gathering' && unit.actionTarget) {
            if (unit.actionTarget.type === 'SilverDeposit') {
                player.silver += 10;
                logMessage(`${unit.type} gathered 10 silver`);
            } else if (unit.actionTarget.type === 'Forest') {
                player.lumber += 10;
                logMessage(`${unit.type} gathered 10 lumber`);
            }
        }
    });
    
    // Process building
    currentPlayerUnits.forEach(unit => {
        if (unit.action === 'Building' && unit.actionTarget) {
            const structure = unit.actionTarget;
            const stats = gameState.stats[structure.type];
            if (!stats) {
                // Structure type was deleted - cancel building
                unit.action = 'Idle';
                unit.actionTarget = null;
                logMessage(`Warning: ${structure.type} no longer exists in stats`);
                return;
            }
            
            structure.buildProgress++;
            
            if (structure.buildProgress >= stats.BuildTime) {
                structure.hp = structure.maxHp;
                structure.action = 'Idle';
                unit.action = 'Idle';
                unit.actionTarget = null;
                logMessage(`${structure.type} construction completed`);
            }
        }
    });
    
    // Process production
    currentPlayerStructures.forEach(structure => {
        if (structure.action === 'Building') {
            // Still under construction
            return;
        }
        
        if (structure.productionQueue.length > 0) {
            const item = structure.productionQueue[0];
            const stats = gameState.stats[item.type];
            
            if (!stats) {
                // Unit type was deleted - remove from queue
                structure.productionQueue.shift();
                logMessage(`Warning: ${item.type} no longer exists in stats - removed from queue`);
                return;
            }
            
            item.progress++;
            
            if (item.progress >= stats.BuildTime) {
                // Unit is ready - add to ready queue
                structure.readyUnits.push(item.type);
                structure.productionQueue.shift();
                logMessage(`${item.type} production completed - ready to deploy`);
            }
        }
    });
}

// Stop current action
function stopAction() {
    if (gameState.selectedEntity) {
        const entity = gameState.selectedEntity;
        const wasBuildingAction = entity.action === 'Building';
        
        entity.action = 'Idle';
        entity.actionTarget = null;
        
        // If stopping building action, restore movement
        if (wasBuildingAction) {
            const stats = gameState.stats[entity.type];
            if (entity.movementBeforeBuild !== undefined) {
                // Same turn as building started - restore saved movement
                entity.movementLeft = entity.movementBeforeBuild;
                logMessage(`${entity.type} stopped building - movement restored (${entity.movementLeft})`);
            } else if (stats && stats.Movement) {
                // Turn boundary crossed - give full movement for this turn
                entity.movementLeft = stats.Movement;
                logMessage(`${entity.type} stopped building - full movement restored (${entity.movementLeft})`);
            }
            delete entity.movementBeforeBuild;
        } else {
            logMessage(`${entity.type} stopped current action`);
        }
        
        updateUI();
    }
}

// Start deploy mode
function startDeployMode(unitType) {
    const entity = gameState.selectedEntity;
    if (!entity || !entity.readyUnits || entity.readyUnits.length === 0) return;
    
    gameState.deployMode = true;
    gameState.deployUnitType = unitType;
    updateUI();
}

// Deploy a ready unit
function deployUnit(x, y) {
    const structure = gameState.selectedEntity;
    if (!structure || !gameState.deployMode || !gameState.deployUnitType) return;
    
    // Check if position is adjacent to structure
    const adjacent = getAdjacentPositions(structure.x, structure.y);
    const isAdjacent = adjacent.some(pos => pos.x === x && pos.y === y);
    
    if (!isAdjacent) {
        logMessage('Must deploy adjacent to structure');
        return;
    }
    
    if (getEntityAt(x, y)) {
        logMessage('Position occupied');
        return;
    }
    
    // Validate unit type still exists
    if (!gameState.stats[gameState.deployUnitType]) {
        logMessage(`Error: ${gameState.deployUnitType} no longer exists in stats - removing from queue`);
        // Remove from ready queue even if stats missing (prevents stuck button)
        const index = structure.readyUnits.indexOf(gameState.deployUnitType);
        if (index > -1) {
            structure.readyUnits.splice(index, 1);
        }
        gameState.deployMode = false;
        gameState.deployUnitType = null;
        updateUI();
        return;
    }
    
    // Deploy the unit
    addUnit(gameState.deployUnitType, structure.player, x, y, structure.player);
    
    // Remove from ready queue
    const index = structure.readyUnits.indexOf(gameState.deployUnitType);
    if (index > -1) {
        structure.readyUnits.splice(index, 1);
    }
    
    logMessage(`${gameState.deployUnitType} deployed at (${x}, ${y})`);
    
    gameState.deployMode = false;
    gameState.deployUnitType = null;
    updateUI();
}

// Handle right-click context action
function handleRightClick(x, y) {
    const targetEntity = getEntityAt(x, y);
    const selected = gameState.selectedEntity;
    
    // If in a pending mode and right-clicking a different friendly entity, cancel mode and select it
    if ((gameState.moveMode || gameState.deployMode || gameState.buildMode || gameState.resumeConstructionMode) && targetEntity && targetEntity.player === gameState.currentPlayer) {
        if (!selected || targetEntity.id !== selected.id) {
            gameState.moveMode = false;
            gameState.deployMode = false;
            gameState.deployUnitType = null;
            gameState.buildMode = false;
            gameState.buildStructureType = null;
            gameState.resumeConstructionMode = false;
            selectEntity(targetEntity);
            updateUI();
            return;
        }
    }
    
    // Nothing selected - right-click selects
    if (!selected) {
        if (targetEntity && targetEntity.player === gameState.currentPlayer) {
            selectEntity(targetEntity);
            updateUI();
        }
        return;
    }
    
    const stats = gameState.stats[selected.type];
    if (!stats) {
        logMessage(`Error: ${selected.type} no longer exists in stats`);
        clearSelection();
        updateUI();
        return;
    }
    
    // Structure selected with ready units - deploy
    if (stats.Type === 'Structure' && selected.readyUnits && selected.readyUnits.length > 0) {
        if (!targetEntity) {
            // Deploy first ready unit
            gameState.deployMode = true;
            gameState.deployUnitType = selected.readyUnits[0];
            deployUnit(x, y);
            return;
        }
    }
    
    // Unit selected
    if (stats.Type === 'Unit' && selected.player === gameState.currentPlayer) {
        // Click on resource - gather
        if (targetEntity && stats.CanGather) {
            const resourceStats = gameState.stats[targetEntity.type];
            if (resourceStats && resourceStats.Type === 'Resource') {
                // Check if adjacent
                const distance = Math.abs(selected.x - x) + Math.abs(selected.y - y);
                if (distance <= 1) {
                    selected.action = 'Gathering';
                    selected.actionTarget = targetEntity;
                    logMessage(`${selected.type} gathering from ${targetEntity.type}`);
                    updateUI();
                    return;
                }
            }
        }
        
        // Click on incomplete structure - resume building
        if (targetEntity && stats.CanBuild) {
            const targetStats = gameState.stats[targetEntity.type];
            if (targetStats && targetStats.Type === 'Structure' && targetEntity.action === 'Building') {
                // Check if adjacent
                const distance = Math.abs(selected.x - x) + Math.abs(selected.y - y);
                if (distance <= 1) {
                    resumeBuilding(targetEntity);
                    return;
                }
            }
        }
        
        // Click on empty space - move
        if (!targetEntity && selected.movementLeft > 0) {
            handleMove(x, y);
            return;
        }
        
        // Click on friendly unit - select it instead
        if (targetEntity && targetEntity.player === gameState.currentPlayer) {
            selectEntity(targetEntity);
            updateUI();
            return;
        }
    }
}

// Logging
function logMessage(message) {
    const log = document.getElementById('game-log');
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.textContent = `[Turn ${gameState.turnNumber}] ${message}`;
    log.appendChild(entry);
    log.scrollTop = log.scrollHeight;
}

// Initialize on load
window.onload = initGame;

// Add keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Don't trigger shortcuts if typing in an input/textarea
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') {
        return;
    }
    
    // Escape key cancels current mode or clears selection
    if (e.key === 'Escape') {
        if (gameState.buildMode) {
            logMessage('Build cancelled');
            gameState.buildMode = false;
            gameState.buildStructureType = null;
            updateUI();
        } else if (gameState.resumeConstructionMode) {
            logMessage('Resume construction cancelled');
            gameState.resumeConstructionMode = false;
            updateUI();
        } else if (gameState.deployMode) {
            logMessage('Deploy cancelled');
            gameState.deployMode = false;
            gameState.deployUnitType = null;
            updateUI();
        } else if (gameState.moveMode) {
            logMessage('Move cancelled');
            gameState.moveMode = false;
            updateUI();
        } else if (gameState.selectedEntity) {
            clearSelection();
            updateUI();
        }
    }
});