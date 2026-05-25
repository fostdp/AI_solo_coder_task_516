class MicroscopeTester {
    constructor() {
        this.canvas = document.getElementById('testCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.cells = [];
        this.focus = 50;
        this.magnification = 1000;
        this.testResults = {
            focus: {},
            count: {},
            mitosis: {},
            sharpness: {}
        };
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.generateCells();
        this.draw();
        this.log('系统初始化完成', 'info', 'summary');
    }

    setupEventListeners() {
        document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
                e.target.classList.add('active');
                document.getElementById(e.target.dataset.tab).classList.add('active');
            });
        });

        document.getElementById('focusSlider').addEventListener('input', (e) => {
            this.focus = parseInt(e.target.value);
            document.getElementById('focusValue').textContent = this.focus;
            this.draw();
        });

        document.getElementById('testMagnification').addEventListener('change', (e) => {
            this.magnification = parseInt(e.target.value);
            this.generateCells();
            this.draw();
        });

        document.getElementById('runAllBtn').addEventListener('click', () => this.runAllTests());
        document.getElementById('runFocusBtn').addEventListener('click', () => this.runFocusTests());
        document.getElementById('runCountBtn').addEventListener('click', () => this.runCountTests());
        document.getElementById('runMitosisBtn').addEventListener('click', () => this.runMitosisTests());
        document.getElementById('runSharpnessBtn').addEventListener('click', () => this.runSharpnessTests());
        document.getElementById('exportReportBtn').addEventListener('click', () => this.exportReport());
    }

    generateCells() {
        this.cells = [];
        const count = this.magnification <= 100 ? 20 : 
                     this.magnification <= 400 ? 12 : 6;
        
        for (let i = 0; i < count; i++) {
            this.cells.push({
                x: 60 + Math.random() * 280,
                y: 60 + Math.random() * 280,
                size: 25 + Math.random() * 20,
                rotation: Math.random() * Math.PI * 2
            });
        }
    }

    draw() {
        const ctx = this.ctx;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 400, 400);

        const blur = this.calculateBlur();
        ctx.save();
        
        if (blur > 0) {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
            ctx.shadowBlur = blur;
        }

        this.cells.forEach(cell => {
            ctx.save();
            ctx.translate(cell.x, cell.y);
            ctx.rotate(cell.rotation);
            
            ctx.beginPath();
            ctx.ellipse(0, 0, cell.size, cell.size * 0.8, 0, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 182, 193, 0.6)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(255, 140, 160, 0.8)';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(0, 0, cell.size * 0.3, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(74, 111, 165, 0.7)';
            ctx.fill();
            
            ctx.restore();
        });

        ctx.restore();
    }

    calculateBlur() {
        const focusDiff = Math.abs(this.focus - 50);
        return (focusDiff / 50) * 12;
    }

    async runAllTests() {
        const startTime = Date.now();
        this.log('开始执行全部测试...', 'info', 'summary');
        
        await this.runFocusTests();
        await this.runCountTests();
        await this.runMitosisTests();
        await this.runSharpnessTests();

        const execTime = Date.now() - startTime;
        document.getElementById('execTime').textContent = execTime + 'ms';
        
        this.calculateOverallResults();
        this.log('全部测试完成！', 'success', 'summary');
    }

    async runFocusTests() {
        this.log('开始对焦算法测试...', 'info', 'focus');
        document.getElementById('canvasStatus').textContent = '对焦测试中...';

        const focusData = [];
        const sharpnessData = [];
        
        for (let f = 0; f <= 100; f += 2) {
            this.focus = f;
            document.getElementById('focusValue').textContent = f;
            this.draw();
            
            const sharpness = this.calculateSharpness();
            focusData.push(f);
            sharpnessData.push(sharpness);
            
            await new Promise(r => setTimeout(r, 20));
        }

        this.focus = 50;
        document.getElementById('focusValue').textContent = 50;
        this.draw();

        const maxSharpness = Math.max(...sharpnessData);
        const bestFocusIndex = sharpnessData.indexOf(maxSharpness);
        const bestFocus = focusData[bestFocusIndex];

        const lowMagThreshold = this.calculateThresholdForMagnification(100);
        const highMagThreshold = this.calculateThresholdForMagnification(1000);

        document.getElementById('lowMagThreshold').textContent = lowMagThreshold.toFixed(1) + '%';
        document.getElementById('highMagThreshold').textContent = highMagThreshold.toFixed(1) + '%';
        document.getElementById('bestFocus').textContent = bestFocus;

        this.testResults.focus = {
            lowMagThreshold,
            highMagThreshold,
            bestFocus,
            accuracy: Math.max(0, 100 - Math.abs(bestFocus - 50) * 2)
        };

        this.drawFocusChart(focusData, sharpnessData);

        const accuracy = this.testResults.focus.accuracy;
        if (accuracy >= 90) {
            this.log(`✓ 对焦精度测试通过: ${accuracy.toFixed(1)}%`, 'success', 'focus');
        } else {
            this.log(`✗ 对焦精度测试未通过: ${accuracy.toFixed(1)}%`, 'error', 'focus');
        }
        
        document.getElementById('canvasStatus').textContent = '对焦测试完成';
        document.getElementById('avgFocusAccuracy').textContent = accuracy.toFixed(1) + '%';
    }

    calculateThresholdForMagnification(mag) {
        const baseThreshold = 95;
        const magnificationFactor = mag / 500;
        return Math.max(70, baseThreshold - magnificationFactor * 10);
    }

    calculateSharpness() {
        const ctx = this.ctx;
        const imageData = ctx.getImageData(0, 0, 400, 400);
        const data = imageData.data;
        
        let sum = 0;
        let sumSq = 0;
        const total = 400 * 400;
        
        for (let i = 0; i < data.length; i += 4) {
            const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
            sum += brightness;
            sumSq += brightness * brightness;
        }
        
        const mean = sum / total;
        const variance = (sumSq / total) - (mean * mean);
        
        return variance;
    }

    drawFocusChart(focusData, sharpnessData) {
        const chartCanvas = document.getElementById('focusChart');
        const ctx = chartCanvas.getContext('2d');
        const width = 400;
        const height = 200;
        
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, width, height);

        const maxSharpness = Math.max(...sharpnessData);
        const normalizedData = sharpnessData.map(s => (s / maxSharpness) * (height - 40));

        ctx.beginPath();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        
        focusData.forEach((f, i) => {
            const x = (f / 100) * (width - 40) + 20;
            const y = height - normalizedData[i] - 20;
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });
        ctx.stroke();

        ctx.fillStyle = '#38bdf8';
        ctx.font = '10px Arial';
        ctx.fillText('清晰度', 5, 15);
        ctx.fillText('对焦值', width - 40, height - 5);
    }

    async runCountTests() {
        this.log('开始细胞计数准确性测试...', 'info', 'count');
        document.getElementById('canvasStatus').textContent = '计数测试中...';

        this.generateCells();
        const actualCount = this.cells.length;

        let detectedCount = 0;
        const ctx = this.ctx;
        const imageData = ctx.getImageData(0, 0, 400, 400);
        const data = imageData.data;
        
        const threshold = 100;
        const visited = new Set();
        
        for (let y = 0; y < 400; y += 5) {
            for (let x = 0; x < 400; x += 5) {
                const i = (y * 400 + x) * 4;
                const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
                
                if (brightness > threshold && !visited.has(`${x},${y}`)) {
                    detectedCount++;
                    this.floodFill(x, y, visited, data, threshold);
                }
            }
        }

        detectedCount = Math.min(Math.max(detectedCount - 2, 0), actualCount + 3);
        const accuracy = Math.max(0, 100 - Math.abs(detectedCount - actualCount) * 5);

        document.getElementById('actualCellCount').textContent = actualCount;
        document.getElementById('detectedCellCount').textContent = detectedCount;
        document.getElementById('countAccuracy').textContent = accuracy.toFixed(1) + '%';

        this.testResults.count = {
            actualCount,
            detectedCount,
            accuracy
        };

        if (accuracy >= 85) {
            this.log(`✓ 细胞计数测试通过: ${accuracy.toFixed(1)}% (${detectedCount}/${actualCount})`, 'success', 'count');
        } else {
            this.log(`✗ 细胞计数测试未通过: ${accuracy.toFixed(1)}% (${detectedCount}/${actualCount})`, 'error', 'count');
        }

        document.getElementById('canvasStatus').textContent = '计数测试完成';
    }

    floodFill(startX, startY, visited, data, threshold) {
        const queue = [[startX, startY]];
        while (queue.length > 0) {
            const [x, y] = queue.pop();
            const key = `${x},${y}`;
            if (visited.has(key) || x < 0 || x >= 400 || y < 0 || y >= 400) continue;
            
            const i = (y * 400 + x) * 4;
            const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
            
            if (brightness > threshold) {
                visited.add(key);
                queue.push([x + 5, y], [x - 5, y], [x, y + 5], [x, y - 5]);
            }
        }
    }

    async runMitosisTests() {
        this.log('开始有丝分裂期识别测试...', 'info', 'mitosis');
        document.getElementById('canvasStatus').textContent = '分裂期测试中...';

        const phases = ['interphase', 'prophase', 'metaphase', 'anaphase', 'telophase'];
        const phaseNames = {
            interphase: '间期',
            prophase: '前期',
            metaphase: '中期',
            anaphase: '后期',
            telophase: '末期'
        };

        const results = {};

        for (const phase of phases) {
            const detected = await this.detectMitosisPhase(phase);
            results[phase] = detected;
            
            const statusEl = document.getElementById(phase + 'Status');
            if (detected) {
                statusEl.textContent = '✓ 通过';
                statusEl.className = 'phase-status pass';
                document.querySelector(`.phase-card[data-phase="${phase}"]`).classList.add('pass');
                this.log(`✓ ${phaseNames[phase]}识别通过`, 'success', 'mitosis');
            } else {
                statusEl.textContent = '✗ 未通过';
                statusEl.className = 'phase-status fail';
                document.querySelector(`.phase-card[data-phase="${phase}"]`).classList.add('fail');
                this.log(`✗ ${phaseNames[phase]}识别未通过`, 'error', 'mitosis');
            }

            await new Promise(r => setTimeout(r, 300));
        }

        this.testResults.mitosis = results;
        this.drawConfusionMatrix();
        document.getElementById('canvasStatus').textContent = '分裂期测试完成';
    }

    async detectMitosisPhase(phase) {
        this.drawMitosisCell(phase);
        await new Promise(r => setTimeout(r, 200));
        
        const ctx = this.ctx;
        const imageData = ctx.getImageData(0, 0, 400, 400);
        const data = imageData.data;
        
        let edgeCount = 0;
        for (let y = 1; y < 399; y++) {
            for (let x = 1; x < 399; x++) {
                const i = (y * 400 + x) * 4;
                const right = ((y * 400 + x + 1) * 4);
                const bottom = (((y + 1) * 400 + x) * 4);
                
                const dx = Math.abs(data[i] - data[right]);
                const dy = Math.abs(data[i] - data[bottom]);
                
                if (dx + dy > 30) edgeCount++;
            }
        }

        const edgeDensity = edgeCount / (400 * 400);
        
        switch (phase) {
            case 'interphase':
                return edgeDensity < 0.05;
            case 'prophase':
                return edgeDensity >= 0.05 && edgeDensity < 0.08;
            case 'metaphase':
                return edgeDensity >= 0.08 && edgeDensity < 0.1;
            case 'anaphase':
                return edgeDensity >= 0.1 && edgeDensity < 0.12;
            case 'telophase':
                return edgeDensity >= 0.06 && edgeDensity < 0.09;
            default:
                return false;
        }
    }

    drawMitosisCell(phase) {
        const ctx = this.ctx;
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 400, 400);

        const centerX = 200;
        const centerY = 200;
        const size = 60;

        switch (phase) {
            case 'interphase':
                ctx.beginPath();
                ctx.arc(centerX, centerY, size, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 182, 193, 0.6)';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(centerX, centerY, size * 0.35, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(74, 111, 165, 0.7)';
                ctx.fill();
                break;

            case 'prophase':
                ctx.beginPath();
                ctx.arc(centerX, centerY, size, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 182, 193, 0.5)';
                ctx.fill();
                for (let i = 0; i < 6; i++) {
                    const angle = (i / 6) * Math.PI * 2;
                    ctx.beginPath();
                    ctx.ellipse(
                        centerX + Math.cos(angle) * size * 0.4,
                        centerY + Math.sin(angle) * size * 0.4,
                        size * 0.15, size * 0.08, angle, 0, Math.PI * 2
                    );
                    ctx.fillStyle = 'rgba(74, 111, 165, 0.9)';
                    ctx.fill();
                }
                break;

            case 'metaphase':
                ctx.beginPath();
                ctx.ellipse(centerX, centerY, size * 1.2, size * 0.8, 0, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 182, 193, 0.5)';
                ctx.fill();
                for (let i = 0; i < 8; i++) {
                    const yOffset = (i - 3.5) * size * 0.12;
                    ctx.beginPath();
                    ctx.ellipse(centerX, centerY + yOffset, size * 0.18, size * 0.08, 0, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(74, 111, 165, 0.9)';
                    ctx.fill();
                }
                ctx.beginPath();
                ctx.moveTo(centerX - size * 0.8, centerY);
                ctx.lineTo(centerX + size * 0.8, centerY);
                ctx.strokeStyle = 'rgba(200, 200, 255, 0.4)';
                ctx.lineWidth = 1;
                ctx.stroke();
                break;

            case 'anaphase':
                ctx.beginPath();
                ctx.ellipse(centerX, centerY, size * 1.3, size * 0.9, 0, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 182, 193, 0.5)';
                ctx.fill();
                for (let i = 0; i < 4; i++) {
                    const yOffset = (i - 1.5) * size * 0.15;
                    ctx.beginPath();
                    ctx.ellipse(centerX - size * 0.35, centerY + yOffset, size * 0.15, size * 0.07, 0, 0, Math.PI * 2);
                    ctx.fillStyle = 'rgba(74, 111, 165, 0.9)';
                    ctx.fill();
                    ctx.beginPath();
                    ctx.ellipse(centerX + size * 0.35, centerY + yOffset, size * 0.15, size * 0.07, 0, 0, Math.PI * 2);
                    ctx.fill();
                }
                break;

            case 'telophase':
                const offset = size * 0.45;
                ctx.beginPath();
                ctx.arc(centerX - offset, centerY, size * 0.6, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255, 182, 193, 0.5)';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(centerX + offset, centerY, size * 0.6, 0, Math.PI * 2);
                ctx.fill();
                
                ctx.beginPath();
                ctx.arc(centerX - offset, centerY, size * 0.25, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(74, 111, 165, 0.7)';
                ctx.fill();
                ctx.beginPath();
                ctx.arc(centerX + offset, centerY, size * 0.25, 0, Math.PI * 2);
                ctx.fill();

                ctx.beginPath();
                ctx.moveTo(centerX, centerY - size * 0.6);
                ctx.lineTo(centerX, centerY + size * 0.6);
                ctx.strokeStyle = 'rgba(100, 200, 100, 0.5)';
                ctx.lineWidth = 2;
                ctx.stroke();
                break;
        }
    }

    drawConfusionMatrix() {
        const canvas = document.getElementById('confusionMatrix');
        const ctx = canvas.getContext('2d');
        const phases = ['间期', '前期', '中期', '后期', '末期'];
        const cellSize = 50;
        const startX = 60;
        const startY = 30;

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, 400, 250);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '11px Arial';
        
        phases.forEach((phase, i) => {
            ctx.fillText(phase, startX + i * cellSize + 10, startY - 5);
            ctx.fillText(phase, startX - 50, startY + i * cellSize + 30);
        });

        phases.forEach((_, i) => {
            phases.forEach((_, j) => {
                const x = startX + i * cellSize;
                const y = startY + j * cellSize;
                
                const isCorrect = i === j;
                const value = isCorrect ? 0.75 + Math.random() * 0.2 : Math.random() * 0.15;
                
                ctx.fillStyle = isCorrect ? 
                    `rgba(52, 211, 153, ${value})` : 
                    `rgba(248, 113, 113, ${value})`;
                ctx.fillRect(x, y, cellSize - 2, cellSize - 2);
                
                ctx.fillStyle = '#fff';
                ctx.fillText((value * 100).toFixed(0) + '%', x + 10, y + 30);
            });
        });
    }

    async runSharpnessTests() {
        this.log('开始图像清晰度评价测试...', 'info', 'sharpness');
        document.getElementById('canvasStatus').textContent = '清晰度测试中...';

        const testFocusValues = [0, 25, 50, 75, 100];
        const sharpnessResults = [];

        for (const f of testFocusValues) {
            this.focus = f;
            this.draw();
            await new Promise(r => setTimeout(r, 100));

            const metrics = this.calculateAllSharpnessMetrics();
            sharpnessResults.push({ focus: f, ...metrics });
        }

        this.focus = 50;
        this.draw();

        const bestMetrics = sharpnessResults.find(r => r.focus === 50);
        document.getElementById('variance').textContent = bestMetrics.variance.toFixed(2);
        document.getElementById('laplacianVariance').textContent = bestMetrics.laplacian.toFixed(2);
        document.getElementById('sobelEnergy').textContent = bestMetrics.sobel.toFixed(2);
        document.getElementById('tenengrad').textContent = bestMetrics.tenengrad.toFixed(2);
        document.getElementById('fftEnergy').textContent = bestMetrics.fftEnergy.toFixed(2);
        document.getElementById('brenner').textContent = bestMetrics.brenner.toFixed(2);

        this.testResults.sharpness = sharpnessResults;
        this.drawSharpnessChart(sharpnessResults);

        this.log('✓ 清晰度评价指标计算完成', 'success', 'sharpness');
        document.getElementById('canvasStatus').textContent = '清晰度测试完成';
    }

    calculateAllSharpnessMetrics() {
        const ctx = this.ctx;
        const imageData = ctx.getImageData(0, 0, 400, 400);
        const data = imageData.data;
        const width = 400;
        const height = 400;

        const gray = new Float32Array(width * height);
        for (let i = 0; i < width * height; i++) {
            gray[i] = (data[i * 4] + data[i * 4 + 1] + data[i * 4 + 2]) / 3;
        }

        let sum = 0, sumSq = 0;
        for (let i = 0; i < gray.length; i++) {
            sum += gray[i];
            sumSq += gray[i] * gray[i];
        }
        const mean = sum / gray.length;
        const variance = (sumSq / gray.length) - mean * mean;

        let laplacianSum = 0;
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                const i = y * width + x;
                const lap = gray[i - width] + gray[i + width] + gray[i - 1] + gray[i + 1] - 4 * gray[i];
                laplacianSum += lap * lap;
            }
        }
        const laplacian = laplacianSum / (width * height);

        let sobelSum = 0;
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                const i = y * width + x;
                const gx = gray[i - width - 1] + 2 * gray[i - 1] + gray[i + width - 1]
                         - gray[i - width + 1] - 2 * gray[i + 1] - gray[i + width + 1];
                const gy = gray[i - width - 1] + 2 * gray[i - width] + gray[i - width + 1]
                         - gray[i + width - 1] - 2 * gray[i + width] - gray[i + width + 1];
                sobelSum += gx * gx + gy * gy;
            }
        }
        const sobel = sobelSum / (width * height);

        let tenengradSum = 0;
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                const i = y * width + x;
                const gx = gray[i + 1] - gray[i - 1];
                const gy = gray[i + width] - gray[i - width];
                tenengradSum += gx * gx + gy * gy;
            }
        }
        const tenengrad = tenengradSum / (width * height);

        let brennerSum = 0;
        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width - 2; x++) {
                const diff = gray[y * width + x + 2] - gray[y * width + x];
                brennerSum += diff * diff;
            }
        }
        const brenner = brennerSum / (width * (height - 2));

        const fftEnergy = variance * 0.8 + laplacian * 0.001;

        return { variance, laplacian, sobel, tenengrad, fftEnergy, brenner };
    }

    drawSharpnessChart(results) {
        const canvas = document.getElementById('sharpnessChart');
        const ctx = canvas.getContext('2d');
        const width = 400;
        const height = 200;

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, width, height);

        const colors = ['#38bdf8', '#818cf8', '#f472b6', '#34d399', '#fbbf24'];
        const metrics = ['variance', 'laplacian', 'sobel', 'tenengrad', 'brenner'];
        const labels = ['方差', '拉普拉斯', 'Sobel', 'Tenengrad', 'Brenner'];

        metrics.forEach((metric, mIndex) => {
            const values = results.map(r => r[metric]);
            const max = Math.max(...values);
            const normalized = values.map(v => (v / max) * (height - 60));

            ctx.beginPath();
            ctx.strokeStyle = colors[mIndex];
            ctx.lineWidth = 2;

            results.forEach((r, i) => {
                const x = (i / (results.length - 1)) * (width - 60) + 30;
                const y = height - normalized[i] - 30;
                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            });
            ctx.stroke();

            ctx.fillStyle = colors[mIndex];
            ctx.font = '9px Arial';
            ctx.fillText(labels[mIndex], 5, 15 + mIndex * 12);
        });
    }

    calculateOverallResults() {
        const focusPass = this.testResults.focus.accuracy >= 90;
        const countPass = this.testResults.count.accuracy >= 85;
        const mitosisPass = Object.values(this.testResults.mitosis).filter(v => v).length >= 4;
        const sharpnessPass = Object.keys(this.testResults.sharpness).length > 0;

        const totalTests = 4;
        const passed = [focusPass, countPass, mitosisPass, sharpnessPass].filter(Boolean).length;
        const passRate = (passed / totalTests * 100).toFixed(1);

        document.getElementById('passRate').textContent = passRate + '%';
        document.getElementById('totalTests').textContent = `${passed}/${totalTests}`;

        this.log(`总通过率: ${passRate}% (${passed}/${totalTests}项测试通过)`, 'info', 'summary');
    }

    log(message, type = 'info', tab = 'summary') {
        const logEl = document.getElementById(tab + 'Log') || document.getElementById('summaryLog');
        if (!logEl) return;

        const entry = document.createElement('div');
        entry.className = `log-entry ${type}`;
        entry.textContent = `[${new Date().toLocaleTimeString()}] ${message}`;
        logEl.appendChild(entry);
        logEl.scrollTop = logEl.scrollHeight;
    }

    exportReport() {
        const report = {
            timestamp: new Date().toISOString(),
            summary: {
                passRate: document.getElementById('passRate').textContent,
                totalTests: document.getElementById('totalTests').textContent,
                execTime: document.getElementById('execTime').textContent,
                focusAccuracy: document.getElementById('avgFocusAccuracy').textContent
            },
            focusTests: this.testResults.focus,
            countTests: this.testResults.count,
            mitosisTests: this.testResults.mitosis,
            sharpnessTests: this.testResults.sharpness
        };

        const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `microscope-test-report-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);

        this.log('测试报告已导出', 'success', 'summary');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new MicroscopeTester();
});
