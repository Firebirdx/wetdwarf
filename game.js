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
    if (gameState.moveMode) {
        handleMove(x, y);
        return;
    }
    
    if (gameState.deployMode) {
        deployUnit(x, y);
        return;
    }
    
    const entity = getEntityAt(x, y);
    
    if (entity && (entity.player === gameState.currentPlayer || entity.type === 'Resource')) {
        selectEntity(entity);
    } else {
        // Clicking empty space or enemy - clear selection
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
}

// Clear selection
function clearSelection() {
    gameState.selectedEntity = null;
    gameState.moveMode = false;
    gameState.deployMode = false;
    gameState.deployUnitType = null;
}

// Start move mode
function startMoveMode() {
    gameState.moveMode = true;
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

// Start building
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
    
    // Find adjacent empty cell
    const adjacent = getAdjacentPositions(entity.x, entity.y);
    
    for (const pos of adjacent) {
        if (isValidPosition(pos.x, pos.y) && !getEntityAt(pos.x, pos.y)) {
            player.silver -= stats.SilverCost;
            player.lumber -= stats.LumberCost;
            
            const structure = {
                id: nextEntityId++,
                type: structureType,
                player: gameState.currentPlayer,
                x: pos.x,
                y: pos.y,
                hp: 1,
                maxHp: stats.HP,
                action: 'Building',
                buildProgress: 0,
                productionQueue: [],
                productionProgress: 0,
                readyUnits: []
            };
            
            gameState.structures.push(structure);
            entity.action = 'Building';
            entity.actionTarget = structure;
            
            logMessage(`Started building ${structureType} at (${pos.x}, ${pos.y})`);
            updateUI();
            return;
        }
    }
    
    logMessage('No adjacent empty cell for building');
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
    
    // Reset movement for current player's units
    const currentPlayerUnits = gameState.units.filter(u => u.player === gameState.currentPlayer);
    currentPlayerUnits.forEach(unit => {
        const stats = gameState.stats[unit.type];
        if (stats) {
            unit.movementLeft = stats.Movement;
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
        gameState.selectedEntity.action = 'Idle';
        gameState.selectedEntity.actionTarget = null;
        logMessage(`${gameState.selectedEntity.type} stopped current action`);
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
    // Escape key clears selection
    if (e.key === 'Escape') {
        clearSelection();
        updateUI();
    }
});