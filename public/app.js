class MicroscopeSimulation {
    constructor() {
        this.canvas = document.getElementById('microscopeCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.focus = 0;
        this.targetFocus = 0;
        this.magnification = 1000;
        this.cellType = 'animal';
        this.stainType = 'normal';
        this.coarseKnobAngle = 0;
        this.fineKnobAngle = 0;
        this.cells = [];
        this.showGrid = false;
        this.countMarkers = [];
        this.userCount = 0;
        this.actualCellCount = 0;
        this.correctCount = 0;
        this.mitosisPhase = 'interphase';
        this.mitosisPlaying = false;
        this.mitosisProgress = 0;
        this.mitosisCell = null;
        this.isDrawing = false;
        this.pendingDraw = false;
        this.focusSmoothFactor = 0.25;
        this.init();
    }

    init() {
        this.generateCells();
        this.setupEventListeners();
        this.createGridOverlay();
        this.createFluorescentOverlay();
        this.animate();
        this.loadRecords();
    }

    createGridOverlay() {
        const container = document.querySelector('.view-container');
        const grid = document.createElement('canvas');
        grid.className = 'grid-overlay';
        grid.width = 500;
        grid.height = 500;
        grid.style.display = 'none';
        container.insertBefore(grid, container.firstChild);
        this.gridCanvas = grid;
        this.gridCtx = grid.getContext('2d');
    }

    createFluorescentOverlay() {
        const container = document.querySelector('.view-container');
        const glow = document.createElement('div');
        glow.className = 'fluorescent-glow';
        glow.style.display = 'none';
        container.insertBefore(glow, container.firstChild);
        this.fluorescentGlow = glow;
    }

    generateCells() {
        this.cells = [];
        const isBlood = this.cellType === 'blood';
        const cellCount = isBlood ? (this.magnification <= 100 ? 40 : 
                                      this.magnification <= 400 ? 25 : 15) :
                                   (this.magnification <= 100 ? 15 : 
                                    this.magnification <= 400 ? 8 : 4);
        
        this.actualCellCount = 0;
        
        for (let i = 0; i < cellCount; i++) {
            const cell = {
                id: Date.now() + i,
                x: 80 + Math.random() * 340,
                y: 80 + Math.random() * 340,
                size: isBlood ? (12 + Math.random() * 8) : (30 + Math.random() * 40),
                rotation: Math.random() * Math.PI * 2,
                wobble: Math.random() * 0.1,
                type: isBlood ? this.getRandomBloodCellType() : this.cellType,
                organelles: this.generateOrganelles(isBlood ? 'blood' : this.cellType),
                countable: isBlood && Math.random() > 0.3,
                marked: false
            };
            this.cells.push(cell);
            if (cell.countable) this.actualCellCount++;
        }
        
        if (this.cellType === 'mitosis' || this.mitosisPlaying) {
            this.generateMitosisCell();
        }
    }

    getRandomBloodCellType() {
        const rand = Math.random();
        if (rand < 0.7) return 'rbc';
        if (rand < 0.9) return 'wbc';
        return 'platelet';
    }

    generateOrganelles(type) {
        const organelles = [];
        if (type === 'animal') {
            organelles.push({ type: 'nucleus', size: 0.3, color: '#4a6fa5' });
            organelles.push({ type: 'mitochondria', count: 3 });
        } else if (type === 'plant') {
            organelles.push({ type: 'nucleus', size: 0.25, color: '#4a6fa5' });
            organelles.push({ type: 'chloroplast', count: 5 });
            organelles.push({ type: 'vacuole', size: 0.5 });
        } else if (type === 'bacteria') {
            organelles.push({ type: 'dna', color: '#e74c3c' });
        }
        return organelles;
    }

    generateMitosisCell() {
        this.mitosisCell = {
            x: 250,
            y: 250,
            size: 60,
            phase: this.mitosisPhase
        };
    }

    setupEventListeners() {
        document.querySelectorAll('.knob-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const knob = e.target.dataset.knob;
                const direction = e.target.dataset.direction;
                this.adjustFocus(knob, direction);
            });
            
            btn.addEventListener('mousedown', (e) => {
                e.target.classList.add('pressed');
            });
            btn.addEventListener('mouseup', (e) => {
                e.target.classList.remove('pressed');
            });
            btn.addEventListener('mouseleave', (e) => {
                e.target.classList.remove('pressed');
            });
        });

        document.querySelectorAll('.mag-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.mag-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.magnification = parseInt(e.target.dataset.mag);
                document.getElementById('currentMagnification').textContent = this.magnification;
                this.updateScaleBar();
                this.generateCells();
                this.resetCounting();
            });
        });

        document.querySelectorAll('.cell-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.cell-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.cellType = e.target.dataset.cell;
                this.generateCells();
                this.resetCounting();
                if (this.cellType === 'blood') {
                    this.showGrid = true;
                    this.gridCanvas.style.display = 'block';
                    document.getElementById('toggleGridBtn').textContent = '📐 隐藏网格';
                    this.drawHemocytometerGrid();
                } else {
                    this.showGrid = false;
                    this.gridCanvas.style.display = 'none';
                    document.getElementById('toggleGridBtn').textContent = '📐 显示网格';
                }
            });
        });

        document.querySelectorAll('.objective').forEach(obj => {
            obj.addEventListener('click', (e) => {
                document.querySelectorAll('.objective').forEach(o => o.classList.remove('active'));
                e.target.classList.add('active');
                const mag = parseInt(e.target.dataset.magnification);
                this.magnification = mag;
                document.getElementById('currentMagnification').textContent = mag;
                document.querySelectorAll('.mag-btn').forEach(btn => {
                    btn.classList.toggle('active', parseInt(btn.dataset.mag) === mag);
                });
                this.updateScaleBar();
                this.generateCells();
                this.resetCounting();
            });
        });

        document.querySelectorAll('.stain-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.stain-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.stainType = e.target.dataset.stain;
                this.updateStainEffect();
                this.resetFocusToClear();
            });
        });

        document.getElementById('toggleGridBtn').addEventListener('click', () => {
            this.showGrid = !this.showGrid;
            this.gridCanvas.style.display = this.showGrid ? 'block' : 'none';
            document.getElementById('toggleGridBtn').textContent = 
                this.showGrid ? '📐 隐藏网格' : '📐 显示网格';
            if (this.showGrid) {
                this.drawHemocytometerGrid();
                this.gridCanvas.classList.add('clickable-grid');
            } else {
                this.gridCanvas.classList.remove('clickable-grid');
            }
        });

        this.gridCanvas.addEventListener('click', (e) => {
            if (!this.showGrid || this.cellType !== 'blood') return;
            const rect = this.gridCanvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            this.addCountMarker(x, y);
        });

        document.getElementById('verifyCountBtn').addEventListener('click', () => {
            this.verifyCount();
        });

        document.getElementById('resetCountBtn').addEventListener('click', () => {
            this.resetCounting();
        });

        document.querySelectorAll('.phase-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.phase-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.mitosisPhase = e.target.dataset.phase;
                this.mitosisPlaying = false;
                this.updatePhaseDisplay();
                if (this.mitosisCell) {
                    this.mitosisCell.phase = this.mitosisPhase;
                }
            });
        });

        document.getElementById('playMitosisBtn').addEventListener('click', () => {
            if (!this.mitosisCell) {
                this.generateMitosisCell();
            }
            this.mitosisPlaying = true;
            this.mitosisProgress = 0;
        });

        document.getElementById('pauseMitosisBtn').addEventListener('click', () => {
            this.mitosisPlaying = false;
        });

        document.getElementById('saveRecordBtn').addEventListener('click', () => {
            this.saveRecord();
        });
    }

    updateStainEffect() {
        const container = document.querySelector('.view-container');
        if (this.stainType === 'fluorescence') {
            container.classList.add('fluorescent-mode');
            this.fluorescentGlow.style.display = 'block';
        } else {
            container.classList.remove('fluorescent-mode');
            this.fluorescentGlow.style.display = 'none';
        }
    }

    resetFocusToClear() {
        this.targetFocus = 50;
        this.focus = 50;
        this.coarseKnobAngle = 0;
        this.fineKnobAngle = 0;
        
        document.querySelector('#coarseKnob .knob-indicator').style.transform = 'rotate(0deg)';
        document.querySelector('#fineKnob .knob-indicator').style.transform = 'rotate(0deg)';
        
        document.getElementById('focusScore').textContent = '100';
        document.getElementById('focusFill').style.width = '100%';
    }

    drawHemocytometerGrid() {
        const ctx = this.gridCtx;
        ctx.clearRect(0, 0, 500, 500);
        
        ctx.strokeStyle = 'rgba(78, 205, 196, 0.6)';
        ctx.lineWidth = 1;
        
        const centerX = 250;
        const centerY = 250;
        const gridSize = 200;
        const squareSize = gridSize / 5;
        
        ctx.strokeRect(centerX - gridSize/2, centerY - gridSize/2, gridSize, gridSize);
        
        for (let i = 1; i < 5; i++) {
            ctx.beginPath();
            ctx.moveTo(centerX - gridSize/2 + i * squareSize, centerY - gridSize/2);
            ctx.lineTo(centerX - gridSize/2 + i * squareSize, centerY + gridSize/2);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(centerX - gridSize/2, centerY - gridSize/2 + i * squareSize);
            ctx.lineTo(centerX + gridSize/2, centerY - gridSize/2 + i * squareSize);
            ctx.stroke();
        }
        
        for (let i = 1; i <= 20; i++) {
            ctx.beginPath();
            ctx.moveTo(centerX - gridSize/2 + i * (squareSize/4), centerY - gridSize/2);
            ctx.lineTo(centerX - gridSize/2 + i * (squareSize/4), centerY - gridSize/2 + 5);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(centerX - gridSize/2, centerY - gridSize/2 + i * (squareSize/4));
            ctx.lineTo(centerX - gridSize/2 + 5, centerY - gridSize/2 + i * (squareSize/4));
            ctx.stroke();
        }
        
        ctx.fillStyle = 'rgba(78, 205, 196, 0.8)';
        ctx.font = '10px Arial';
        ctx.fillText('计数区', centerX - 15, centerY - gridSize/2 - 5);
        
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(233, 69, 96, 0.4)';
        ctx.lineWidth = 1;
        ctx.strokeRect(centerX - gridSize/4 - squareSize/2, centerY - gridSize/4 - squareSize/2, squareSize, squareSize);
        ctx.setLineDash([]);
    }

    addCountMarker(x, y) {
        const gridCenterX = 250;
        const gridCenterY = 250;
        const gridSize = 200;
        const gridLeft = gridCenterX - gridSize/2;
        const gridRight = gridCenterX + gridSize/2;
        const gridTop = gridCenterY - gridSize/2;
        const gridBottom = gridCenterY + gridSize/2;
        
        const inGrid = x >= gridLeft && x <= gridRight && y >= gridTop && y <= gridBottom;
        if (!inGrid) return;
        
        const minDistance = 15;
        const tooClose = this.countMarkers.some(m => {
            const dist = Math.sqrt(Math.pow(m.x - x, 2) + Math.pow(m.y - y, 2));
            return dist < minDistance;
        });
        
        if (tooClose) return;
        
        let matchedCell = null;
        for (const cell of this.cells) {
            if (!cell.countable) continue;
            const dist = Math.sqrt(Math.pow(cell.x - x, 2) + Math.pow(cell.y - y, 2));
            if (dist < cell.size * 1.5 && !cell.marked) {
                matchedCell = cell;
                break;
            }
        }
        
        const marker = {
            x: x,
            y: y,
            id: this.userCount + 1,
            correct: null,
            matchedCellId: matchedCell ? matchedCell.id || Date.now() : null
        };
        
        if (matchedCell) {
            matchedCell.marked = true;
            matchedCell.id = matchedCell.id || Date.now();
        }
        
        this.countMarkers.push(marker);
        this.userCount++;
        
        const div = document.createElement('div');
        div.className = 'count-marker';
        div.style.left = (x + 10) + 'px';
        div.style.top = (y + 10) + 'px';
        div.textContent = marker.id;
        div.dataset.id = marker.id;
        document.querySelector('.view-container').appendChild(div);
        
        document.getElementById('cellCount').textContent = this.userCount;
    }

    verifyCount() {
        let correct = 0;
        const gridCenterX = 250;
        const gridCenterY = 250;
        const gridSize = 200;
        const gridLeft = gridCenterX - gridSize/2;
        const gridRight = gridCenterX + gridSize/2;
        const gridTop = gridCenterY - gridSize/2;
        const gridBottom = gridCenterY + gridSize/2;
        
        this.countMarkers.forEach((marker, index) => {
            const inGrid = marker.x >= gridLeft && marker.x <= gridRight &&
                          marker.y >= gridTop && marker.y <= gridBottom;
            
            const nearCell = this.cells.some(cell => {
                if (!cell.countable) return false;
                const dist = Math.sqrt(Math.pow(marker.x - cell.x, 2) + Math.pow(marker.y - cell.y, 2));
                return dist < cell.size * 1.5;
            });
            
            marker.correct = inGrid && nearCell;
            if (marker.correct) correct++;
        });
        
        this.correctCount = correct;
        const accuracy = this.userCount > 0 ? Math.round((correct / this.userCount) * 100) : 0;
        
        document.getElementById('correctCount').textContent = correct;
        document.getElementById('accuracy').textContent = accuracy;
        
        document.querySelectorAll('.count-marker').forEach(div => {
            const id = parseInt(div.dataset.id);
            const marker = this.countMarkers.find(m => m.id === id);
            if (marker) {
                div.classList.remove('correct', 'incorrect');
                div.classList.add(marker.correct ? 'correct' : 'incorrect');
            }
        });
    }

    resetCounting() {
        this.countMarkers = [];
        this.userCount = 0;
        this.correctCount = 0;
        this.cells.forEach(cell => {
            cell.marked = false;
        });
        document.querySelectorAll('.count-marker').forEach(m => m.remove());
        document.getElementById('cellCount').textContent = '0';
        document.getElementById('correctCount').textContent = '0';
        document.getElementById('accuracy').textContent = '0';
    }

    updatePhaseDisplay() {
        const phaseNames = {
            interphase: '间期',
            prophase: '前期',
            metaphase: '中期',
            anaphase: '后期',
            telophase: '末期'
        };
        document.getElementById('currentPhase').textContent = phaseNames[this.mitosisPhase] || this.mitosisPhase;
    }

    adjustFocus(knob, direction) {
        const step = knob === 'coarse' ? 5 : 1;
        const delta = direction === 'up' ? step : -step;
        
        if (knob === 'coarse') {
            this.coarseKnobAngle += direction === 'up' ? 15 : -15;
            document.querySelector('#coarseKnob .knob-indicator').style.transform = 
                `rotate(${this.coarseKnobAngle}deg)`;
        } else {
            this.fineKnobAngle += direction === 'up' ? 15 : -15;
            document.querySelector('#fineKnob .knob-indicator').style.transform = 
                `rotate(${this.fineKnobAngle}deg)`;
        }

        this.targetFocus = Math.max(0, Math.min(100, this.targetFocus + delta));
    }

    updateScaleBar() {
        const scaleMap = { 100: '100μm', 400: '20μm', 1000: '10μm' };
        document.getElementById('scaleText').textContent = scaleMap[this.magnification] || '10μm';
    }

    calculateBlur() {
        const focusDiff = Math.abs(this.focus - 50);
        return (focusDiff / 50) * 15;
    }

    calculateFocusScore() {
        const focusDiff = Math.abs(this.focus - 50);
        return Math.max(0, Math.round(100 - (focusDiff / 50) * 100));
    }

    draw() {
        const ctx = this.ctx;
        const blur = this.calculateBlur();
        const focusScore = this.calculateFocusScore();
        
        document.getElementById('focusScore').textContent = focusScore;
        document.getElementById('focusFill').style.width = `${focusScore}%`;

        let bgColor = '#1a1a0a';
        if (this.stainType === 'fluorescence') {
            bgColor = '#0a0a1a';
        } else if (this.stainType === 'giemsa') {
            bgColor = '#15150a';
        } else if (this.stainType === 'he') {
            bgColor = '#1a1010';
        }
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, 500, 500);

        const gradient = ctx.createRadialGradient(250, 250, 0, 250, 250, 250);
        if (this.stainType === 'fluorescence') {
            gradient.addColorStop(0, 'rgba(0, 255, 200, 0.05)');
            gradient.addColorStop(1, 'rgba(0, 0, 30, 0.3)');
        } else {
            gradient.addColorStop(0, 'rgba(255, 255, 220, 0.1)');
            gradient.addColorStop(1, 'rgba(0, 0, 0, 0.3)');
        }
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 500, 500);

        ctx.save();
        if (blur > 0) {
            ctx.filter = `blur(${blur}px)`;
        }

        if (this.mitosisCell || this.mitosisPlaying) {
            this.drawMitosisCell();
        } else {
            this.cells.forEach(cell => {
                this.drawCell(cell);
            });
        }

        ctx.restore();

        this.drawDust();
        
        if (this.mitosisPlaying) {
            this.updateMitosisAnimation();
        }
    }

    drawCell(cell) {
        const ctx = this.ctx;
        const size = cell.size * (this.magnification / 400);
        
        ctx.save();
        ctx.translate(cell.x, cell.y);
        ctx.rotate(cell.rotation + Math.sin(Date.now() * 0.001 + cell.wobble) * 0.02);

        if (cell.type === 'rbc') {
            this.drawRedBloodCell(size);
        } else if (cell.type === 'wbc') {
            this.drawWhiteBloodCell(size);
        } else if (cell.type === 'platelet') {
            this.drawPlatelet(size);
        } else if (cell.type === 'animal') {
            this.drawAnimalCell(size, cell.organelles);
        } else if (cell.type === 'plant') {
            this.drawPlantCell(size, cell.organelles);
        } else if (cell.type === 'bacteria') {
            this.drawBacteriaCell(size, cell.organelles);
        }

        ctx.restore();
    }

    applyStainColors(baseColor, nucleusColor) {
        if (this.stainType === 'giemsa') {
            return { cell: 'rgba(255, 200, 150, 0.7)', nucleus: 'rgba(128, 0, 128, 0.8)' };
        } else if (this.stainType === 'he') {
            return { cell: 'rgba(255, 150, 150, 0.6)', nucleus: 'rgba(50, 100, 150, 0.8)' };
        } else if (this.stainType === 'fluorescence') {
            return { cell: 'rgba(0, 255, 200, 0.4)', nucleus: 'rgba(255, 100, 255, 0.7)' };
        }
        return { cell: baseColor, nucleus: nucleusColor };
    }

    drawRedBloodCell(size) {
        const ctx = this.ctx;
        const colors = this.applyStainColors('rgba(220, 100, 100, 0.7)', null);
        
        ctx.beginPath();
        ctx.ellipse(0, 0, size, size * 0.7, 0, 0, Math.PI * 2);
        ctx.fillStyle = colors.cell;
        ctx.fill();
        ctx.strokeStyle = 'rgba(180, 60, 60, 0.8)';
        ctx.lineWidth = 1;
        ctx.stroke();
        
        ctx.beginPath();
        ctx.ellipse(0, 0, size * 0.5, size * 0.3, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(150, 50, 50, 0.3)';
        ctx.fill();
    }

    drawWhiteBloodCell(size) {
        const ctx = this.ctx;
        const colors = this.applyStainColors('rgba(200, 220, 255, 0.6)', 'rgba(100, 100, 180, 0.8)');
        
        ctx.beginPath();
        ctx.arc(0, 0, size, 0, Math.PI * 2);
        ctx.fillStyle = colors.cell;
        ctx.fill();
        ctx.strokeStyle = 'rgba(150, 180, 220, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
            const angle = (i / 3) * Math.PI * 2;
            const lobeX = Math.cos(angle) * size * 0.35;
            const lobeY = Math.sin(angle) * size * 0.35;
            ctx.arc(lobeX, lobeY, size * 0.25, 0, Math.PI * 2);
        }
        ctx.fillStyle = colors.nucleus;
        ctx.fill();
        
        for (let i = 0; i < 10; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = Math.random() * size * 0.6;
            ctx.beginPath();
            ctx.arc(Math.cos(angle) * dist, Math.sin(angle) * dist, 1.5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 150, 150, 0.6)';
            ctx.fill();
        }
    }

    drawPlatelet(size) {
        const ctx = this.ctx;
        const colors = this.applyStainColors('rgba(255, 220, 150, 0.8)', null);
        
        ctx.beginPath();
        ctx.ellipse(0, 0, size * 0.5, size * 0.3, Math.random() * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = colors.cell;
        ctx.fill();
        
        for (let i = 0; i < 5; i++) {
            ctx.beginPath();
            ctx.arc(
                (Math.random() - 0.5) * size * 0.5,
                (Math.random() - 0.5) * size * 0.25,
                1,
                0, Math.PI * 2
            );
            ctx.fillStyle = 'rgba(150, 100, 50, 0.6)';
            ctx.fill();
        }
    }

    drawAnimalCell(size, organelles) {
        const ctx = this.ctx;
        const colors = this.applyStainColors('rgba(255, 182, 193, 0.6)', '#4a6fa5');
        
        ctx.beginPath();
        ctx.ellipse(0, 0, size, size * 0.85, 0, 0, Math.PI * 2);
        ctx.fillStyle = colors.cell;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 140, 160, 0.8)';
        ctx.lineWidth = 2;
        ctx.stroke();

        organelles.forEach(org => {
            if (org.type === 'nucleus') {
                ctx.beginPath();
                ctx.arc(0, 0, size * org.size, 0, Math.PI * 2);
                ctx.fillStyle = colors.nucleus;
                ctx.fill();
                
                ctx.beginPath();
                ctx.arc(-size * 0.08, -size * 0.05, size * 0.06, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(100, 149, 237, 0.7)';
                ctx.fill();
            } else if (org.type === 'mitochondria') {
                for (let i = 0; i < org.count; i++) {
                    const angle = (i / org.count) * Math.PI * 2 + 1;
                    const dist = size * 0.55;
                    ctx.save();
                    ctx.translate(Math.cos(angle) * dist, Math.sin(angle) * dist);
                    ctx.rotate(angle + Math.PI / 2);
                    ctx.beginPath();
                    ctx.ellipse(0, 0, size * 0.12, size * 0.06, 0, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(255, 165, 0, 0.7)';
                    ctx.fill();
                    ctx.restore();
                }
            }
        });
    }

    drawPlantCell(size, organelles) {
        const ctx = this.ctx;
        const colors = this.applyStainColors('rgba(144, 238, 144, 0.4)', '#4a6fa5');
        
        ctx.beginPath();
        ctx.rect(-size * 0.9, -size * 0.9, size * 1.8, size * 1.8);
        ctx.fillStyle = colors.cell;
        ctx.fill();
        ctx.strokeStyle = 'rgba(34, 139, 34, 0.8)';
        ctx.lineWidth = 4;
        ctx.stroke();

        organelles.forEach(org => {
            if (org.type === 'nucleus') {
                ctx.beginPath();
                ctx.arc(size * 0.4, -size * 0.4, size * org.size, 0, Math.PI * 2);
                ctx.fillStyle = colors.nucleus;
                ctx.fill();
            } else if (org.type === 'chloroplast') {
                for (let i = 0; i < org.count; i++) {
                    const angle = (i / org.count) * Math.PI * 2;
                    const dist = size * 0.5;
                    ctx.beginPath();
                    ctx.ellipse(
                        Math.cos(angle) * dist, 
                        Math.sin(angle) * dist, 
                        size * 0.1, 
                        size * 0.06, 
                        angle, 
                        0, 
                        Math.PI * 2
                    );
                    ctx.fillStyle = 'rgba(34, 139, 34, 0.8)';
                    ctx.fill();
                }
            } else if (org.type === 'vacuole') {
                ctx.beginPath();
                ctx.arc(-size * 0.2, size * 0.2, size * org.size, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(173, 216, 230, 0.4)';
                ctx.fill();
                ctx.strokeStyle = 'rgba(135, 206, 235, 0.6)';
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        });
    }

    drawBacteriaCell(size, organelles) {
        const ctx = this.ctx;
        const colors = this.applyStainColors('rgba(255, 228, 181, 0.7)', '#e74c3c');
        
        ctx.beginPath();
        ctx.ellipse(0, 0, size * 1.2, size * 0.5, 0, 0, Math.PI * 2);
        ctx.fillStyle = colors.cell;
        ctx.fill();
        ctx.strokeStyle = 'rgba(210, 180, 140, 0.9)';
        ctx.lineWidth = 2;
        ctx.stroke();

        organelles.forEach(org => {
            if (org.type === 'dna') {
                ctx.beginPath();
                ctx.moveTo(-size * 0.3, 0);
                for (let i = 0; i < 6; i++) {
                    ctx.quadraticCurveTo(
                        -size * 0.3 + i * size * 0.1 + size * 0.05,
                        (i % 2 === 0 ? 1 : -1) * size * 0.15,
                        -size * 0.3 + (i + 1) * size * 0.1,
                        0
                    );
                }
                ctx.strokeStyle = colors.nucleus;
                ctx.lineWidth = 2;
                ctx.stroke();
            }
        });

        ctx.strokeStyle = 'rgba(210, 180, 140, 0.5)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.moveTo(-size * 1.3 - i * 5, -size * 0.2 + i * size * 0.1);
            ctx.lineTo(-size * 1.2, -size * 0.2 + i * size * 0.1);
            ctx.stroke();
        }
    }

    drawMitosisCell() {
        if (!this.mitosisCell) return;
        
        const ctx = this.ctx;
        const cell = this.mitosisCell;
        const size = cell.size;
        const phase = this.mitosisPhase;
        const colors = this.applyStainColors('rgba(255, 200, 200, 0.6)', '#4a6fa5');
        
        ctx.save();
        ctx.translate(cell.x, cell.y);
        
        ctx.beginPath();
        ctx.ellipse(0, 0, size, size * 0.85, 0, 0, Math.PI * 2);
        ctx.fillStyle = colors.cell;
        ctx.fill();
        ctx.strokeStyle = 'rgba(200, 150, 150, 0.8)';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        const progress = this.mitosisProgress;
        
        switch(phase) {
            case 'interphase':
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.3, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(100, 100, 180, 0.6)';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.25, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(150, 150, 200, 0.4)';
                ctx.fill();
                break;
                
            case 'prophase':
                ctx.beginPath();
                ctx.arc(0, 0, size * 0.32, 0, Math.PI * 2);
                ctx.strokeStyle = 'rgba(100, 100, 180, 0.5)';
                ctx.lineWidth = 2;
                ctx.stroke();
                
                for (let i = 0; i < 8; i++) {
                    const angle = (i / 8) * Math.PI * 2;
                    const dist = size * 0.15;
                    ctx.beginPath();
                    ctx.ellipse(
                        Math.cos(angle) * dist,
                        Math.sin(angle) * dist,
                        size * 0.08,
                        size * 0.04,
                        angle,
                        0, Math.PI * 2
                    );
                    ctx.fillStyle = 'rgba(80, 60, 180, 0.8)';
                    ctx.fill();
                }
                
                ctx.beginPath();
                ctx.arc(-size * 0.4, -size * 0.4, size * 0.05, 0, Math.PI * 2);
                ctx.arc(size * 0.4, -size * 0.4, size * 0.05, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(150, 50, 50, 0.8)';
                ctx.fill();
                break;
                
            case 'metaphase':
                for (let i = 0; i < 8; i++) {
                    const yOffset = (i - 3.5) * size * 0.08;
                    ctx.beginPath();
                    ctx.ellipse(0, yOffset, size * 0.1, size * 0.05, 0, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(80, 60, 180, 0.9)';
                    ctx.fill();
                }
                
                ctx.beginPath();
                ctx.arc(-size * 0.5, 0, size * 0.05, 0, Math.PI * 2);
                ctx.arc(size * 0.5, 0, size * 0.05, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(150, 50, 50, 0.8)';
                ctx.fill();
                
                ctx.strokeStyle = 'rgba(200, 200, 255, 0.4)';
                ctx.lineWidth = 1;
                for (let i = 0; i < 8; i++) {
                    const yOffset = (i - 3.5) * size * 0.08;
                    ctx.beginPath();
                    ctx.moveTo(-size * 0.5, 0);
                    ctx.lineTo(0, yOffset);
                    ctx.moveTo(size * 0.5, 0);
                    ctx.lineTo(0, yOffset);
                    ctx.stroke();
                }
                break;
                
            case 'anaphase':
                for (let i = 0; i < 4; i++) {
                    const yOffset = (i - 1.5) * size * 0.1;
                    ctx.beginPath();
                    ctx.ellipse(-size * 0.25 - progress * size * 0.2, yOffset, size * 0.08, size * 0.04, 0, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(80, 60, 180, 0.9)';
                    ctx.fill();
                    
                    ctx.beginPath();
                    ctx.ellipse(size * 0.25 + progress * size * 0.2, yOffset, size * 0.08, size * 0.04, 0, 0, Math.PI * 2);
                    ctx.fill();
                }
                
                ctx.beginPath();
                ctx.arc(-size * 0.5 - progress * size * 0.1, 0, size * 0.05, 0, Math.PI * 2);
                ctx.arc(size * 0.5 + progress * size * 0.1, 0, size * 0.05, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(150, 50, 50, 0.8)';
                ctx.fill();
                break;
                
            case 'telophase':
                const offset = size * 0.35;
                
                ctx.beginPath();
                ctx.arc(-offset, 0, size * 0.25, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(100, 100, 180, 0.5)';
                ctx.fill();
                
                ctx.beginPath();
                ctx.arc(offset, 0, size * 0.25, 0, Math.PI * 2);
                ctx.fill();
                
                for (let i = 0; i < 4; i++) {
                    const angle = (i / 4) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.arc(-offset + Math.cos(angle) * size * 0.15, Math.sin(angle) * size * 0.1, size * 0.06, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(80, 60, 180, 0.7)';
                    ctx.fill();
                    
                    ctx.beginPath();
                    ctx.arc(offset + Math.cos(angle) * size * 0.15, Math.sin(angle) * size * 0.1, size * 0.06, 0, Math.PI * 2);
                    ctx.fill();
                }
                
                ctx.beginPath();
                ctx.moveTo(0, -size * 0.5);
                ctx.lineTo(0, size * 0.5);
                ctx.strokeStyle = 'rgba(100, 200, 100, 0.5)';
                ctx.lineWidth = 2;
                ctx.stroke();
                break;
        }
        
        ctx.restore();
    }

    updateMitosisAnimation() {
        this.mitosisProgress += 0.005;
        if (this.mitosisProgress >= 1) {
            this.mitosisProgress = 0;
            const phases = ['interphase', 'prophase', 'metaphase', 'anaphase', 'telophase'];
            const currentIndex = phases.indexOf(this.mitosisPhase);
            const nextIndex = (currentIndex + 1) % phases.length;
            this.mitosisPhase = phases[nextIndex];
            this.updatePhaseDisplay();
            document.querySelectorAll('.phase-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.phase === this.mitosisPhase);
            });
            if (this.mitosisCell) {
                this.mitosisCell.phase = this.mitosisPhase;
            }
        }
    }

    drawDust() {
        const ctx = this.ctx;
        ctx.fillStyle = this.stainType === 'fluorescence' ? 
            'rgba(100, 255, 200, 0.2)' : 'rgba(200, 200, 200, 0.3)';
        
        for (let i = 0; i < 20; i++) {
            const x = (i * 47 + 13) % 500;
            const y = (i * 31 + 7) % 500;
            ctx.beginPath();
            ctx.arc(x, y, 1 + (i % 3), 0, Math.PI * 2);
            ctx.fill();
        }
    }

    animate() {
        const diff = this.targetFocus - this.focus;
        if (Math.abs(diff) > 0.1) {
            this.focus += diff * this.focusSmoothFactor;
        } else {
            this.focus = this.targetFocus;
        }
        
        if (!this.isDrawing) {
            this.isDrawing = true;
            this.draw();
            this.isDrawing = false;
        }
        
        requestAnimationFrame(() => this.animate());
    }

    async saveRecord() {
        const notes = document.getElementById('observationNotes').value;
        const focusScore = this.calculateFocusScore();
        
        const record = {
            cellType: this.cellType,
            magnification: this.magnification,
            focusScore: focusScore,
            stainType: this.stainType,
            timestamp: new Date().toISOString(),
            notes: notes
        };

        try {
            const response = await fetch('/api/records', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(record)
            });
            
            if (response.ok) {
                document.getElementById('observationNotes').value = '';
                this.loadRecords();
            }
        } catch (error) {
            console.error('保存记录失败:', error);
        }
    }

    async loadRecords() {
        try {
            const response = await fetch('/api/records');
            const records = await response.json();
            this.renderRecords(records);
        } catch (error) {
            console.error('加载记录失败:', error);
        }
    }

    renderRecords(records) {
        const container = document.getElementById('recordsList');
        
        if (records.length === 0) {
            container.innerHTML = '<div class="empty-record">暂无记录</div>';
            return;
        }

        const cellTypeNames = {
            animal: '动物细胞',
            plant: '植物细胞',
            bacteria: '细菌',
            blood: '血细胞'
        };

        const stainTypeNames = {
            normal: '普通光镜',
            giemsa: '吉姆萨染色',
            he: 'HE染色',
            fluorescence: '荧光标记'
        };

        container.innerHTML = records.map(record => `
            <div class="record-item">
                <div class="record-header">
                    <span class="record-type">${cellTypeNames[record.cellType] || record.cellType}</span>
                    <span class="record-score">对焦: ${record.focusScore || 0}%</span>
                </div>
                <div class="record-details">
                    ${record.magnification}× | ${stainTypeNames[record.stainType] || ''} | ${new Date(record.timestamp).toLocaleString('zh-CN')}
                </div>
                ${record.notes ? `<div class="record-notes">${record.notes}</div>` : ''}
            </div>
        `).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new MicroscopeSimulation();
});
