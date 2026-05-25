require('./setup');

const fs = require('fs');
const path = require('path');

const appCode = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
eval(appCode.replace('const canvas = document.getElementById(\'microscopeCanvas\');', 'const canvas = document.createElement(\'canvas\'); canvas.width = 500; canvas.height = 500;'));

describe('🔬 显微镜对焦算法测试', () => {
    describe('1. 模糊度计算 (calculateBlur)', () => {
        test('100x倍率下完美对焦模糊度为0', () => {
            currentMagnification = 100;
            coarseFocus = 50;
            fineFocus = 50;
            expect(calculateBlur()).toBe(0);
        });

        test('400x倍率下完美对焦模糊度为0', () => {
            currentMagnification = 400;
            coarseFocus = 55;
            fineFocus = 45;
            expect(calculateBlur()).toBe(0);
        });

        test('1000x倍率下完美对焦模糊度为0', () => {
            currentMagnification = 1000;
            coarseFocus = 60;
            fineFocus = 40;
            expect(calculateBlur()).toBe(0);
        });

        test('完全失焦时模糊度为20（最大值）', () => {
            currentMagnification = 100;
            coarseFocus = 0;
            fineFocus = 0;
            expect(calculateBlur()).toBe(20);
        });

        test('粗准焦螺旋调节对模糊度影响更大', () => {
            currentMagnification = 100;
            
            coarseFocus = 45;
            fineFocus = 50;
            const blurCoarse = calculateBlur();
            
            coarseFocus = 50;
            fineFocus = 45;
            const blurFine = calculateBlur();
            
            expect(blurCoarse).toBeGreaterThan(blurFine);
        });

        test('模糊度范围在0-20之间', () => {
            currentMagnification = 100;
            for (let coarse = 0; coarse <= 100; coarse += 10) {
                for (let fine = 0; fine <= 100; fine += 10) {
                    coarseFocus = coarse;
                    fineFocus = fine;
                    const blur = calculateBlur();
                    expect(blur).toBeGreaterThanOrEqual(0);
                    expect(blur).toBeLessThanOrEqual(20);
                }
            }
        });
    });

    describe('2. 对焦得分计算 (calculateFocusScore)', () => {
        test('完美对焦得分为100分', () => {
            currentMagnification = 100;
            coarseFocus = 50;
            fineFocus = 50;
            expect(calculateFocusScore()).toBe(100);
        });

        test('完全失焦得分为0分', () => {
            currentMagnification = 100;
            coarseFocus = 0;
            fineFocus = 0;
            expect(calculateFocusScore()).toBe(0);
        });

        test('90分以上显示"完美对焦"', () => {
            currentMagnification = 100;
            coarseFocus = 51;
            fineFocus = 50;
            const score = calculateFocusScore();
            expect(score).toBeGreaterThanOrEqual(90);
            expect(document.getElementById('focusText').textContent).toContain('完美对焦');
        });

        test('70-89分显示"对焦良好"', () => {
            currentMagnification = 100;
            coarseFocus = 55;
            fineFocus = 50;
            const score = calculateFocusScore();
            expect(score).toBeGreaterThanOrEqual(70);
            expect(score).toBeLessThan(90);
            expect(document.getElementById('focusText').textContent).toContain('对焦良好');
        });

        test('50-69分显示"部分对焦"', () => {
            currentMagnification = 100;
            coarseFocus = 65;
            fineFocus = 50;
            const score = calculateFocusScore();
            expect(score).toBeGreaterThanOrEqual(50);
            expect(score).toBeLessThan(70);
            expect(document.getElementById('focusText').textContent).toContain('部分对焦');
        });

        test('50分以下显示"需要调节"', () => {
            currentMagnification = 100;
            coarseFocus = 80;
            fineFocus = 50;
            const score = calculateFocusScore();
            expect(score).toBeLessThan(50);
            expect(document.getElementById('focusText').textContent).toContain('需要调节');
        });

        test('得分范围在0-100之间', () => {
            currentMagnification = 100;
            for (let coarse = 0; coarse <= 100; coarse += 10) {
                for (let fine = 0; fine <= 100; fine += 10) {
                    coarseFocus = coarse;
                    fineFocus = fine;
                    const score = calculateFocusScore();
                    expect(score).toBeGreaterThanOrEqual(0);
                    expect(score).toBeLessThanOrEqual(100);
                }
            }
        });
    });

    describe('3. 低倍镜对焦阈值测试 (100x)', () => {
        test('100x对焦中心点：粗准焦50，细准焦50', () => {
            currentMagnification = 100;
            coarseFocus = 50;
            fineFocus = 50;
            expect(calculateFocusScore()).toBe(100);
        });

        test('100x粗准焦±5范围内仍可达到90分以上', () => {
            currentMagnification = 100;
            fineFocus = 50;
            
            coarseFocus = 45;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
            
            coarseFocus = 55;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
        });

        test('100x细准焦±10范围内仍可达到90分以上', () => {
            currentMagnification = 100;
            coarseFocus = 50;
            
            fineFocus = 40;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
            
            fineFocus = 60;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
        });

        test('100x失焦阈值：粗准焦偏离超过15低于70分', () => {
            currentMagnification = 100;
            fineFocus = 50;
            
            coarseFocus = 35;
            expect(calculateFocusScore()).toBeLessThan(70);
            
            coarseFocus = 65;
            expect(calculateFocusScore()).toBeLessThan(70);
        });
    });

    describe('4. 高倍镜对焦阈值测试 (400x)', () => {
        test('400x对焦中心点：粗准焦55，细准焦45', () => {
            currentMagnification = 400;
            coarseFocus = 55;
            fineFocus = 45;
            expect(calculateFocusScore()).toBe(100);
        });

        test('400x粗准焦±3范围内仍可达到90分以上', () => {
            currentMagnification = 400;
            fineFocus = 45;
            
            coarseFocus = 52;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
            
            coarseFocus = 58;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
        });

        test('400x细准焦±5范围内仍可达到90分以上', () => {
            currentMagnification = 400;
            coarseFocus = 55;
            
            fineFocus = 40;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
            
            fineFocus = 50;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
        });
    });

    describe('5. 油镜对焦阈值测试 (1000x)', () => {
        test('1000x对焦中心点：粗准焦60，细准焦40', () => {
            currentMagnification = 1000;
            coarseFocus = 60;
            fineFocus = 40;
            expect(calculateFocusScore()).toBe(100);
        });

        test('1000x粗准焦±2范围内仍可达到90分以上', () => {
            currentMagnification = 1000;
            fineFocus = 40;
            
            coarseFocus = 58;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
            
            coarseFocus = 62;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
        });

        test('1000x细准焦±3范围内仍可达到90分以上', () => {
            currentMagnification = 1000;
            coarseFocus = 60;
            
            fineFocus = 37;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
            
            fineFocus = 43;
            expect(calculateFocusScore()).toBeGreaterThanOrEqual(90);
        });

        test('高倍镜对焦要求更精确（对比100x与1000x）', () => {
            const deviation = 5;
            
            currentMagnification = 100;
            coarseFocus = 50 + deviation;
            fineFocus = 50;
            const score100x = calculateFocusScore();
            
            currentMagnification = 1000;
            coarseFocus = 60 + deviation;
            fineFocus = 40;
            const score1000x = calculateFocusScore();
            
            expect(score100x).toBeGreaterThan(score1000x);
        });
    });
});
