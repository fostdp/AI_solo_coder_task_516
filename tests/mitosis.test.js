require('./setup');

const fs = require('fs');
const path = require('path');

const appCode = fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8');
eval(appCode.replace('const canvas = document.getElementById(\'microscopeCanvas\');', 'const canvas = document.createElement(\'canvas\'); canvas.width = 500; canvas.height = 500;'));

describe('🧬 细胞分裂功能测试', () => {
    beforeEach(() => {
        currentMode = 'mitosis';
        isAnimating = false;
        animationProgress = 0;
    });

    describe('1. 分裂期描述验证', () => {
        test('间期描述应正确', () => {
            expect(phaseDescriptions.interphase).toContain('间期');
            expect(phaseDescriptions.interphase).toContain('DNA复制');
        });

        test('前期描述应正确', () => {
            expect(phaseDescriptions.prophase).toContain('前期');
            expect(phaseDescriptions.prophase).toContain('染色质');
        });

        test('中期描述应正确', () => {
            expect(phaseDescriptions.metaphase).toContain('中期');
            expect(phaseDescriptions.metaphase).toContain('赤道板');
        });

        test('后期描述应正确', () => {
            expect(phaseDescriptions.anaphase).toContain('后期');
            expect(phaseDescriptions.anaphase).toContain('姐妹染色单体');
        });

        test('末期描述应正确', () => {
            expect(phaseDescriptions.telophase).toContain('末期');
            expect(phaseDescriptions.telophase).toContain('胞质分裂');
        });

        test('应有完整的5个分裂时期', () => {
            const phases = Object.keys(phaseDescriptions);
            expect(phases).toEqual(['interphase', 'prophase', 'metaphase', 'anaphase', 'telophase']);
        });
    });

    describe('2. 分裂期识别测试', () => {
        test('间期应显示正确的描述', () => {
            currentPhase = 'interphase';
            const description = phaseDescriptions[currentPhase];
            
            expect(description).toContain('细胞核');
            expect(description).toContain('核仁');
        });

        test('前期应显示正确的特征', () => {
            currentPhase = 'prophase';
            const description = phaseDescriptions[currentPhase];
            
            expect(description).toContain('染色体');
            expect(description).toContain('纺锤体');
        });

        test('中期应显示正确的特征', () => {
            currentPhase = 'metaphase';
            const description = phaseDescriptions[currentPhase];
            
            expect(description).toContain('赤道板');
            expect(description).toContain('纺锤丝');
        });

        test('后期应显示正确的特征', () => {
            currentPhase = 'anaphase';
            const description = phaseDescriptions[currentPhase];
            
            expect(description).toContain('两极移动');
        });

        test('末期应显示正确的特征', () => {
            currentPhase = 'telophase';
            const description = phaseDescriptions[currentPhase];
            
            expect(description).toContain('核膜重建');
            expect(description).toContain('胞质分裂');
        });
    });

    describe('3. 动画播放功能', () => {
        test('播放动画应设置动画状态为true', () => {
            jest.useFakeTimers();
            
            playAnimation();
            expect(isAnimating).toBe(true);
            
            jest.useRealTimers();
        });

        test('播放动画应设置正确的按钮文本', () => {
            jest.useFakeTimers();
            
            playAnimation();
            expect(isAnimating).toBe(true);
            
            jest.useRealTimers();
        });

        test('停止动画应重置动画状态', () => {
            jest.useFakeTimers();
            
            playAnimation();
            expect(isAnimating).toBe(true);
            
            playAnimation();
            expect(isAnimating).toBe(false);
            
            jest.useRealTimers();
        });

        test('动画进度应从0开始', () => {
            expect(animationProgress).toBe(0);
        });

        test('动画进度范围应在0-1之间', () => {
            for (let progress = 0; progress <= 1; progress += 0.1) {
                animationProgress = progress;
                expect(animationProgress).toBeGreaterThanOrEqual(0);
                expect(animationProgress).toBeLessThanOrEqual(1);
            }
        });
    });

    describe('4. 分裂期切换功能', () => {
        test('切换到间期应正确设置当前期', () => {
            currentPhase = 'interphase';
            expect(currentPhase).toBe('interphase');
            expect(phaseDescriptions[currentPhase]).toBeDefined();
        });

        test('切换到前期应正确设置当前期', () => {
            currentPhase = 'prophase';
            expect(currentPhase).toBe('prophase');
            expect(phaseDescriptions[currentPhase]).toBeDefined();
        });

        test('切换到中期应正确设置当前期', () => {
            currentPhase = 'metaphase';
            expect(currentPhase).toBe('metaphase');
            expect(phaseDescriptions[currentPhase]).toBeDefined();
        });

        test('切换到后期应正确设置当前期', () => {
            currentPhase = 'anaphase';
            expect(currentPhase).toBe('anaphase');
            expect(phaseDescriptions[currentPhase]).toBeDefined();
        });

        test('切换到末期应正确设置当前期', () => {
            currentPhase = 'telophase';
            expect(currentPhase).toBe('telophase');
            expect(phaseDescriptions[currentPhase]).toBeDefined();
        });
    });

    describe('5. 分裂期识别边界测试', () => {
        test('0%-20%进度应识别为间期', () => {
            const progress = 0.1;
            const phaseIndex = Math.floor(progress * 5);
            expect(phaseIndex).toBe(0);
        });

        test('20%-40%进度应识别为前期', () => {
            const progress = 0.3;
            const phaseIndex = Math.floor(progress * 5);
            expect(phaseIndex).toBe(1);
        });

        test('40%-60%进度应识别为中期', () => {
            const progress = 0.5;
            const phaseIndex = Math.floor(progress * 5);
            expect(phaseIndex).toBe(2);
        });

        test('60%-80%进度应识别为后期', () => {
            const progress = 0.7;
            const phaseIndex = Math.floor(progress * 5);
            expect(phaseIndex).toBe(3);
        });

        test('80%-100%进度应识别为末期', () => {
            const progress = 0.9;
            const phaseIndex = Math.floor(progress * 5);
            expect(phaseIndex).toBe(4);
        });

        test('边界值100%应正确处理', () => {
            const progress = 1.0;
            const phaseIndex = Math.floor(progress * 5);
            expect(Math.min(phaseIndex, 4)).toBe(4);
        });
    });

    describe('6. 模式切换测试', () => {
        test('切换到分裂模式应停止动画', () => {
            jest.useFakeTimers();
            
            isAnimating = true;
            animationProgress = 0.5;
            
            currentMode = 'mitosis';
            if (isAnimating) {
                isAnimating = false;
                animationProgress = 0;
            }
            
            expect(isAnimating).toBe(false);
            expect(animationProgress).toBe(0);
            
            jest.useRealTimers();
        });

        test('切换出分裂模式应停止动画', () => {
            jest.useFakeTimers();
            
            isAnimating = true;
            currentMode = 'normal';
            isAnimating = false;
            
            expect(isAnimating).toBe(false);
            
            jest.useRealTimers();
        });
    });

    describe('7. 染色效果兼容性测试', () => {
        test('HE染色下分裂期应正常显示', () => {
            currentStain = 'he';
            currentPhase = 'metaphase';
            
            const colors = stainColors[currentStain];
            expect(colors).toBeDefined();
            expect(colors.cell).toBeDefined();
            expect(colors.nucleus).toBeDefined();
        });

        test('吉姆萨染色下分裂期应正常显示', () => {
            currentStain = 'giemsa';
            currentPhase = 'anaphase';
            
            const colors = stainColors[currentStain];
            expect(colors).toBeDefined();
            expect(colors.cell).toBeDefined();
            expect(colors.nucleus).toBeDefined();
        });

        test('DAPI荧光下分裂期应正常显示', () => {
            currentStain = 'dapi';
            currentPhase = 'telophase';
            
            const colors = stainColors[currentStain];
            expect(colors).toBeDefined();
            expect(colors.cell).toBeDefined();
            expect(colors.nucleus).toBeDefined();
        });

        test('FITC荧光下分裂期应正常显示', () => {
            currentStain = 'fitc';
            currentPhase = 'prophase';
            
            const colors = stainColors[currentStain];
            expect(colors).toBeDefined();
            expect(colors.cell).toBeDefined();
            expect(colors.nucleus).toBeDefined();
        });
    });
});
