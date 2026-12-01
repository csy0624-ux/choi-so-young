import * as THREE from 'three';
import { DispatchStatus, TaxiModelType } from '../types/taxi';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat = false
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  } else {
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  texture.needsUpdate = true;
  return texture;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeat = false
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.anisotropy = maxAnisotropy;
  if (repeat) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  } else {
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
  }
  texture.needsUpdate = true;
  return texture;
}

function drawGeometricKakaoTMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  bgColor: string,
  fgColor: string,
  radius = 12
) {
  ctx.save();
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(x, y, size, size, radius);
  ctx.fill();

  const p = size * 0.18;
  const w = size - p * 2;
  const barH = w * 0.16;
  const gap = w * 0.12;
  const legW = w * 0.16;

  ctx.fillStyle = fgColor;
  // Top horizontal bar
  ctx.fillRect(x + p, y + p, w, barH);
  // Left L
  const row2Y = y + p + barH + gap;
  const leftW = w * 0.43;
  ctx.fillRect(x + p, row2Y, leftW, barH);
  ctx.fillRect(x + p + leftW - legW, row2Y, legW, w - barH - gap);
  // Right L
  const rightX = x + p + w - leftW;
  ctx.fillRect(rightX, row2Y, leftW, barH);
  ctx.fillRect(rightX, row2Y, legW, w - barH - gap);
  ctx.restore();
}

function drawRyanCharacter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Subtle drop shadow for depth
  ctx.shadowColor = 'rgba(0, 0, 0, 0.12)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  // Body
  ctx.fillStyle = '#D98526';
  ctx.beginPath();
  ctx.ellipse(0, 74, 48, 52, 0, Math.PI, Math.PI * 2);
  ctx.fill();

  // Waving arm
  ctx.save();
  ctx.translate(-46, 36);
  ctx.rotate(-0.55);
  ctx.fillStyle = '#D98526';
  ctx.beginPath();
  ctx.roundRect(-16, -42, 30, 56, 15);
  ctx.fill();
  ctx.restore();

  ctx.shadowColor = 'transparent';

  // Waving motion lines
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-84, 8, 16, Math.PI * 0.72, Math.PI * 1.25);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-94, 8, 27, Math.PI * 0.78, Math.PI * 1.22);
  ctx.stroke();

  // Ears
  ctx.fillStyle = '#D98526';
  ctx.beginPath();
  ctx.arc(-44, -44, 18, 0, Math.PI * 2);
  ctx.arc(44, -44, 18, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = '#E08E2B';
  ctx.beginPath();
  ctx.ellipse(0, 0, 62, 54, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle face outline
  ctx.strokeStyle = 'rgba(130, 68, 12, 0.25)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Thick straight eyebrows
  ctx.strokeStyle = '#191919';
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-36, -18);
  ctx.lineTo(-14, -18);
  ctx.moveTo(14, -18);
  ctx.lineTo(36, -18);
  ctx.stroke();

  // Eyes
  ctx.fillStyle = '#191919';
  ctx.beginPath();
  ctx.arc(-24, -4, 5.2, 0, Math.PI * 2);
  ctx.arc(24, -4, 5.2, 0, Math.PI * 2);
  ctx.fill();

  // White snout
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(-9, 15, 13, 11, 0, 0, Math.PI * 2);
  ctx.ellipse(9, 15, 13, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose
  ctx.fillStyle = '#191919';
  ctx.beginPath();
  ctx.ellipse(0, 8, 6.5, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function createSideLiveryTexture(
  variant: TaxiModelType,
  baseHex: string,
  maxAnisotropy: number,
  side: 'left' | 'right'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 2048, 1024);

  // UV layout: u = (z + halfLen) / (2 * halfLen), so canvas x=0 is REAR (-Z) and x=2048 is FRONT (+Z).
  // When viewing the +X ('left') flank from outside, +Z (front) is on screen LEFT and -Z (rear) is on screen RIGHT.
  // Therefore on 'left' (+X), only localized text/logos/characters flip horizontally around their anchor so they read forward!
  const flipLocalX = side === 'left';
  const drawAtAnchor = (ax: number, ay: number, fn: () => void) => {
    ctx.save();
    ctx.translate(ax, ay);
    if (flipLocalX) {
      ctx.scale(-1, 1);
    }
    fn();
    ctx.restore();
  };

  const isDarkPaint =
    baseHex.toLowerCase() === '#111318' || baseHex.toLowerCase() === '#192e4d';
  const isYellowPaint = baseHex.toLowerCase() === '#fee500';

  if (variant === 'black') {
    // Sleek sweeping champagne-gold waist stripe cleanly below door lockup
    const goldGrad = ctx.createLinearGradient(120, 480, 1850, 720);
    goldGrad.addColorStop(0, '#D4AF37');
    goldGrad.addColorStop(0.45, '#FCE89E');
    goldGrad.addColorStop(0.75, '#E5BE52');
    goldGrad.addColorStop(1, '#B38520');

    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.moveTo(110, 500);
    ctx.bezierCurveTo(640, 548, 1180, 640, 1790, 676);
    ctx.lineTo(1790, 712);
    ctx.bezierCurveTo(1180, 682, 640, 594, 110, 548);
    ctx.closePath();
    ctx.fill();

    // Subtle pinstripe highlight above waist band
    ctx.strokeStyle = 'rgba(255, 240, 175, 0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(110, 492);
    ctx.bezierCurveTo(640, 540, 1180, 632, 1790, 668);
    ctx.stroke();

    // Circular Golden Emblem ("모범") at B-pillar / front door junction
    drawAtAnchor(835, 608, () => {
      ctx.fillStyle = '#14171F';
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FCE89E';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = '#FCE89E';
      ctx.font = '900 24px "Noto Sans KR", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('모범', 0, 1);
    });

    // High-contrast "카카오T 블랙" + T monogram cleanly above the gold waist stripe
    const blackLabelColor = isDarkPaint ? '#FFFFFF' : '#14161C';
    drawAtAnchor(1245, 510, () => {
      ctx.save();
      ctx.shadowColor = isDarkPaint
        ? 'rgba(0, 0, 0, 0.75)'
        : 'rgba(255, 255, 255, 0.5)';
      ctx.shadowBlur = 10;

      drawGeometricKakaoTMark(
        ctx,
        -250,
        -42,
        82,
        '#FEE500',
        '#14171F',
        16
      );

      ctx.fillStyle = blackLabelColor;
      ctx.font = '900 78px "Outfit", "Noto Sans KR", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('카카오T 블랙', -150, 0);

      // Sleek champagne-gold BLACK sub-pill above the main wordmark
      ctx.fillStyle = '#FCE89E';
      ctx.beginPath();
      ctx.roundRect(-150, -82, 126, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#14171F';
      ctx.font = '900 20px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('BLACK', -87, -66);
      ctx.restore();
    });

    // Rear C-pillar "kakaoT" yellow signature badge
    drawAtAnchor(295, 368, () => {
      drawGeometricKakaoTMark(ctx, -104, -22, 44, '#FEE500', '#191919', 8);
      ctx.fillStyle = '#FEE500';
      ctx.font = '900 36px "Outfit", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('kakaoT', -48, 0);
    });
  } else if (variant === 'venti') {
    const stripeColor = isYellowPaint ? '#191919' : '#FEE500';
    const stripeAccent = isYellowPaint ? '#2F3442' : '#F4B400';

    // Reference Image 5: Twin vertical yellow Kakao T stripes running up the sliding door & quarter
    const gradV = ctx.createLinearGradient(0, 140, 0, 960);
    gradV.addColorStop(0, stripeColor);
    gradV.addColorStop(1, stripeAccent);
    ctx.fillStyle = gradV;
    ctx.fillRect(465, 165, 138, 790);
    ctx.fillRect(675, 165, 138, 790);

    // Waving Ryan peeking out from behind the rear vertical stripe (Image 5!)
    drawAtAnchor(610, 620, () => {
      drawRyanCharacter(ctx, 0, 0, 1.05);
    });

    // Crisp front-door "카카오 T" lockup (clean like Image 5)
    const textColor = isDarkPaint ? '#FFFFFF' : '#14161C';
    drawAtAnchor(1245, 620, () => {
      drawGeometricKakaoTMark(
        ctx,
        -220,
        -40,
        78,
        isDarkPaint ? '#FEE500' : '#1E213A',
        isDarkPaint ? '#191919' : '#FEE500',
        16
      );
      ctx.fillStyle = textColor;
      ctx.font = '900 80px "Outfit", "Noto Sans KR", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('카카오 T 벤티', -124, 2);
    });

    // Sliding door rail groove behind rear window
    ctx.strokeStyle = isDarkPaint
      ? 'rgba(255, 255, 255, 0.25)'
      : 'rgba(15, 23, 42, 0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(140, 448);
    ctx.lineTo(540, 448);
    ctx.stroke();
  } else {
    const stripeColor = isYellowPaint ? '#191919' : '#FEE500';
    const stripeAccent = isYellowPaint ? '#2F3442' : '#F4B400';

    // Reference Image 3: Twin bold diagonal Kakao T stripes sweeping from rocker across rear wheel onto C-pillar
    const grad1 = ctx.createLinearGradient(280, 140, 860, 940);
    grad1.addColorStop(0, stripeColor);
    grad1.addColorStop(1, stripeAccent);
    ctx.fillStyle = grad1;
    ctx.beginPath();
    ctx.moveTo(745, 955);
    ctx.lineTo(965, 955);
    ctx.lineTo(510, 145);
    ctx.lineTo(310, 145);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(465, 955);
    ctx.lineTo(630, 955);
    ctx.lineTo(228, 218);
    ctx.lineTo(92, 218);
    ctx.closePath();
    ctx.fill();

    // Waving Ryan character sitting seamlessly over the twin diagonal stripes (Image 3)
    drawAtAnchor(656, 650, () => {
      drawRyanCharacter(ctx, 0, 0, 1.15);
    });

    // Clean, bold "카카오 T" door typography matching Reference Image 3 (no cluttered sticker box)
    const textColor = isDarkPaint ? '#FFFFFF' : '#14161C';
    drawAtAnchor(1250, 622, () => {
      drawGeometricKakaoTMark(
        ctx,
        -196,
        -42,
        82,
        isDarkPaint ? '#FEE500' : '#1E213A',
        isDarkPaint ? '#191919' : '#FEE500',
        16
      );

      ctx.fillStyle = textColor;
      ctx.font = '900 84px "Outfit", "Noto Sans KR", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('카카오 T', -94, 2);
    });
  }

  // Automotive door shutlines & sculpted body crease highlights
  ctx.strokeStyle = isDarkPaint
    ? 'rgba(255, 255, 255, 0.24)'
    : 'rgba(15, 23, 42, 0.26)';
  ctx.lineWidth = 3.5;

  // Front door forward seam
  ctx.beginPath();
  ctx.moveTo(1480, 390);
  ctx.lineTo(1455, 935);
  ctx.stroke();

  // Center B-pillar door seam
  ctx.beginPath();
  ctx.moveTo(968, 390);
  ctx.lineTo(962, 935);
  ctx.stroke();

  // Rear door wheel-arch seam
  ctx.beginPath();
  ctx.moveTo(510, 410);
  ctx.quadraticCurveTo(495, 620, 575, 745);
  ctx.stroke();

  // Fuel filler cap
  ctx.beginPath();
  ctx.arc(325, 550, 32, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp upper shoulder highlight & lower rocker shadow line
  ctx.strokeStyle = isDarkPaint
    ? 'rgba(255, 255, 255, 0.16)'
    : 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(220, 430);
  ctx.lineTo(1760, 452);
  ctx.stroke();

  ctx.strokeStyle = isDarkPaint
    ? 'rgba(255, 255, 255, 0.14)'
    : 'rgba(15, 23, 42, 0.16)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(450, 862);
  ctx.lineTo(1540, 862);
  ctx.stroke();

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createRoofSignTexture(
  variant: TaxiModelType,
  status: DispatchStatus,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const isVenti = variant === 'venti';
  const isBlack = variant === 'black';
  const isDarkCap = isVenti || isBlack;
  const bgGrad = ctx.createRadialGradient(512, 256, 40, 512, 256, 540);
  if (isDarkCap) {
    bgGrad.addColorStop(0, '#272C3A');
    bgGrad.addColorStop(1, '#12151E');
  } else {
    bgGrad.addColorStop(0, '#FFF88A');
    bgGrad.addColorStop(0.65, '#FEE500');
    bgGrad.addColorStop(1, '#E6C200');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = isBlack ? '#FCE89E' : isVenti ? '#FEE500' : '#C9A900';
  ctx.lineWidth = 18;
  ctx.strokeRect(10, 10, 1004, 492);

  // Left: Dynamic Roof LED Status ("빈차" / "배차중" / "예약")
  let statusText = '빈차';
  let statusColor = '#10B981';
  if (status === 'searching') {
    statusText = '배차';
    statusColor = '#F59E0B';
  } else if (status === 'dispatched' || status === 'arrived') {
    statusText = '예약';
    statusColor = '#EF4444';
  }

  ctx.fillStyle = '#0B0E16';
  ctx.beginPath();
  ctx.roundRect(48, 66, 390, 380, 36);
  ctx.fill();

  ctx.strokeStyle = statusColor;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.save();
  ctx.shadowColor = statusColor;
  ctx.shadowBlur = 24;
  ctx.fillStyle = statusColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 164px "Noto Sans KR", sans-serif';
  ctx.fillText(statusText, 243, 260);
  ctx.restore();

  // Right: Crisp Kakao T / VENTI / BLACK brand lockup
  ctx.fillStyle = isBlack ? '#FCE89E' : isVenti ? '#FEE500' : '#14161D';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = isDarkCap
    ? '900 144px "Outfit", sans-serif'
    : '900 132px "Outfit", sans-serif';
  const label = isBlack ? 'BLACK' : isVenti ? 'VENTI' : 'kakaoT';
  ctx.fillText(label, 718, 258);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createRoofSideLogoTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1E213A';
  ctx.fillRect(0, 0, 512, 512);
  drawGeometricKakaoTMark(ctx, 24, 24, 464, '#1E213A', '#FEE500', 36);

  return configureColorTexture(canvas, maxAnisotropy);
}

/**
 * High-DPI 1024x256 Korean Commercial License Plate Texture
 */
export function createLicensePlateTexture(
  variant: TaxiModelType,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const isBlack = variant === 'black';
  const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
  if (isBlack) {
    bgGrad.addColorStop(0, '#FFE82A');
    bgGrad.addColorStop(1, '#EAB308');
  } else {
    bgGrad.addColorStop(0, '#FFD833');
    bgGrad.addColorStop(0.55, '#F5B800');
    bgGrad.addColorStop(1, '#DC9F00');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 1024, 256);

  // Outer & inner embossed bezel frame
  ctx.strokeStyle = '#16181D';
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, 1004, 236);

  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 976, 208);

  if (isBlack) {
    // Reference Image 1 signature yellow "T kakaoT" front plate on Black edition!
    drawGeometricKakaoTMark(ctx, 116, 62, 132, '#14171F', '#FEE500', 22);
    ctx.fillStyle = '#14171F';
    ctx.font = '900 132px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('kakaoT', 284, 134);
  } else {
    // Modern KOR blue strip on left
    ctx.fillStyle = '#1E40AF';
    ctx.fillRect(18, 18, 86, 220);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 28px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KOR', 61, 188);

    // Silver hex mounting bolts
    ctx.fillStyle = '#475569';
    [180, 844].forEach((bx) => {
      ctx.beginPath();
      ctx.arc(bx, 48, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(bx - 2, 46, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
    });

    // Crisp Korean & Tabular Numeral Plate Characters
    ctx.fillStyle = '#11141B';
    ctx.font = '900 112px "Outfit", "Noto Sans KR", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const plateNumber =
      variant === 'standard' ? '서울 31바 4820' : '서울 34아 8290';
    ctx.fillText(plateNumber, 550, 138);
  }

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createHoneycombGrilleTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090B10';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#3B4457';
  ctx.lineWidth = 3.5;
  const stepX = 24;
  const stepY = 18;
  for (let row = 0; row < 16; row++) {
    for (let col = 0; col < 24; col++) {
      const cx = col * stepX + (row % 2 === 0 ? 0 : stepX / 2);
      const cy = row * stepY;
      ctx.beginPath();
      ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createHeadlightInternalTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0C1018';
  ctx.fillRect(0, 0, 512, 256);

  // Triple LED cube projectors
  [120, 240, 360].forEach((cx) => {
    const rad = ctx.createRadialGradient(cx, 112, 8, cx, 112, 46);
    rad.addColorStop(0, '#FFFFFF');
    rad.addColorStop(0.45, '#E0F2FE');
    rad.addColorStop(0.75, '#334155');
    rad.addColorStop(1, '#0F172A');
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(cx, 112, 46, 0, Math.PI * 2);
    ctx.fill();
  });

  // Sharp Heartbeat Z-DRL strip
  ctx.strokeStyle = '#FFFFFF';
  ctx.shadowColor = '#BAE6FD';
  ctx.shadowBlur = 16;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(32, 202);
  ctx.lineTo(350, 202);
  ctx.lineTo(415, 148);
  ctx.lineTo(475, 148);
  ctx.stroke();

  return configureColorTexture(canvas, maxAnisotropy);
}

/**
 * Realistic Dot-Matrix Korean Taxi Windshield LED Meter ("빈 차 / 배차중 / 예 약")
 */
export function createWindshieldLedTexture(
  status: DispatchStatus,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#06070A';
  ctx.fillRect(0, 0, 512, 192);

  // Subtle unlit LED pixel matrix grid
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  for (let y = 10; y < 182; y += 8) {
    for (let x = 10; x < 502; x += 8) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.strokeStyle = '#2A3142';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 504, 184);

  let text = '빈   차';
  let color = '#10B981';
  if (status === 'searching') {
    text = '배 차 중';
    color = '#FEE500';
  } else if (status === 'dispatched' || status === 'arrived') {
    text = '예   약';
    color = '#FF9500';
  }

  ctx.shadowColor = color;
  ctx.shadowBlur = 22;
  ctx.fillStyle = color;
  ctx.font = '900 96px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 100);

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createDashboardNavTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#141923';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#242E42';
  ctx.lineWidth = 2;
  for (let x = 0; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  for (let y = 0; y < 256; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#FEE500';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(76, 196);
  ctx.lineTo(186, 196);
  ctx.lineTo(240, 112);
  ctx.lineTo(418, 72);
  ctx.stroke();

  ctx.fillStyle = '#10B981';
  ctx.beginPath();
  ctx.arc(76, 196, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#F43F5E';
  ctx.beginPath();
  ctx.arc(418, 72, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(17, 24, 39, 0.92)';
  ctx.fillRect(16, 16, 274, 52);
  ctx.fillStyle = '#FEE500';
  ctx.font = '800 22px "Outfit", "Noto Sans KR", sans-serif';
  ctx.fillText('강남역 → 판교역 · 14 MIN', 28, 49);

  return configureColorTexture(canvas, maxAnisotropy);
}

/**
 * Linear Bump Map for Tire Tread Blocks
 */
export function createTireTreadBumpTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);

  // Circumferential grooves
  ctx.fillStyle = '#202020';
  [165, 225, 287, 347].forEach((x) => {
    ctx.fillRect(x, 0, 12, 512);
  });

  // Diagonal tread sipes
  ctx.strokeStyle = '#282828';
  ctx.lineWidth = 8;
  for (let y = -64; y < 576; y += 32) {
    ctx.beginPath();
    ctx.moveTo(100, y);
    ctx.lineTo(210, y + 22);
    ctx.moveTo(412, y);
    ctx.lineTo(302, y + 22);
    ctx.stroke();
  }

  return configureDataTexture(canvas, maxAnisotropy, true);
}

/**
 * Architectural Automotive Studio Turntable Plinth Texture (2048x2048)
 */
export function createTurntableFloorTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d')!;

  const cx = 1024;
  const cy = 1024;
  const bg = ctx.createRadialGradient(cx, cy, 120, cx, cy, 1020);
  bg.addColorStop(0, '#222634');
  bg.addColorStop(0.65, '#171A24');
  bg.addColorStop(1, '#101219');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 2048, 2048);

  // Concentric technical rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 3;
  [480, 740, 920].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Degree tick marks around outer perimeter
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const r1 = isMajor ? 878 : 898;
    const r2 = 918;
    ctx.strokeStyle = isMajor
      ? 'rgba(254, 229, 0, 0.65)'
      : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = isMajor ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.lineTo(cx + Math.cos(rad) * r2, cy + Math.sin(rad) * r2);
    ctx.stroke();
  }

  // Crisp Floor Typography at front & rear rim
  ctx.save();
  ctx.fillStyle = 'rgba(254, 229, 0, 0.85)';
  ctx.font = '800 44px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KAKAO T  ·  MOBILITY SHOWCASE', cx, cy + 810);
  ctx.restore();

  return configureColorTexture(canvas, maxAnisotropy);
}

export function createAsphaltRoadTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1B1E26';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197) % 512;
    const lum = 24 + (i % 22);
    ctx.fillStyle = `rgb(${lum}, ${lum + 2}, ${lum + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.fillStyle = 'rgba(254, 229, 0, 0.72)';
  ctx.fillRect(250, 24, 12, 180);
  ctx.fillRect(250, 280, 12, 180);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.fillRect(42, 0, 8, 512);
  ctx.fillRect(462, 0, 8, 512);

  const tex = configureColorTexture(canvas, maxAnisotropy, true);
  tex.repeat.set(1, 14);
  return tex;
}

export function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 126);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
  grad.addColorStop(0.5, 'rgba(0, 0, 0, 0.5)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBuildingFacadeTexture(
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#151923';
  ctx.fillRect(0, 0, 256, 512);

  for (let row = 16; row < 496; row += 28) {
    for (let col = 16; col < 240; col += 32) {
      const hash = (row * 17 + col * 31) % 11;
      if (hash < 4) {
        ctx.fillStyle =
          hash === 0 ? 'rgba(254, 229, 0, 0.55)' : 'rgba(148, 197, 255, 0.42)';
      } else {
        ctx.fillStyle = 'rgba(30, 36, 52, 0.75)';
      }
      ctx.fillRect(col, row, 20, 14);
    }
  }

  return configureColorTexture(canvas, maxAnisotropy, true);
}
