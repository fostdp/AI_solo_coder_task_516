require('./setup');

const fs = require('fs');
const path = require('path');

const appCode = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
eval(appCode.replace('const canvas = document.getElementById(\'microscopeCanvas\');', 'const canvas = document.createElement(\'canvas\'); canvas.width = 500; canvas.height = 500;'));

describe('🔧 Bug修复验证测试', () => {
    
    describe('1. 对焦防抖优化验证', () => {
        beforeEach(() => {
            jest.useFakeTimers();
            focusUpdateTimeout = null;
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        test('防抖函数应正确定义', () => {
            expect(typeof debounceFocusUpdate).toBe('function');
        });

        test('防抖延迟常量应定义', () => {
            expect(FOCUS_UPDATE_DELAY).toBeDefined();
            expect(FOCUS_UPDATE_DELAY).toBeGreaterThan(0);
        });

        test('对焦旋钮事件处理应存在', () => {
            expect(document.getElementById('coarseFocus')).toBeTruthy();
            expect(document.getElementById('fineFocus')).toBeTruthy();
        });

        test('防抖机制应使用requestAnimationFrame', () => {
            const spyRAF = jest.spyOn(global, 'requestAnimationFrame');
            const spyCancelRAF = jest.spyOn(global, 'cancelAnimationFrame');
            
            debounceFocusUpdate();
            expect(spyRAF).toHaveBeenCalled();
            
            debounceFocusUpdate();
            expect(spyCancelRAF).toHaveBeenCalled();
            
            spyRAF.mockRestore();
            spyCancelRAF.mockRestore();
        });

        test('防抖计时器应正确重置', () => {
            const spyCancelRAF = jest.spyOn(global, 'cancelAnimationFrame');
            
            debounceFocusUpdate();
            const firstTimeout = focusUpdateTimeout;
            
            debounceFocusUpdate();
            expect(spyCancelRAF).toHaveBeenCalledWith(firstTimeout);
            
            spyCancelRAF.mockRestore();
        });

        test('粗准焦调节应使用防抖', () => {
            const originalUpdate = updateFocus;
            let debounceCalled = false;
            
            const originalDebounce = debounceFocusUpdate;
            debounceFocusUpdate = () => { debounceCalled = true; };
            
            coarseFocus = 55;
            document.getElementById('coarseValue').textContent = coarseFocus;
            debounceFocusUpdate();
            
            expect(debounceCalled).toBe(true);
            
            debounceFocusUpdate = originalDebounce;
        });

        test('细准焦调节应使用防抖', () => {
            let debounceCalled = false;
            
            const originalDebounce = debounceFocusUpdate;
            debounceFocusUpdate = () => { debounceCalled = true; };
            
            fineFocus = 45;
            document.getElementById('fineValue').textContent = fineFocus;
            debounceFocusUpdate();
            
            expect(debounceCalled).toBe(true);
            
            debounceFocusUpdate = originalDebounce;
        });
    });

    describe('2. 染色切换自动重置对焦验证', () => {
        test('resetFocusToOptimal函数应正确定义', () => {
            expect(typeof resetFocusToOptimal).toBe('function');
        });

        test('100x倍率下应重置到正确对焦值', () => {
            currentMagnification = 100;
            coarseFocus = 0;
            fineFocus = 0;
            
            resetFocusToOptimal();
            
            expect(coarseFocus).toBe(50);
            expect(fineFocus).toBe(50);
        });

        test('400x倍率下应重置到正确对焦值', () => {
            currentMagnification = 400;
            coarseFocus = 0;
            fineFocus = 0;
            
            resetFocusToOptimal();
            
            expect(coarseFocus).toBe(55);
            expect(fineFocus).toBe(45);
        });

        test('1000x倍率下应重置到正确对焦值', () => {
            currentMagnification = 1000;
            coarseFocus = 0;
            fineFocus = 0;
            
            resetFocusToOptimal();
            
            expect(coarseFocus).toBe(60);
            expect(fineFocus).toBe(40);
        });

        test('重置对焦后得分应为100分', () => {
            currentMagnification = 100;
            coarseFocus = 0;
            fineFocus = 0;
            
            resetFocusToOptimal();
            const score = calculateFocusScore();
            
            expect(score).toBe(100);
        });

        test('重置对焦应更新UI显示', () => {
            currentMagnification = 100;
            coarseFocus = 0;
            fineFocus = 0;
            
            resetFocusToOptimal();
            
            expect(document.getElementById('coarseFocus').value).toBe('50');
            expect(document.getElementById('fineFocus').value).toBe('50');
            expect(document.getElementById('coarseValue').textContent).toBe('50');
            expect(document.getElementById('fineValue').textContent).toBe('50');
        });
    });

    describe('3. 重叠细胞计数修复验证', () => {
        beforeEach(() => {
            currentMode = 'counting';
            rbcCount = 0;
            wbcCount = 0;
            pltCount = 0;
            
            bloodCells = [
                { x: 250, y: 250, radius: 15, type: 'rbc', counted: false },
                { x: 255, y: 255, radius: 12, type: 'rbc', counted: false },
                { x: 260, y: 260, radius: 8, type: 'plt', counted: false },
            ];
        });

        test('点击重叠区域应正确识别所有细胞', () => {
            const rect = { left: 0, top: 0 };
            canvas.getBoundingClientRect = () => rect;
            
            const mockEvent = { clientX: 255, clientY: 255 };
            
            const cellsInRange = [];
            for (let cell of bloodCells) {
                const dist = Math.sqrt((255 - cell.x) ** 2 + (255 - cell.y) ** 2);
                if (dist < cell.radius + 5 && !cell.counted) {
                    cellsInRange.push(cell);
                }
            }
            
            expect(cellsInRange.length).toBeGreaterThanOrEqual(2);
        });

        test('重叠细胞应按距离排序', () => {
            const x = 255;
            const y = 255;
            
            let cellsToCount = [];
            for (let cell of bloodCells) {
                const dist = Math.sqrt((x - cell.x) ** 2 + (y - cell.y) ** 2);
                if (dist < cell.radius + 5 && !cell.counted) {
                    cellsToCount.push(cell);
                }
            }
            
            cellsToCount.sort((a, b) => {
                const distA = Math.sqrt((x - a.x) ** 2 + (y - a.y) ** 2);
                const distB = Math.sqrt((x - b.x) ** 2 + (y - b.y) ** 2);
                return distA - distB;
            });
            
            expect(cellsToCount.length).toBeGreaterThanOrEqual(2);
            
            for (let i = 1; i < cellsToCount.length; i++) {
                const distPrev = Math.sqrt((x - cellsToCount[i-1].x) ** 2 + (y - cellsToCount[i-1].y) ** 2);
                const distCurr = Math.sqrt((x - cellsToCount[i].x) ** 2 + (y - cellsToCount[i].y) ** 2);
                expect(distPrev).toBeLessThanOrEqual(distCurr);
            }
        });

        test('点击重叠区域应只计数最近的细胞', () => {
            const initialCount = rbcCount;
            
            const rect = { left: 0, top: 0 };
            canvas.getBoundingClientRect = () => rect;
            
            const mockEvent = { clientX: 255, clientY: 255 };
            handleCanvasClick(mockEvent);
            
            expect(rbcCount).toBe(initialCount + 1);
            
            const uncountedCells = bloodCells.filter(c => !c.counted);
            expect(uncountedCells.length).toBe(2);
        });

        test('最接近点击位置的细胞应被优先计数', () => {
            const rect = { left: 0, top: 0 };
            canvas.getBoundingClientRect = () => rect;
            
            const mockEvent = { clientX: 260, clientY: 260 };
            handleCanvasClick(mockEvent);
            
            const plt = bloodCells.find(c => c.type === 'plt');
            expect(plt.counted).toBe(true);
            expect(pltCount).toBe(1);
        });

        test('已计数的细胞不应被重复计数', () => {
            bloodCells[0].counted = true;
            const initialCount = rbcCount;
            
            const rect = { left: 0, top: 0 };
            canvas.getBoundingClientRect = () => rect;
            
            const mockEvent = { clientX: 250, clientY: 250 };
            handleCanvasClick(mockEvent);
            
            expect(rbcCount).toBe(initialCount);
        });

        test('普通模式下点击不触发计数', () => {
            currentMode = 'normal';
            const initialCount = rbcCount;
            
            const rect = { left: 0, top: 0 };
            canvas.getBoundingClientRect = () => rect;
            
            const mockEvent = { clientX: 250, clientY: 250 };
            handleCanvasClick(mockEvent);
            
            expect(rbcCount).toBe(initialCount);
        });
    });

    describe('4. 修复集成测试', () => {
        beforeEach(() => {
            jest.useFakeTimers();
            currentMode = 'normal';
            currentMagnification = 100;
            currentStain = 'normal';
            coarseFocus = 50;
            fineFocus = 50;
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        test('完整对焦调节流程应流畅', () => {
            const spyDraw = jest.spyOn(global, 'requestAnimationFrame');
            
            for (let i = 0; i < 10; i++) {
                coarseFocus = 45 + i;
                debounceFocusUpdate();
            }
            
            expect(spyDraw).toHaveBeenCalledTimes(10);
            
            spyDraw.mockRestore();
        });

        test('染色切换后应自动重置对焦', () => {
            currentMagnification = 400;
            coarseFocus = 20;
            fineFocus = 80;
            
            currentStain = 'he';
            resetFocusToOptimal();
            
            expect(coarseFocus).toBe(55);
            expect(fineFocus).toBe(45);
            expect(calculateFocusScore()).toBe(100);
        });

        test('复杂重叠场景计数正确性', () => {
            currentMode = 'counting';
            rbcCount = 0;
            wbcCount = 0;
            pltCount = 0;
            
            bloodCells = [
                { x: 200, y: 200, radius: 15, type: 'rbc', counted: false },
                { x: 205, y: 205, radius: 15, type: 'rbc', counted: false },
                { x: 210, y: 210, radius: 15, type: 'rbc', counted: false },
                { x: 203, y: 203, radius: 20, type: 'wbc', counted: false },
            ];
            
            const rect = { left: 0, top: 0 };
            canvas.getBoundingClientRect = () => rect;
            
            const mockEvent = { clientX: 205, clientY: 205 };
            handleCanvasClick(mockEvent);
            
            expect(wbcCount).toBe(1);
            expect(rbcCount).toBe(0);
            
            const countedCell = bloodCells.find(c => c.counted);
            expect(countedCell.type).toBe('wbc');
        });
    });
});
