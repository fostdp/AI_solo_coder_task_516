require('./setup');

const fs = require('fs');
const path = require('path');

const appCode = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
eval(appCode.replace('const canvas = document.getElementById(\'microscopeCanvas\');', 'const canvas = document.createElement(\'canvas\'); canvas.width = 500; canvas.height = 500;'));

describe('📊 血细胞计数功能测试', () => {
    beforeEach(() => {
        currentMode = 'counting';
        bloodCells = generateBloodCells();
        resetCount();
    });

    describe('1. 血细胞生成验证', () => {
        test('应生成正确数量的红细胞', () => {
            const rbcCount = bloodCells.filter(c => c.type === 'rbc').length;
            expect(rbcCount).toBe(expectedCounts.rbc);
        });

        test('应生成正确数量的白细胞', () => {
            const wbcCount = bloodCells.filter(c => c.type === 'wbc').length;
            expect(wbcCount).toBe(expectedCounts.wbc);
        });

        test('应生成正确数量的血小板', () => {
            const pltCount = bloodCells.filter(c => c.type === 'plt').length;
            expect(pltCount).toBe(expectedCounts.plt);
        });

        test('所有血细胞都有正确的属性', () => {
            bloodCells.forEach(cell => {
                expect(cell).toHaveProperty('x');
                expect(cell).toHaveProperty('y');
                expect(cell).toHaveProperty('radius');
                expect(cell).toHaveProperty('type');
                expect(cell).toHaveProperty('counted');
                expect(cell.x).toBeGreaterThanOrEqual(50);
                expect(cell.x).toBeLessThanOrEqual(450);
                expect(cell.y).toBeGreaterThanOrEqual(50);
                expect(cell.y).toBeLessThanOrEqual(450);
            });
        });

        test('红细胞半径应在正确范围内', () => {
            const rbcs = bloodCells.filter(c => c.type === 'rbc');
            rbcs.forEach(rbc => {
                expect(rbc.radius).toBeGreaterThanOrEqual(12);
                expect(rbc.radius).toBeLessThanOrEqual(15);
            });
        });

        test('白细胞半径应大于红细胞', () => {
            const rbcs = bloodCells.filter(c => c.type === 'rbc');
            const wbcs = bloodCells.filter(c => c.type === 'wbc');
            const avgRbcRadius = rbcs.reduce((sum, c) => sum + c.radius, 0) / rbcs.length;
            const avgWbcRadius = wbcs.reduce((sum, c) => sum + c.radius, 0) / wbcs.length;
            expect(avgWbcRadius).toBeGreaterThan(avgRbcRadius);
        });

        test('血小板半径应最小', () => {
            const plts = bloodCells.filter(c => c.type === 'plt');
            plts.forEach(plt => {
                expect(plt.radius).toBeLessThan(8);
            });
        });
    });

    describe('2. 点击计数功能', () => {
        test('点击红细胞应正确计数', () => {
            const rbc = bloodCells.find(c => c.type === 'rbc');
            const initialCount = rbcCount;
            
            const mockEvent = {
                clientX: rbc.x,
                clientY: rbc.y
            };
            
            canvas.getBoundingClientRect = () => ({ left: 0, top: 0 });
            handleCanvasClick(mockEvent);
            
            expect(rbcCount).toBe(initialCount + 1);
        });

        test('点击白细胞应正确计数', () => {
            const wbc = bloodCells.find(c => c.type === 'wbc');
            const initialCount = wbcCount;
            
            const mockEvent = {
                clientX: wbc.x,
                clientY: wbc.y
            };
            
            canvas.getBoundingClientRect = () => ({ left: 0, top: 0 });
            handleCanvasClick(mockEvent);
            
            expect(wbcCount).toBe(initialCount + 1);
        });

        test('点击血小板应正确计数', () => {
            const plt = bloodCells.find(c => c.type === 'plt');
            const initialCount = pltCount;
            
            const mockEvent = {
                clientX: plt.x,
                clientY: plt.y
            };
            
            canvas.getBoundingClientRect = () => ({ left: 0, top: 0 });
            handleCanvasClick(mockEvent);
            
            expect(pltCount).toBe(initialCount + 1);
        });

        test('已计数的细胞不能重复计数', () => {
            const rbc = bloodCells.find(c => c.type === 'rbc');
            
            const mockEvent = {
                clientX: rbc.x,
                clientY: rbc.y
            };
            
            canvas.getBoundingClientRect = () => ({ left: 0, top: 0 });
            handleCanvasClick(mockEvent);
            const countAfterFirstClick = rbcCount;
            
            handleCanvasClick(mockEvent);
            const countAfterSecondClick = rbcCount;
            
            expect(countAfterFirstClick).toBe(countAfterSecondClick);
        });

        test('普通模式下点击不触发计数', () => {
            currentMode = 'normal';
            const rbc = bloodCells.find(c => c.type === 'rbc');
            const initialCount = rbcCount;
            
            const mockEvent = {
                clientX: rbc.x,
                clientY: rbc.y
            };
            
            canvas.getBoundingClientRect = () => ({ left: 0, top: 0 });
            handleCanvasClick(mockEvent);
            
            expect(rbcCount).toBe(initialCount);
        });

        test('点击细胞边缘也能触发计数', () => {
            const rbc = bloodCells.find(c => c.type === 'rbc');
            
            const mockEvent = {
                clientX: rbc.x + rbc.radius - 2,
                clientY: rbc.y
            };
            
            canvas.getBoundingClientRect = () => ({ left: 0, top: 0 });
            handleCanvasClick(mockEvent);
            
            expect(rbcCount).toBe(1);
        });
    });

    describe('3. 计数验证功能', () => {
        test('完全正确的计数应显示成功消息', () => {
            rbcCount = expectedCounts.rbc;
            wbcCount = expectedCounts.wbc;
            pltCount = expectedCounts.plt;
            
            verifyCount();
            
            const resultEl = document.getElementById('countResult');
            expect(resultEl.textContent).toContain('计数完全正确');
            expect(resultEl.style.color).toBe('rgb(107, 203, 119)');
        });

        test('红细胞计数错误应显示错误消息', () => {
            rbcCount = expectedCounts.rbc - 5;
            wbcCount = expectedCounts.wbc;
            pltCount = expectedCounts.plt;
            
            verifyCount();
            
            const resultEl = document.getElementById('countResult');
            expect(resultEl.textContent).toContain('红细胞');
            expect(resultEl.style.color).toBe('rgb(255, 107, 107)');
        });

        test('白细胞计数错误应显示错误消息', () => {
            rbcCount = expectedCounts.rbc;
            wbcCount = expectedCounts.wbc + 1;
            pltCount = expectedCounts.plt;
            
            verifyCount();
            
            const resultEl = document.getElementById('countResult');
            expect(resultEl.textContent).toContain('白细胞');
            expect(resultEl.style.color).toBe('rgb(255, 107, 107)');
        });

        test('血小板计数错误应显示错误消息', () => {
            rbcCount = expectedCounts.rbc;
            wbcCount = expectedCounts.wbc;
            pltCount = expectedCounts.plt + 3;
            
            verifyCount();
            
            const resultEl = document.getElementById('countResult');
            expect(resultEl.textContent).toContain('血小板');
            expect(resultEl.style.color).toBe('rgb(255, 107, 107)');
        });

        test('多种错误应全部显示', () => {
            rbcCount = expectedCounts.rbc - 5;
            wbcCount = expectedCounts.wbc + 1;
            pltCount = expectedCounts.plt;
            
            verifyCount();
            
            const resultEl = document.getElementById('countResult');
            expect(resultEl.textContent).toContain('红细胞');
            expect(resultEl.textContent).toContain('白细胞');
        });
    });

    describe('4. 计数重置功能', () => {
        test('重置计数应清零所有计数器', () => {
            rbcCount = 10;
            wbcCount = 2;
            pltCount = 5;
            
            resetCount();
            
            expect(rbcCount).toBe(0);
            expect(wbcCount).toBe(0);
            expect(pltCount).toBe(0);
        });

        test('重置计数应清除所有细胞的计数状态', () => {
            const rbc = bloodCells.find(c => c.type === 'rbc');
            rbc.counted = true;
            
            resetCount();
            
            expect(rbc.counted).toBe(false);
        });

        test('重置计数应清除结果显示', () => {
            rbcCount = expectedCounts.rbc;
            wbcCount = expectedCounts.wbc;
            pltCount = expectedCounts.plt;
            verifyCount();
            
            resetCount();
            
            const resultEl = document.getElementById('countResult');
            expect(resultEl.textContent).toBe('');
        });
    });

    describe('5. 计数准确性边界测试', () => {
        test('红细胞漏检5个应被检测到', () => {
            rbcCount = expectedCounts.rbc - 5;
            wbcCount = expectedCounts.wbc;
            pltCount = expectedCounts.plt;
            verifyCount();
            
            const resultEl = document.getElementById('countResult');
            expect(resultEl.textContent).toContain(`${rbcCount}/${expectedCounts.rbc}`);
        });

        test('白细胞多计数应被检测到', () => {
            rbcCount = expectedCounts.rbc;
            wbcCount = expectedCounts.wbc + 2;
            pltCount = expectedCounts.plt;
            verifyCount();
            
            const resultEl = document.getElementById('countResult');
            expect(resultEl.textContent).toContain(`${wbcCount}/${expectedCounts.wbc}`);
        });

        test('零计数应被正确识别为错误', () => {
            rbcCount = 0;
            wbcCount = 0;
            pltCount = 0;
            verifyCount();
            
            const resultEl = document.getElementById('countResult');
            expect(resultEl.textContent).toContain('红细胞 0/25');
        });
    });
});
