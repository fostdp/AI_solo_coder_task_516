const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!DOCTYPE html><html><body><canvas id="microscopeCanvas" width="500" height="500"></canvas><div id="focusScore"></div><div id="focusFill"></div><div id="focusText"></div><div id="rbcCount"></div><div id="wbcCount"></div><div id="pltCount"></div><div id="countResult"></div><div id="phaseDescription"></div></body></html>');

global.document = dom.window.document;
global.window = dom.window;
global.HTMLCanvasElement = dom.window.HTMLCanvasElement;

global.requestAnimationFrame = (callback) => {
    setTimeout(callback, 0);
};

global.cancelAnimationFrame = (id) => {
    clearTimeout(id);
};

global.alert = jest.fn();
