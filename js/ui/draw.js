import { getDotStyle } from '../levels.js';

export function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function fillRoundRect(ctx, x, y, w, h, r, fillStyle) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

export function strokeRoundRect(ctx, x, y, w, h, r, strokeStyle, lineWidth = 2) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

/**
 * 可爱立体卡片（带底部厚边与描边）
 */
export function drawCard3D(ctx, x, y, w, h, r, bgColor, lipColor, borderColor = null) {
  fillRoundRect(ctx, x, y + 4, w, h, r, lipColor);
  fillRoundRect(ctx, x, y, w, h, r, bgColor);
  if (borderColor) {
    strokeRoundRect(ctx, x, y, w, h, r, borderColor, 1.5);
  }
}

/**
 * 可爱风粉彩渐变背景 + 软萌云朵与星点
 */
export function drawCuteBackground(ctx, width, height, tick) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#FFEFE6');
  grad.addColorStop(0.5, '#FFF8EE');
  grad.addColorStop(1, '#E6F7F2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  // 柔和装饰波点
  const dots = [
    [0.12, 0.14, 18, 'rgba(255, 193, 179, 0.25)'],
    [0.88, 0.18, 24, 'rgba(178, 235, 220, 0.30)'],
    [0.15, 0.84, 22, 'rgba(255, 224, 163, 0.30)'],
    [0.86, 0.88, 28, 'rgba(255, 193, 179, 0.24)'],
    [0.52, 0.94, 14, 'rgba(178, 235, 220, 0.30)'],
  ];
  for (let i = 0; i < dots.length; i++) {
    const [rx, ry, r, color] = dots[i];
    const dy = Math.sin(tick * 0.4 + i) * 4;
    ctx.beginPath();
    ctx.arc(width * rx, height * ry + dy, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  // 顶部与底部的软萌云朵
  drawSoftCloud(ctx, ((tick * 8) % (width + 140)) - 70, height * 0.11, 1.0, 'rgba(255,255,255,0.65)');
  drawSoftCloud(ctx, width - ((tick * 5) % (width + 160)) + 60, height * 0.89, 1.15, 'rgba(255,255,255,0.6)');

  // 闪烁小星星
  const stars = [
    [0.24, 0.22, 5, '#FFCC80'],
    [0.78, 0.24, 4, '#FFAB91'],
    [0.22, 0.90, 5, '#80CBC4'],
    [0.76, 0.92, 4.5, '#FFD54F'],
  ];
  for (let i = 0; i < stars.length; i++) {
    const [rx, ry, size, color] = stars[i];
    const pulse = 0.6 + 0.4 * Math.sin(tick * 1.4 + i * 1.7);
    drawSparkle(ctx, width * rx, height * ry, size * pulse, color);
  }
  ctx.restore();
}

function drawSoftCloud(ctx, cx, cy, scale, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.arc(18, -4, 22, 0, Math.PI * 2);
  ctx.arc(38, 0, 17, 0, Math.PI * 2);
  ctx.arc(19, 8, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSparkle(ctx, cx, cy, r, color) {
  if (r <= 0.5) return;
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx, cy, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy + r);
  ctx.quadraticCurveTo(cx, cy, cx - r, cy);
  ctx.quadraticCurveTo(cx, cy, cx, cy - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawStarIcon(ctx, cx, cy, r, color = '#FFB300') {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const outerAngle = -Math.PI / 2 + (i * Math.PI * 2) / 5;
    const innerAngle = outerAngle + Math.PI / 5;
    const ox = cx + Math.cos(outerAngle) * r;
    const oy = cy + Math.sin(outerAngle) * r;
    const ix = cx + Math.cos(innerAngle) * (r * 0.46);
    const iy = cy + Math.sin(innerAngle) * (r * 0.46);
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
    ctx.lineTo(ix, iy);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制糖果风彩色数字圆片（支持 5 连飞行棋子炫酷翅膀与光环）
 */
export function drawDot(ctx, cx, cy, radius, num, scale = 1, alpha = 1, isFlying = false, pulse = 0) {
  if (scale <= 0.01 || alpha <= 0.01) return;
  const style = getDotStyle(num);
  const r = radius * scale;

  ctx.save();
  ctx.globalAlpha = alpha;

  // 若为飞行棋子，绘制外发光环、扇动翅膀与金色小光环
  if (isFlying) {
    const flap = Math.sin(pulse * 2.4) * (r * 0.14);
    const auraR = r * (1.22 + Math.sin(pulse * 2) * 0.06);

    // 天蓝色外发光光晕
    ctx.beginPath();
    ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(129, 212, 250, 0.34)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 213, 79, 0.75)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 双层可爱羽毛翅膀
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#64B5F6';
    ctx.lineWidth = 1.6;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + dir * r * 0.68, cy - r * 0.15);
      ctx.quadraticCurveTo(cx + dir * r * 1.65, cy - r * 1.05 + flap, cx + dir * r * 1.52, cy - r * 0.08 + flap * 0.6);
      ctx.quadraticCurveTo(cx + dir * r * 1.45, cy + r * 0.25 + flap * 0.4, cx + dir * r * 1.15, cy + r * 0.22);
      ctx.quadraticCurveTo(cx + dir * r * 1.22, cy + r * 0.52, cx + dir * r * 0.68, cy + r * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 羽毛闪烁高光纹理
      const shimmer = 0.45 + 0.55 * Math.sin(pulse * 4.2 + (dir > 0 ? 1.2 : 0));
      ctx.save();
      ctx.globalAlpha = alpha * shimmer;
      ctx.strokeStyle = '#E1F5FE';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + dir * r * 0.85, cy - r * 0.08);
      ctx.quadraticCurveTo(cx + dir * r * 1.32, cy - r * 0.55 + flap * 0.7, cx + dir * r * 1.4, cy - r * 0.1 + flap * 0.5);
      ctx.stroke();
      ctx.restore();

      // 翅膀羽尖闪烁小星光
      const sp1 = Math.max(0, Math.sin(pulse * 3.6 + (dir > 0 ? 0.5 : 2.1)));
      const sp2 = Math.max(0, Math.sin(pulse * 4.8 + (dir > 0 ? 2.4 : 0.8)));
      drawSparkle(ctx, cx + dir * r * 1.52, cy - r * 0.42 + flap * 0.7, r * 0.22 * sp1, '#FFE082');
      drawSparkle(ctx, cx + dir * r * 1.28, cy + r * 0.34 + flap * 0.3, r * 0.17 * sp2, '#FFFFFF');
    }

    // 顶部金色小天使光环
    ctx.beginPath();
    ctx.ellipse(cx, cy - r * 1.15, r * 0.45, r * 0.14, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFD54F';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // 主体圆形
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = style.fill;
  ctx.fill();

  // 顶部高光弧
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.82, -Math.PI * 0.82, -Math.PI * 0.22);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = Math.max(1.8, r * 0.11);
  ctx.lineCap = 'round';
  ctx.stroke();

  // 居中白色粗体数字
  const fontSize = num >= 10 ? Math.round(r * 0.92) : Math.round(r * 1.12);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(num), cx, cy + 1 * scale);

  ctx.restore();
}

/**
 * 除移模式下的可移除视觉提示（虚线红圈 + 右上角红色 × 角标）
 */
export function drawDeleteBadge(ctx, cx, cy, radius, pulse = 0) {
  const r = radius * 1.14;
  ctx.save();
  // 珊瑚红虚线瞄准圈
  ctx.setLineDash([4, 3]);
  ctx.lineDashOffset = -pulse * 4;
  ctx.strokeStyle = '#EF5350';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // 右上角 × 徽章
  const bx = cx + radius * 0.76;
  const by = cy - radius * 0.76;
  const br = Math.max(6.5, radius * 0.36);
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, Math.PI * 2);
  ctx.fillStyle = '#EF5350';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const cr = br * 0.42;
  ctx.beginPath();
  ctx.moveTo(bx - cr, by - cr);
  ctx.lineTo(bx + cr, by + cr);
  ctx.moveTo(bx + cr, by - cr);
  ctx.lineTo(bx - cr, by + cr);
  ctx.stroke();
  ctx.restore();
}

/**
 * 绘制选中角标框（适配浅色可爱棋盘，使用高对比珊瑚橙描边）
 */
export function drawSelectionFrame(ctx, x, y, size, pulse = 0) {
  const pad = 2.5 + Math.sin(pulse) * 1.5;
  const fx = x + pad;
  const fy = y + pad;
  const fw = size - pad * 2;
  const fh = size - pad * 2;
  const len = fw * 0.26;

  ctx.save();
  fillRoundRect(ctx, fx, fy, fw, fh, 8, 'rgba(255, 138, 101, 0.18)');

  ctx.strokeStyle = '#FF7043';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 左上角
  ctx.beginPath();
  ctx.moveTo(fx, fy + len);
  ctx.lineTo(fx, fy + 5);
  ctx.quadraticCurveTo(fx, fy, fx + 5, fy);
  ctx.lineTo(fx + len, fy);
  ctx.stroke();

  // 右上角
  ctx.beginPath();
  ctx.moveTo(fx + fw - len, fy);
  ctx.lineTo(fx + fw - 5, fy);
  ctx.quadraticCurveTo(fx + fw, fy, fx + fw, fy + 5);
  ctx.lineTo(fx + fw, fy + len);
  ctx.stroke();

  // 右下角
  ctx.beginPath();
  ctx.moveTo(fx + fw, fy + fh - len);
  ctx.lineTo(fx + fw, fy + fh - 5);
  ctx.quadraticCurveTo(fx + fw, fy + fh, fx + fw - 5, fy + fh);
  ctx.lineTo(fx + fw - len, fy + fh);
  ctx.stroke();

  // 左下角
  ctx.beginPath();
  ctx.moveTo(fx + len, fy + fh);
  ctx.lineTo(fx + 5, fy + fh);
  ctx.quadraticCurveTo(fx, fy + fh, fx, fy + fh - 5);
  ctx.lineTo(fx, fy + fh - len);
  ctx.stroke();

  ctx.restore();
}

/**
 * 绘制教程小手图标
 */
export function drawTutorialHand(ctx, x, y, bob = 0) {
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#5D4037';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -18);
  ctx.arc(4, -18, 4, Math.PI, 0, false);
  ctx.lineTo(8, -4);
  ctx.lineTo(14, -7);
  ctx.arc(17, -4, 3.5, -Math.PI * 0.7, Math.PI * 0.2, false);
  ctx.lineTo(22, 4);
  ctx.quadraticCurveTo(22, 16, 12, 18);
  ctx.lineTo(2, 18);
  ctx.quadraticCurveTo(-8, 16, -8, 6);
  ctx.lineTo(-8, 2);
  ctx.quadraticCurveTo(-8, -2, -4, -2);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawLockBadge(ctx, cx, cy, r = 10) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#FFE0B2';
  ctx.fill();
  ctx.strokeStyle = '#EF6C00';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.58, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.4, cy - r * 0.4);
  ctx.lineTo(cx + r * 0.4, cy + r * 0.4);
  ctx.stroke();
  ctx.restore();
}

export function drawTrashIcon(ctx, cx, cy, color = '#FFFFFF') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 5);
  ctx.lineTo(cx + 8, cy - 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 3, cy - 5);
  ctx.lineTo(cx - 3, cy - 8);
  ctx.lineTo(cx + 3, cy - 8);
  ctx.lineTo(cx + 3, cy - 5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy - 4);
  ctx.lineTo(cx - 4.5, cy + 7);
  ctx.lineTo(cx + 4.5, cy + 7);
  ctx.lineTo(cx + 6, cy - 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 2, cy - 1);
  ctx.lineTo(cx - 1.5, cy + 4);
  ctx.moveTo(cx + 2, cy - 1);
  ctx.lineTo(cx + 1.5, cy + 4);
  ctx.stroke();
  ctx.restore();
}

export function drawStopwatchIcon(ctx, cx, cy, color = '#FFFFFF') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy + 1, 7.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 3, cy - 8);
  ctx.lineTo(cx + 3, cy - 8);
  ctx.moveTo(cx, cy - 8);
  ctx.lineTo(cx, cy - 6.5);
  ctx.moveTo(cx, cy + 1);
  ctx.lineTo(cx, cy - 2.5);
  ctx.moveTo(cx, cy + 1);
  ctx.lineTo(cx + 3, cy + 3);
  ctx.stroke();
  ctx.restore();
}

export function drawUndoIcon(ctx, cx, cy, color = '#FFFFFF') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(cx + 1, cy + 1.5, 6.5, -Math.PI * 0.9, Math.PI * 0.45, false);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 5.5, cy - 4);
  ctx.lineTo(cx - 5.5, cy + 1);
  ctx.lineTo(cx - 0.5, cy + 1);
  ctx.stroke();
  ctx.restore();
}

export function drawSoundIcon(ctx, cx, cy, muted = false, color = '#6D4C41') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 喇叭主体
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 3);
  ctx.lineTo(cx - 3.5, cy - 3);
  ctx.lineTo(cx + 1.5, cy - 7);
  ctx.lineTo(cx + 1.5, cy + 7);
  ctx.lineTo(cx - 3.5, cy + 3);
  ctx.lineTo(cx - 7, cy + 3);
  ctx.closePath();
  ctx.fill();

  if (muted) {
    // 静音斜杠
    ctx.strokeStyle = '#EF5350';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy - 4);
    ctx.lineTo(cx + 9, cy + 4);
    ctx.moveTo(cx + 9, cy - 4);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.stroke();
  } else {
    // 声波弧线
    ctx.beginPath();
    ctx.arc(cx + 2, cy, 4.5, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 2, cy, 7.8, -Math.PI * 0.35, Math.PI * 0.35);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 绘制冰冻数字的半透明斜角冰块覆盖层（参考破冰关卡样式）
 */
export function drawIceCover(ctx, x, y, size) {
  const pad = 2.5;
  const ix = x + pad;
  const iy = y + pad;
  const iw = size - pad * 2;
  const ih = size - pad * 2;
  const r = 7;

  const leftTopY = iy + ih * 0.44;
  const rightTopY = iy + ih * 0.24;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ix, leftTopY + r);
  ctx.quadraticCurveTo(ix, leftTopY, ix + r, leftTopY - 2);
  ctx.lineTo(ix + iw - r, rightTopY + 1);
  ctx.quadraticCurveTo(ix + iw, rightTopY, ix + iw, rightTopY + r);
  ctx.lineTo(ix + iw, iy + ih - r);
  ctx.quadraticCurveTo(ix + iw, iy + ih, ix + iw - r, iy + ih);
  ctx.lineTo(ix + r, iy + ih);
  ctx.quadraticCurveTo(ix, iy + ih, ix, iy + ih - r);
  ctx.closePath();

  const grad = ctx.createLinearGradient(ix, rightTopY, ix, iy + ih);
  grad.addColorStop(0, 'rgba(225, 245, 254, 0.78)');
  grad.addColorStop(0.55, 'rgba(179, 229, 252, 0.68)');
  grad.addColorStop(1, 'rgba(129, 212, 250, 0.80)');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(144, 202, 249, 0.95)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 冰面高光斜线
  ctx.beginPath();
  ctx.moveTo(ix + iw * 0.18, iy + ih * 0.88);
  ctx.lineTo(ix + iw * 0.56, iy + ih * 0.38);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
}

/**
 * 绘制目标栏中的迷你冰块图标
 */
export function drawIceIcon(ctx, x, y, w, h) {
  ctx.save();
  const leftTopY = y + h * 0.35;
  const rightTopY = y + h * 0.12;
  ctx.beginPath();
  ctx.moveTo(x, leftTopY + 2);
  ctx.lineTo(x + w, rightTopY);
  ctx.lineTo(x + w, y + h - 2);
  ctx.quadraticCurveTo(x + w, y + h, x + w - 2, y + h);
  ctx.lineTo(x + 2, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - 2);
  ctx.closePath();

  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, '#E1F5FE');
  grad.addColorStop(1, '#81D4FA');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#64B5F6';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

/**
 * 绘制不可通行障碍石块格（BLOCKED_CELL）
 */
export function drawBlockedCell(ctx, x, y, size) {
  const pad = 3.5;
  const bx = x + pad;
  const by = y + pad;
  const bw = size - pad * 2;
  const bh = size - pad * 2;

  ctx.save();
  drawCard3D(ctx, bx, by, bw, bh, 9, '#8D6E63', '#5D4037', '#A1887F');

  // 石块纹理斜线
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + bw * 0.25, by + bh * 0.25);
  ctx.lineTo(bx + bw * 0.75, by + bh * 0.75);
  ctx.moveTo(bx + bw * 0.75, by + bh * 0.25);
  ctx.lineTo(bx + bw * 0.25, by + bh * 0.75);
  ctx.stroke();
  ctx.restore();
}
