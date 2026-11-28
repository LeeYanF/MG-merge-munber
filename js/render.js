GameGlobal.canvas = wx.createCanvas();

const windowInfo = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();

export const DPR = windowInfo.pixelRatio || 2;
export const SCREEN_WIDTH = windowInfo.windowWidth || windowInfo.screenWidth || 375;
export const SCREEN_HEIGHT = windowInfo.windowHeight || windowInfo.screenHeight || 667;
export const SAFE_TOP = windowInfo.statusBarHeight || 20;

canvas.width = Math.floor(SCREEN_WIDTH * DPR);
canvas.height = Math.floor(SCREEN_HEIGHT * DPR);

export const ctx = canvas.getContext('2d');
ctx.scale(DPR, DPR);
