const canvas = document.getElementById('microscopeCanvas');
const ctx = canvas.getContext('2d');

let currentMode = 'normal';
let currentMagnification = 100;
let currentStain = 'normal';
let coarseFocus = 50;
let fineFocus = 50;
let focusScore = 0;
let records = JSON.parse(localStorage.getItem('microscopeRecords')) || [];

let rbcCount = 0;
let wbcCount = 0;
let pltCount = 0;
let countedCells = [];

let currentPhase = 'interphase';
let isAnimating = false;
let animationProgress = 0;
let animationFrame = null;

let focusUpdateTimeout = null;
const FOCUS_UPDATE_DELAY = 16;

const targetFocus = {
    100: { coarse: 50, fine: 50 },
    400: { coarse: 55, fine: 45 },
    1000: { coarse: 60, fine: 40 }
};

const stainColors = {
    normal: {
        cell: '#8ab4f8',
        nucleus: '#5c7cbf',
        cytoplasm: '#a8c8f8'
    },
    he: {
        cell: '#ff9999',
        nucleus: '#660066',
        cytoplasm: '#ff6666'
    },
    giemsa: {
        cell: '#e6c8a0',
        nucleus: '#4a2c7a',
        cytoplasm: '#d4a574'
    },
    dapi: {
        cell: '#1a1a4e',
        nucleus: '#0066ff',
        cytoplasm: '#0a0a2e'
    },
    fitc: {
        cell: '#0a3d0a',
        nucleus: '#00ff66',
        cytoplasm: '#1a4d1a'
    }
};

const phaseDescriptions = {
    interphase: '间期：细胞生长，DNA复制，核膜完整，核仁明显',
    prophase: '前期：染色质浓缩成染色体，核膜核仁消失，纺锤体形成',
    metaphase: '中期：染色体排列在赤道板上，纺锤丝连接着丝粒',
    anaphase: '后期：姐妹染色单体分离，向两极移动',
    telophase: '末期：染色体解旋，核膜重建，胞质分裂完成'
};

const expectedCounts = { rbc: 25, wbc: 3, plt: 8 };

function generateBloodCells() {
    const cells = [];
    const colors = stainColors[currentStain];
    
    for (let i = 0; i < expectedCounts.rbc; i++) {
        cells.push({
            x: 60 + Math.random() * 380,
            y: 60 + Math.random() * 380,
            radius: 12 + Math.random() * 3,
            type: 'rbc',
            color: '#cc3333',
            counted: false
        });
    }
    
    for (let i = 0; i < expectedCounts.wbc; i++) {
        cells.push({
            x: 80 + Math.random() * 340,
            y: 80 + Math.random() * 340,
            radius: 18 + Math.random() * 4,
            type: 'wbc',
            color: colors.nucleus,
            counted: false
        });
    }
    
    for (let i = 0; i < expectedCounts.plt; i++) {
        cells.push({
            x: 70 + Math.random() * 360,
            y: 70 + Math.random() * 360,
            radius: 4 + Math.random() * 2,
            type: 'plt',
            color: '#aaaacc',
            counted: false
        });
    }
    
    return cells;
}

let bloodCells = generateBloodCells();

const cellData = {
    100: [
        { x: 150, y: 150, radius: 40, color: '#8ab4f8', type: 'cell' },
        { x: 320, y: 200, radius: 35, color: '#9aa8f4', type: 'cell' },
        { x: 200, y: 350, radius: 45, color: '#8ab4f8', type: 'cell' },
        { x: 380, y: 380, radius: 38, color: '#9aa8f4', type: 'cell' },
        { x: 100, y: 300, radius: 32, color: '#8ab4f8', type: 'cell' },
        { x: 400, y: 120, radius: 30, color: '#9aa8f4', type: 'cell' }
    ],
    400: [
        { x: 250, y: 250, radius: 120, color: '#8ab4f8', type: 'cell' },
        { x: 250, y: 250, radius: 40, color: '#5c7cbf', type: 'nucleus' },
        { x: 180, y: 200, radius: 15, color: '#7cba8f', type: 'mitochondria' },
        { x: 320, y: 300, radius: 12, color: '#7cba8f', type: 'mitochondria' },
        { x: 200, y: 320, radius: 14, color: '#7cba8f', type: 'mitochondria' },
        { x: 300, y: 180, radius: 10, color: '#d4a574', type: 'lysosome' }
    ],
    1000: [
        { x: 250, y: 250, radius: 200, color: '#8ab4f8', type: 'cell' },
        { x: 250, y: 250, radius: 70, color: '#5c7cbf', type: 'nucleus' },
        { x: 250, y: 250, radius: 30, color: '#3d5a8a', type: 'nucleolus' },
        { x: 150, y: 180, radius: 25, color: '#7cba8f', type: 'mitochondria' },
        { x: 350, y: 320, radius: 22, color: '#7cba8f', type: 'mitochondria' },
        { x: 120, y: 350, radius: 20, color: '#7cba8f', type: 'mitochondria' },
        { x: 380, y: 150, radius: 18, color: '#7cba8f', type: 'mitochondria' },
        { x: 180, y: 280, radius: 15, color: '#d4a574', type: 'lysosome' },
        { x: 320, y: 220, radius: 12, color: '#d4a574', type: 'lysosome' },
        { x: 200, y: 150, radius: 8, color: '#e8c56f', type: 'ribosome' },
        { x: 280, y: 350, radius: 8, color: '#e8c56f', type: 'ribosome' },
        { x: 350, y: 250, radius: 8, color: '#e8c56f', type: 'ribosome' }
    ]
};

function applyStain(baseColor, stainType, elementType) {
    const colors = stainColors[stainType];
    if (elementType === 'nucleus' || elementType === 'nucleolus' || elementType === 'chromosome') {
        return colors.nucleus;
    } else if (elementType === 'cell') {
        return colors.cell;
    }
    return colors.cytoplasm;
}

function drawMicroscopeView() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = 240;
    
    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.clip();
    
    if (currentStain === 'dapi' || currentStain === 'fitc') {
        ctx.fillStyle = currentStain === 'dapi' ? '#0a0a20' : '#051505';
    } else {
        ctx.fillStyle = '#0a1520';
    }
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    if (currentMode === 'normal') {
        drawNormalMode();
    } else if (currentMode === 'counting') {
        drawCountingMode();
    } else if (currentMode === 'mitosis') {
        drawMitosisMode();
    }
    
    if (currentStain === 'dapi') {
        ctx.fillStyle = 'rgba(0, 100, 255, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else if (currentStain === 'fitc') {
        ctx.fillStyle = 'rgba(0, 255, 100, 0.1)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    
    ctx.restore();
    
    drawVignette(centerX, centerY, radius);
}

function drawNormalMode() {
    const cells = cellData[currentMagnification];
    cells.forEach(cell => {
        const stainedCell = { ...cell };
        stainedCell.color = applyStain(cell.color, currentStain, cell.type);
        drawCell(stainedCell);
    });
    drawDustParticles();
}

function drawCountingMode() {
    drawHemocytometerGrid();
    bloodCells.forEach(cell => drawBloodCell(cell));
    drawDustParticles();
}

function drawHemocytometerGrid() {
    ctx.strokeStyle = 'rgba(100, 200, 255, 0.3)';
    ctx.lineWidth = 1;
    
    const centerX = 250;
    const centerY = 250;
    const spacing = 50;
    
    for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(centerX + i * spacing, centerY - 2 * spacing);
        ctx.lineTo(centerX + i * spacing, centerY + 2 * spacing);
        ctx.stroke();
        
        ctx.beginPath();
        ctx.moveTo(centerX - 2 * spacing, centerY + i * spacing);
        ctx.lineTo(centerX + 2 * spacing, centerY + i * spacing);
        ctx.stroke();
    }
    
    ctx.strokeStyle = 'rgba(100, 200, 255, 0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(centerX - 2 * spacing, centerY - 2 * spacing, 4 * spacing, 4 * spacing);
    
    ctx.strokeStyle = 'rgba(255, 100, 100, 0.4)';
    ctx.lineWidth = 3;
    ctx.strokeRect(centerX - spacing, centerY - spacing, 2 * spacing, 2 * spacing);
}

function drawBloodCell(cell) {
    const blurAmount = calculateBlur();
    
    ctx.save();
    ctx.filter = `blur(${blurAmount}px)`;
    
    if (cell.type === 'rbc') {
        const gradient = ctx.createRadialGradient(
            cell.x, cell.y, 0,
            cell.x, cell.y, cell.radius
        );
        gradient.addColorStop(0, '#ff6666');
        gradient.addColorStop(0.5, '#cc3333');
        gradient.addColorStop(1, '#aa2222');
        
        ctx.beginPath();
        ctx.arc(cell.x, cell.y, cell.radius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(cell.x, cell.y, cell.radius * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(200, 50, 50, 0.5)';
        ctx.fill();
    } else if (cell.type === 'wbc') {
        const gradient = ctx.createRadialGradient(
            cell.x, cell.y, 0,
            cell.x, cell.y, cell.radius
        );
        gradient.addColorStop(0, cell.color);
        gradient.addColorStop(0.7, cell.color + 'aa');
        gradient.addColorStop(1, cell.color + '44');
        
        ctx.beginPath();
        ctx.arc(cell.x, cell.y, cell.radius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        
        ctx.beginPath();
        ctx.arc(cell.x, cell.y, cell.radius * 0.6, 0, Math.PI * 2);
        ctx.fillStyle = cell.color;
        ctx.fill();
    } else {
        ctx.beginPath();
        ctx.arc(cell.x, cell.y, cell.radius, 0, Math.PI * 2);
        ctx.fillStyle = cell.color;
        ctx.fill();
    }
    
    if (cell.counted) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cell.x, cell.y, cell.radius + 3, 0, Math.PI * 2);
        ctx.stroke();
        
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('✓', cell.x, cell.y - cell.radius - 8);
    }
    
    ctx.restore();
}

function drawMitosisMode() {
    const centerX = 250;
    const centerY = 250;
    const colors = stainColors[currentStain];
    
    const blurAmount = calculateBlur();
    ctx.save();
    ctx.filter = `blur(${blurAmount}px)`;
    
    if (isAnimating) {
        drawAnimatedMitosis(centerX, centerY, colors);
    } else {
        drawMitosisPhase(centerX, centerY, currentPhase, colors);
    }
    
    ctx.restore();
    drawDustParticles();
}

function drawMitosisPhase(x, y, phase, colors) {
    ctx.beginPath();
    ctx.arc(x, y, 80, 0, Math.PI * 2);
    ctx.fillStyle = colors.cell + '44';
    ctx.fill();
    ctx.strokeStyle = colors.cell;
    ctx.lineWidth = 2;
    ctx.stroke();
    
    switch (phase) {
        case 'interphase':
            ctx.beginPath();
            ctx.arc(x, y, 40, 0, Math.PI * 2);
            ctx.fillStyle = colors.nucleus + 'aa';
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(x, y, 12, 0, Math.PI * 2);
            ctx.fillStyle = colors.nucleus;
            ctx.fill();
            break;
            
        case 'prophase':
            for (let i = 0; i < 8; i++) {
                const angle = (i / 8) * Math.PI * 2 + Date.now() * 0.001;
                const cx = x + Math.cos(angle) * 20;
                const cy = y + Math.sin(angle) * 20;
                drawChromosome(cx, cy, angle, colors.nucleus);
            }
            
            ctx.strokeStyle = colors.cell + '88';
            ctx.lineWidth = 1;
            for (let i = 0; i < 6; i++) {
                const angle = (i / 6) * Math.PI * 2;
                ctx.beginPath();
                ctx.moveTo(x + Math.cos(angle) * 45, y + Math.sin(angle) * 45);
                ctx.lineTo(x + Math.cos(angle) * 70, y + Math.sin(angle) * 70);
                ctx.stroke();
            }
            break;
            
        case 'metaphase':
            for (let i = 0; i < 8; i++) {
                const offsetX = (i - 3.5) * 12;
                drawChromosome(x + offsetX, y, Math.PI / 2, colors.nucleus);
            }
            
            ctx.strokeStyle = colors.cell + 'aa';
            ctx.lineWidth = 1;
            for (let i = 0; i < 8; i++) {
                const offsetX = (i - 3.5) * 12;
                ctx.beginPath();
                ctx.moveTo(x + offsetX, y);
                ctx.lineTo(x + offsetX, y - 60);
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(x + offsetX, y);
                ctx.lineTo(x + offsetX, y + 60);
                ctx.stroke();
            }
            break;
            
        case 'anaphase':
            for (let i = 0; i < 4; i++) {
                const offsetX = (i - 1.5) * 15;
                drawChromosome(x + offsetX - 20, y - 30, 0, colors.nucleus);
                drawChromosome(x + offsetX + 20, y + 30, 0, colors.nucleus);
            }
            
            ctx.strokeStyle = colors.cell + 'aa';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(x - 30, y - 50);
            ctx.lineTo(x - 30, y + 50);
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(x + 30, y - 50);
            ctx.lineTo(x + 30, y + 50);
            ctx.stroke();
            break;
            
        case 'telophase':
            ctx.beginPath();
            ctx.arc(x - 35, y - 10, 25, 0, Math.PI * 2);
            ctx.fillStyle = colors.nucleus + 'aa';
            ctx.fill();
            
            ctx.beginPath();
            ctx.arc(x + 35, y + 10, 25, 0, Math.PI * 2);
            ctx.fillStyle = colors.nucleus + 'aa';
            ctx.fill();
            
            ctx.strokeStyle = colors.cell + 'cc';
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.moveTo(x, y - 70);
            ctx.lineTo(x, y + 70);
            ctx.stroke();
            ctx.setLineDash([]);
            break;
    }
}

function drawAnimatedMitosis(x, y, colors) {
    const phases = ['interphase', 'prophase', 'metaphase', 'anaphase', 'telophase'];
    const phaseIndex = Math.floor(animationProgress * phases.length);
    const phaseProgress = (animationProgress * phases.length) % 1;
    
    const currentPhaseName = phases[Math.min(phaseIndex, phases.length - 1)];
    drawMitosisPhase(x, y, currentPhaseName, colors);
}

function drawChromosome(x, y, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, -8, 6, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.beginPath();
    ctx.ellipse(0, 8, 6, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.restore();
}

function drawCell(cell) {
    const blurAmount = calculateBlur();
    
    ctx.save();
    ctx.filter = `blur(${blurAmount}px)`;
    
    ctx.beginPath();
    ctx.arc(cell.x, cell.y, cell.radius, 0, Math.PI * 2);
    
    if (cell.type === 'cell') {
        const gradient = ctx.createRadialGradient(
            cell.x, cell.y, 0,
            cell.x, cell.y, cell.radius
        );
        gradient.addColorStop(0, cell.color);
        gradient.addColorStop(0.7, cell.color + 'aa');
        gradient.addColorStop(1, cell.color + '44');
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.strokeStyle = cell.color + 'cc';
        ctx.lineWidth = 2;
        ctx.stroke();
    } else if (cell.type === 'nucleus') {
        const gradient = ctx.createRadialGradient(
            cell.x, cell.y, 0,
            cell.x, cell.y, cell.radius
        );
        gradient.addColorStop(0, cell.color);
        gradient.addColorStop(1, cell.color + '88');
        ctx.fillStyle = gradient;
        ctx.fill();
    } else if (cell.type === 'nucleolus') {
        ctx.fillStyle = cell.color;
        ctx.fill();
    } else if (cell.type === 'mitochondria') {
        ctx.fillStyle = cell.color;
        ctx.fill();
        ctx.strokeStyle = cell.color + '88';
        ctx.lineWidth = 1;
        ctx.stroke();
    } else {
        ctx.fillStyle = cell.color;
        ctx.fill();
    }
    
    ctx.restore();
}

function drawDustParticles() {
    const particleCount = 30;
    ctx.fillStyle = 'rgba(200, 220, 255, 0.1)';
    
    for (let i = 0; i < particleCount; i++) {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const size = Math.random() * 3 + 1;
        
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
    }
}

function drawVignette(centerX, centerY, radius) {
    const gradient = ctx.createRadialGradient(
        centerX, centerY, radius * 0.7,
        centerX, centerY, radius
    );
    gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0.8)');
    
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function calculateBlur() {
    const target = targetFocus[currentMagnification];
    const coarseDiff = Math.abs(coarseFocus - target.coarse);
    const fineDiff = Math.abs(fineFocus - target.fine);
    
    const totalDiff = coarseDiff * 2 + fineDiff;
    const maxDiff = 100 * 2 + 100;
    
    const blur = (totalDiff / maxDiff) * 20;
    return Math.max(0, Math.min(20, blur));
}

function calculateFocusScore() {
    const blur = calculateBlur();
    const maxBlur = 20;
    
    focusScore = Math.round(((maxBlur - blur) / maxBlur) * 100);
    document.getElementById('focusScore').textContent = focusScore;
    
    const focusFill = document.getElementById('focusFill');
    focusFill.style.width = `${focusScore}%`;
    
    const focusText = document.getElementById('focusText');
    if (focusScore >= 90) {
        focusText.textContent = '✨ 完美对焦！';
        focusText.style.color = '#6bcb77';
    } else if (focusScore >= 70) {
        focusText.textContent = '👍 对焦良好';
        focusText.style.color = '#ffd93d';
    } else if (focusScore >= 50) {
        focusText.textContent = '👀 部分对焦';
        focusText.style.color = '#ff9f43';
    } else {
        focusText.textContent = '🔄 需要调节';
        focusText.style.color = '#ff6b6b';
    }
    
    return focusScore;
}

function debounceFocusUpdate() {
    if (focusUpdateTimeout) {
        cancelAnimationFrame(focusUpdateTimeout);
    }
    focusUpdateTimeout = requestAnimationFrame(() => {
        drawMicroscopeView();
        calculateFocusScore();
    });
}

function updateFocus() {
    drawMicroscopeView();
    calculateFocusScore();
}

function resetFocusToOptimal() {
    const target = targetFocus[currentMagnification];
    coarseFocus = target.coarse;
    fineFocus = target.fine;
    
    document.getElementById('coarseFocus').value = coarseFocus;
    document.getElementById('fineFocus').value = fineFocus;
    document.getElementById('coarseValue').textContent = coarseFocus;
    document.getElementById('fineValue').textContent = fineFocus;
    
    updateFocus();
}

function handleCanvasClick(e) {
    if (currentMode !== 'counting') return;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    let cellsToCount = [];
    
    for (let cell of bloodCells) {
        const dist = Math.sqrt((x - cell.x) ** 2 + (y - cell.y) ** 2);
        if (dist < cell.radius + 5 && !cell.counted) {
            cellsToCount.push(cell);
        }
    }
    
    if (cellsToCount.length > 0) {
        cellsToCount.sort((a, b) => {
            const distA = Math.sqrt((x - a.x) ** 2 + (y - a.y) ** 2);
            const distB = Math.sqrt((x - b.x) ** 2 + (y - b.y) ** 2);
            return distA - distB;
        });
        
        const closestCell = cellsToCount[0];
        closestCell.counted = true;
        
        if (closestCell.type === 'rbc') rbcCount++;
        else if (closestCell.type === 'wbc') wbcCount++;
        else if (closestCell.type === 'plt') pltCount++;
        
        updateCountDisplay();
        drawMicroscopeView();
    }
}

function updateCountDisplay() {
    document.getElementById('rbcCount').textContent = rbcCount;
    document.getElementById('wbcCount').textContent = wbcCount;
    document.getElementById('pltCount').textContent = pltCount;
}

function verifyCount() {
    const rbcCorrect = rbcCount === expectedCounts.rbc;
    const wbcCorrect = wbcCount === expectedCounts.wbc;
    const pltCorrect = pltCount === expectedCounts.plt;
    
    const resultEl = document.getElementById('countResult');
    
    if (rbcCorrect && wbcCorrect && pltCorrect) {
        resultEl.textContent = '🎉 计数完全正确！';
        resultEl.style.color = '#6bcb77';
    } else {
        let msg = '计数结果：';
        if (!rbcCorrect) msg += `红细胞 ${rbcCount}/${expectedCounts.rbc} `;
        if (!wbcCorrect) msg += `白细胞 ${wbcCount}/${expectedCounts.wbc} `;
        if (!pltCorrect) msg += `血小板 ${pltCount}/${expectedCounts.plt}`;
        resultEl.textContent = msg;
        resultEl.style.color = '#ff6b6b';
    }
}

function resetCount() {
    rbcCount = 0;
    wbcCount = 0;
    pltCount = 0;
    bloodCells.forEach(cell => cell.counted = false);
    updateCountDisplay();
    document.getElementById('countResult').textContent = '';
    drawMicroscopeView();
}

function playAnimation() {
    if (isAnimating) {
        isAnimating = false;
        document.getElementById('playAnimation').textContent = '▶️ 播放动画';
        if (animationFrame) cancelAnimationFrame(animationFrame);
        return;
    }
    
    isAnimating = true;
    animationProgress = 0;
    document.getElementById('playAnimation').textContent = '⏹️ 停止动画';
    
    const startTime = Date.now();
    const duration = 8000;
    
    function animate() {
        if (!isAnimating) return;
        
        const elapsed = Date.now() - startTime;
        animationProgress = Math.min(elapsed / duration, 1);
        
        drawMicroscopeView();
        
        if (animationProgress < 1) {
            animationFrame = requestAnimationFrame(animate);
        } else {
            isAnimating = false;
            document.getElementById('playAnimation').textContent = '▶️ 播放动画';
            animationProgress = 0;
        }
    }
    
    animate();
}

document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        currentMode = e.target.dataset.mode;
        
        const modeNames = {
            normal: '普通模式',
            counting: '计数模式',
            mitosis: '分裂模式'
        };
        document.getElementById('currentMode').textContent = modeNames[currentMode];
        
        document.getElementById('countingSection').style.display = currentMode === 'counting' ? 'block' : 'none';
        document.getElementById('mitosisSection').style.display = currentMode === 'mitosis' ? 'block' : 'none';
        
        if (currentMode === 'counting') {
            bloodCells = generateBloodCells();
            resetCount();
        }
        
        if (isAnimating) {
            isAnimating = false;
            document.getElementById('playAnimation').textContent = '▶️ 播放动画';
            if (animationFrame) cancelAnimationFrame(animationFrame);
        }
        
        drawMicroscopeView();
    });
});

document.querySelectorAll('.mag-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.mag-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        currentMagnification = parseInt(e.target.dataset.mag);
        document.getElementById('currentMagnification').textContent = `${currentMagnification}x`;
        
        document.getElementById('coarseFocus').value = coarseFocus;
        document.getElementById('fineFocus').value = fineFocus;
        
        updateFocus();
    });
});

document.querySelectorAll('.stain-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.stain-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        currentStain = e.target.dataset.stain;
        
        if (currentMode === 'counting') {
            bloodCells = generateBloodCells();
        }
        
        resetFocusToOptimal();
    });
});

document.querySelectorAll('.phase-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
        document.querySelectorAll('.phase-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        currentPhase = e.target.dataset.phase;
        document.getElementById('phaseDescription').textContent = phaseDescriptions[currentPhase];
        
        if (isAnimating) {
            isAnimating = false;
            document.getElementById('playAnimation').textContent = '▶️ 播放动画';
            if (animationFrame) cancelAnimationFrame(animationFrame);
        }
        
        drawMicroscopeView();
    });
});

document.getElementById('coarseFocus').addEventListener('input', (e) => {
    coarseFocus = parseInt(e.target.value);
    document.getElementById('coarseValue').textContent = coarseFocus;
    debounceFocusUpdate();
});

document.getElementById('fineFocus').addEventListener('input', (e) => {
    fineFocus = parseInt(e.target.value);
    document.getElementById('fineValue').textContent = fineFocus;
    debounceFocusUpdate();
});

canvas.addEventListener('click', handleCanvasClick);
document.getElementById('verifyCount').addEventListener('click', verifyCount);
document.getElementById('resetCount').addEventListener('click', resetCount);
document.getElementById('playAnimation').addEventListener('click', playAnimation);

const API_BASE = 'http://localhost:3000/api';

async function saveRecordToServer(record) {
    try {
        const response = await fetch(`${API_BASE}/records`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(record)
        });
        return await response.json();
    } catch (error) {
        console.error('保存到服务器失败，使用本地存储:', error);
        return null;
    }
}

async function loadRecordsFromServer() {
    try {
        const response = await fetch(`${API_BASE}/records`);
        return await response.json();
    } catch (error) {
        console.error('从服务器加载失败，使用本地存储:', error);
        return null;
    }
}

document.getElementById('saveRecord').addEventListener('click', async () => {
    const notes = document.getElementById('observationNotes').value;
    
    if (!notes.trim()) {
        alert('请输入观察记录！');
        return;
    }
    
    const record = {
        magnification: currentMagnification,
        mode: currentMode,
        stain: currentStain,
        score: focusScore,
        notes: notes
    };
    
    const result = await saveRecordToServer(record);
    
    if (result && result.success) {
        records.unshift(result.record);
    } else {
        record.id = Date.now();
        record.timestamp = new Date().toLocaleString('zh-CN');
        records.unshift(record);
    }
    
    localStorage.setItem('microscopeRecords', JSON.stringify(records));
    
    document.getElementById('observationNotes').value = '';
    renderRecords();
    
    alert('记录保存成功！');
});

function renderRecords() {
    const recordsList = document.getElementById('recordsList');
    
    if (records.length === 0) {
        recordsList.innerHTML = '<p style="color: #aaa; text-align: center;">暂无观察记录</p>';
        return;
    }
    
    recordsList.innerHTML = records.map(record => `
        <div class="record-item">
            <div class="record-header">
                <span>${record.timestamp}</span>
                <span>${record.magnification}x</span>
                <span class="record-score">得分: ${record.score}</span>
            </div>
            <div class="record-notes">${record.notes}</div>
        </div>
    `).join('');
}

async function init() {
    drawMicroscopeView();
    calculateFocusScore();
    
    const serverRecords = await loadRecordsFromServer();
    if (serverRecords) {
        records = serverRecords;
    }
    
    renderRecords();
}

init();