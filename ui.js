// Create grid
function createGrid() {
    const grid = document.getElementById('grid');
    grid.innerHTML = '';
    
    for (let y = 0; y < gameState.gridSize; y++) {
        for (let x = 0; x < gameState.gridSize; x++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.x = x;
            cell.dataset.y = y;
            cell.onclick = () => handleCellClick(x, y);
            cell.oncontextmenu = (e) => {
                e.preventDefault();
                handleRightClick(x, y);
            };
            grid.appendChild(cell);
        }
    }
}

// Update UI
function updateUI() {
    updateGrid();
    updateSidebar();
    updateStatsTable();
}

// Update grid display
function updateGrid() {
    const cells = document.querySelectorAll('.cell');
    
    // Pre-calculate reachable tiles once (not per cell)
    let reachableTiles = null;
    let deployablePositions = null;
    let buildablePositions = null;
    let resumableStructures = null;
    
    if (gameState.selectedEntity) {
        const selected = gameState.selectedEntity;
        const stats = gameState.stats[selected.type];
        
        // Show movement range for units with movement
        const shouldShowRange = gameState.moveMode || 
            (stats && stats.Type === 'Unit' && selected.movementLeft > 0);
        
        if (shouldShowRange) {
            reachableTiles = getReachableTiles(selected.x, selected.y, selected.movementLeft);
        }
        
        // Show deploy zones if structure has ready units OR in deploy mode
        if (stats && stats.Type === 'Structure' && selected.readyUnits && selected.readyUnits.length > 0) {
            deployablePositions = new Set();
            const adjacent = getAdjacentPositions(selected.x, selected.y);
            adjacent.forEach(pos => {
                if (!getEntityAt(pos.x, pos.y)) {
                    deployablePositions.add(posKey(pos.x, pos.y));
                }
            });
        }
        
        // Show build zones if in build mode
        if (gameState.buildMode && stats && stats.Type === 'Unit') {
            buildablePositions = new Set();
            const adjacent = getAdjacentPositions(selected.x, selected.y);
            adjacent.forEach(pos => {
                if (!getEntityAt(pos.x, pos.y)) {
                    buildablePositions.add(posKey(pos.x, pos.y));
                }
            });
        }
        
        // Show resumable structures if worker with CanBuild selected (indicates right-click availability)
        // OR if in resume construction mode (button mode active)
        if (stats && stats.Type === 'Unit' && stats.CanBuild) {
            const incompleteStructures = findAdjacentIncompleteStructures(selected.x, selected.y);
            if (incompleteStructures.length > 0) {
                resumableStructures = new Set();
                incompleteStructures.forEach(structure => {
                    resumableStructures.add(posKey(structure.x, structure.y));
                });
            }
        }
    }
    
    cells.forEach(cell => {
        const x = parseInt(cell.dataset.x);
        const y = parseInt(cell.dataset.y);
        const entity = getEntityAt(x, y);
        
        cell.className = 'cell';
        cell.innerHTML = '';
        
        if (entity) {
            if (entity.type && gameState.stats[entity.type]) {
                const stats = gameState.stats[entity.type];
                
                if (stats.Type === 'Resource') {
                    cell.classList.add('has-resource');
                    cell.innerHTML = entity.type === 'SilverDeposit' ? '💰' : '🌲';
                } else if (stats.Type === 'Structure') {
                    cell.classList.add('has-structure');
                    const token = document.createElement('span');
                    token.className = 'token faction-' + gameState.players[entity.player - 1].faction.toLowerCase();
                    token.textContent = entity.type[0];
                    cell.appendChild(token);
                } else {
                    cell.classList.add('has-unit');
                    const token = document.createElement('span');
                    token.className = 'token faction-' + gameState.players[entity.player - 1].faction.toLowerCase();
                    token.textContent = entity.type[0];
                    cell.appendChild(token);
                }
            }
            
            if (gameState.selectedEntity && entity.id === gameState.selectedEntity.id) {
                cell.classList.add('selected');
            }
        }
        
        // Show move targets (using pre-calculated reachable tiles)
        if (reachableTiles && reachableTiles.has(posKey(x, y))) {
            cell.classList.add('move-target');
        }
        
        // Show deploy zones (using pre-calculated positions)
        if (deployablePositions && deployablePositions.has(posKey(x, y))) {
            cell.classList.add('deploy-target');
        }
        
        // Show build zones (using pre-calculated positions)
        if (buildablePositions && buildablePositions.has(posKey(x, y))) {
            cell.classList.add('build-target');
        }
        
        // Show resumable structures (using pre-calculated positions)
        if (resumableStructures && resumableStructures.has(posKey(x, y))) {
            cell.classList.add('resume-target');
        }
    });
}

// Update sidebar
function updateSidebar() {
    const player = gameState.players[gameState.currentPlayer - 1];
    
    document.getElementById('turn-number').textContent = gameState.turnNumber;
    document.getElementById('current-player').textContent = `${player.name} (${player.faction})`;
    document.getElementById('silver').textContent = player.silver;
    document.getElementById('lumber').textContent = player.lumber;
    
    const selectionInfo = document.getElementById('selection-info');
    const actionsPanel = document.getElementById('actions-panel');
    
    if (gameState.selectedEntity) {
        const entity = gameState.selectedEntity;
        const stats = gameState.stats[entity.type];
        
        if (!stats) {
            selectionInfo.innerHTML = '<p>Unknown entity type</p>';
            actionsPanel.innerHTML = '<p>No actions available</p>';
            return;
        }
        
        let info = `<p><strong>${entity.type}</strong></p>`;
        info += `<p>HP: ${entity.hp}/${entity.maxHp}</p>`;
        
        if (stats.Type !== 'Resource') {
            // Show construction progress for structures being built
            if (stats.Type === 'Structure' && entity.action === 'Building') {
                info += `<p>Construction: ${entity.buildProgress}/${stats.BuildTime}</p>`;
            } else {
                info += `<p>Action: ${entity.action}</p>`;
            }
            
            if (stats.Type === 'Unit') {
                info += `<p>Movement: ${entity.movementLeft}/${stats.Movement}</p>`;
            }
            
            if (stats.Type === 'Structure') {
                // Show production queue
                if (entity.productionQueue.length > 0) {
                    info += '<div class="production-queue"><p><strong>Production Queue:</strong></p>';
                    entity.productionQueue.forEach(item => {
                        const itemStats = gameState.stats[item.type];
                        if (itemStats) {
                            info += `<div class="queue-item">${item.type} (${item.progress}/${itemStats.BuildTime})</div>`;
                        } else {
                            info += `<div class="queue-item">${item.type} (INVALID)</div>`;
                        }
                    });
                    info += '</div>';
                }
                
                // Show ready units
                if (entity.readyUnits && entity.readyUnits.length > 0) {
                    info += '<div class="production-queue"><p><strong>Ready to Deploy:</strong></p>';
                    entity.readyUnits.forEach(unitType => {
                        info += `<div class="queue-item">${unitType}</div>`;
                    });
                    info += '</div>';
                }
            }
        }
        
        selectionInfo.innerHTML = info;
        
        // Actions - with primary button highlighting
        let actions = '';
        let hasPrimaryAction = false;
        
        if (stats.Type === 'Unit' && entity.player === gameState.currentPlayer) {
            // Move is primary action if unit has movement left AND not currently building
            const isBuilding = entity.action === 'Building';
            if (entity.movementLeft > 0 && !isBuilding && !hasPrimaryAction) {
                actions += '<button class="action-btn primary" onclick="startMoveMode()">Move</button>';
                hasPrimaryAction = true;
            } else if (entity.movementLeft > 0 && !isBuilding) {
                actions += '<button class="action-btn" onclick="startMoveMode()">Move</button>';
            }
            
            if (stats.CanGather && findAdjacentResource(entity.x, entity.y)) {
                actions += '<button class="action-btn" onclick="startGathering()">Gather</button>';
            }
            
            // Resume Construction button if adjacent incomplete structures exist
            if (stats.CanBuild && !isBuilding) {
                const incompleteStructures = findAdjacentIncompleteStructures(entity.x, entity.y);
                if (incompleteStructures.length > 0) {
                    actions += '<button class="action-btn" onclick="startResumeConstructionMode()">Resume Construction</button>';
                }
                
                // New building options - show BuildTime alongside costs
                const buildables = Object.values(gameState.stats).filter(s => s.Type === 'Structure');
                buildables.forEach(buildable => {
                    actions += `<button class="action-btn" onclick="startBuilding('${buildable.Name}')">${buildable.Name} (${buildable.SilverCost}💰 ${buildable.LumberCost}🌲 ${buildable.BuildTime}⏱)</button>`;
                });
            }
            
            if (entity.action !== 'Idle') {
                actions += '<button class="action-btn" onclick="stopAction()">Stop</button>';
            }
        }
        
        if (stats.Type === 'Structure' && entity.player === gameState.currentPlayer && entity.action !== 'Building') {
            // Deploy ready units
            if (entity.readyUnits && entity.readyUnits.length > 0) {
                entity.readyUnits.forEach(unitType => {
                    actions += `<button class="action-btn" onclick="startDeployMode('${unitType}')">Deploy ${unitType}</button>`;
                });
            }
            
            // Production actions
            if (stats.CanProduce.length > 0) {
                stats.CanProduce.forEach(unitType => {
                    const unitStats = gameState.stats[unitType];
                    if (unitStats) {
                        actions += `<button class="action-btn" onclick="startProduction('${unitType}')">${unitType} (${unitStats.SilverCost}💰 ${unitStats.LumberCost}🌲)</button>`;
                    }
                });
            }
        }
        
        // Incomplete structure - show demolish option
        if (stats.Type === 'Structure' && entity.player === gameState.currentPlayer && entity.action === 'Building') {
            actions += `<button class="action-btn" onclick="demolishStructure(gameState.structures.find(s => s.id === ${entity.id}))" style="background: #8a4a4a;">Demolish (Refund Resources)</button>`;
        }
        
        // Add Cancel button if in any mode
        if (gameState.buildMode) {
            actions += '<button class="action-btn" onclick="cancelBuildMode()" style="background: #8a4a4a;">Cancel Build</button>';
        } else if (gameState.resumeConstructionMode) {
            actions += '<button class="action-btn" onclick="cancelResumeConstructionMode()" style="background: #8a4a4a;">Cancel Resume</button>';
        } else if (gameState.deployMode) {
            actions += '<button class="action-btn" onclick="cancelDeployMode()" style="background: #8a4a4a;">Cancel Deploy</button>';
        } else if (gameState.moveMode) {
            actions += '<button class="action-btn" onclick="cancelMoveMode()" style="background: #8a4a4a;">Cancel Move</button>';
        }
        
        actionsPanel.innerHTML = actions || '<p>No actions available</p>';
    } else {
        selectionInfo.innerHTML = '<p>Click a unit or structure to select it</p>';
        actionsPanel.innerHTML = '<p>No unit selected</p>';
    }
    
    // Update End Turn button state
    const endTurnBtn = document.getElementById('end-turn-btn');
    const turnWarning = document.getElementById('turn-warning');
    
    // Safety check - if DOM elements don't exist, skip
    if (!endTurnBtn || !turnWarning) return;
    
    if (hasUndeployedUnits()) {
        // Don't use disabled attribute - it prevents all click events including shift-click
        // Instead use CSS to make it look/feel disabled
        endTurnBtn.classList.add('turn-blocked');
        turnWarning.innerHTML = 'Deploy all ready units before ending turn<br><span style="font-size: 10px; color: #aaa;">(Shift+Click to force end turn)</span>';
    } else {
        endTurnBtn.classList.remove('turn-blocked');
        turnWarning.textContent = '';
    }
}

// Stats Table Management
function updateStatsTable() {
    const headers = ['Name', 'Type', 'Faction', 'HP', 'Movement', 'BuildTime', 'SilverCost', 'LumberCost', 'CanGather', 'CanBuild', 'CanProduce', 'Actions'];
    const headerRow = document.getElementById('stats-header');
    const tbody = document.getElementById('stats-body');
    
    // Build header
    headerRow.innerHTML = '';
    headers.forEach(header => {
        const th = document.createElement('th');
        th.textContent = header;
        headerRow.appendChild(th);
    });
    
    // Build rows
    tbody.innerHTML = '';
    Object.values(gameState.stats).forEach((stat, index) => {
        const row = document.createElement('tr');
        row.dataset.name = stat.Name;
        
        // Name
        let cell = document.createElement('td');
        cell.innerHTML = `<input type="text" value="${stat.Name}" data-field="Name">`;
        row.appendChild(cell);
        
        // Type
        cell = document.createElement('td');
        cell.innerHTML = `
            <select data-field="Type">
                <option value="Unit" ${stat.Type === 'Unit' ? 'selected' : ''}>Unit</option>
                <option value="Structure" ${stat.Type === 'Structure' ? 'selected' : ''}>Structure</option>
                <option value="Resource" ${stat.Type === 'Resource' ? 'selected' : ''}>Resource</option>
            </select>
        `;
        row.appendChild(cell);
        
        // Faction
        cell = document.createElement('td');
        cell.innerHTML = `
            <select data-field="Faction">
                <option value="All" ${stat.Faction === 'All' ? 'selected' : ''}>All</option>
                <option value="Dwarf" ${stat.Faction === 'Dwarf' ? 'selected' : ''}>Dwarf</option>
                <option value="Elf" ${stat.Faction === 'Elf' ? 'selected' : ''}>Elf</option>
                <option value="Orc" ${stat.Faction === 'Orc' ? 'selected' : ''}>Orc</option>
            </select>
        `;
        row.appendChild(cell);
        
        // Numeric fields
        ['HP', 'Movement', 'BuildTime', 'SilverCost', 'LumberCost'].forEach(field => {
            cell = document.createElement('td');
            cell.innerHTML = `<input type="number" value="${stat[field]}" data-field="${field}" style="width: 70px;">`;
            row.appendChild(cell);
        });
        
        // Boolean fields
        ['CanGather', 'CanBuild'].forEach(field => {
            cell = document.createElement('td');
            cell.innerHTML = `
                <select data-field="${field}" style="width: 80px;">
                    <option value="true" ${stat[field] === true ? 'selected' : ''}>true</option>
                    <option value="false" ${stat[field] === false ? 'selected' : ''}>false</option>
                </select>
            `;
            row.appendChild(cell);
        });
        
        // CanProduce
        cell = document.createElement('td');
        cell.innerHTML = `<input type="text" value="${stat.CanProduce.join(';')}" data-field="CanProduce" placeholder="Unit1;Unit2">`;
        row.appendChild(cell);
        
        // Actions
        cell = document.createElement('td');
        cell.innerHTML = `<button class="delete-row-btn" onclick="deleteStatRow('${stat.Name}')">Delete</button>`;
        row.appendChild(cell);
        
        tbody.appendChild(row);
    });
}

function saveStatsFromTable() {
    const tbody = document.getElementById('stats-body');
    const rows = tbody.querySelectorAll('tr');
    
    const newStats = {};
    
    rows.forEach(row => {
        const stat = {};
        const inputs = row.querySelectorAll('input, select');
        
        inputs.forEach(input => {
            const field = input.dataset.field;
            if (!field) return;
            
            let value = input.value.trim();
            
            if (field === 'HP' || field === 'Movement' || field === 'BuildTime' || 
                field === 'SilverCost' || field === 'LumberCost') {
                stat[field] = parseInt(value) || 0;
            } else if (field === 'CanGather' || field === 'CanBuild') {
                stat[field] = value === 'true';
            } else if (field === 'CanProduce') {
                stat[field] = value ? value.split(';').map(s => s.trim()).filter(s => s) : [];
            } else {
                stat[field] = value;
            }
        });
        
        if (stat.Name) {
            newStats[stat.Name] = stat;
        }
    });
    
    gameState.stats = newStats;
    logMessage('Stats saved from table');
    updateStatsTable();
}

function addNewRow() {
    const newStat = {
        Name: 'NewUnit',
        Type: 'Unit',
        Faction: 'All',
        HP: 100,
        Movement: 2,
        BuildTime: 1,
        SilverCost: 50,
        LumberCost: 0,
        CanGather: false,
        CanBuild: false,
        CanProduce: []
    };
    
    gameState.stats['NewUnit'] = newStat;
    updateStatsTable();
}

function deleteStatRow(name) {
    if (confirm(`Delete ${name}?`)) {
        delete gameState.stats[name];
        updateStatsTable();
        logMessage(`Deleted ${name} from stats`);
    }
}

function resetDefaultStats() {
    if (confirm('Reset all stats to defaults? This will lose any changes.')) {
        loadStatsFromCSV(defaultStatsCSV);
        updateStatsTable();
    }
}

function downloadCSV() {
    const csv = generateCSVFromStats();
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rts_stats.csv';
    a.click();
    URL.revokeObjectURL(url);
}

function loadCSVFromFile() {
    const input = document.getElementById('csv-file-input');
    const file = input.files[0];
    
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const csvText = e.target.result;
            loadStatsFromCSV(csvText);
            updateStatsTable();
        };
        reader.readAsText(file);
    }
}

// Tab switching
function switchTab(tabName) {
    document.querySelectorAll('.tab').forEach(tab => tab.classList.remove('active'));
    document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
    
    event.target.classList.add('active');
    document.getElementById(tabName + '-tab').classList.add('active');
}