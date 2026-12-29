// 寫實日式炭火烤網、備長炭呼吸光影、食材梅納熟度與醬料塗層渲染引擎
import { INGREDIENTS_BY_ID, SEASONINGS_BY_ID, getDonenessInfo } from './config.js';

// Deterministic pseudo-random helper for consistent spice speckle placement per meat instance
function seededRand(seed) {
  let x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export class GrillRenderer {
  constructor(assets) {
    this.assets = assets;
    this.layout = {
      width: 800,
      height: 520,
      isPortrait: false,
      grill: { x: 340, y: 260, r: 190 },
      plate: { x: 640, y: 225, w: 210, h: 144 },
      bowl:  { x: 640, y: 410, r: 44 },
    };

    // Reusable scratch canvas for crisp alpha-clipped sauce glaze & seasoning speckles
    this.scratch = document.createElement('canvas');
    this.scratch.width = 280;
    this.scratch.height = 280;
    this.sctx = this.scratch.getContext('2d');
  }

  computeLayout(width, height) {
    const isPortrait = width < height * 1.02;
    this.layout.width = width;
    this.layout.height = height;
    this.layout.isPortrait = isPortrait;

    if (isPortrait) {
      // Mobile portrait layout: big thumb-friendly charcoal grill centered above,
      // serving plate + Serve button bottom-left, tasting/discard bowl bottom-right (overlap-proof!)
      const grillR = Math.min(width * 0.42, height * 0.315);
      const grillX = width * 0.5;
      const grillY = Math.max(grillR + 12, height * 0.345);

      const grillBottom = grillY + grillR;
      const availBelow = Math.max(96, height - grillBottom);
      const serveSpace = 44;
      const plateMaxH = Math.max(66, (availBelow - serveSpace - 10) * 0.88);
      const plateW = Math.min(width * 0.52, plateMaxH / 0.66, 208);
      const plateH = plateW * 0.66;
      const plateY = grillBottom + (availBelow - serveSpace) * 0.52;
      const plateX = Math.max(plateW * 0.54, width * 0.36);

      const bowlR = Math.min(36, Math.max(28, plateH * 0.34));
      const bowlX = Math.min(width - bowlR - 14, Math.max(plateX + plateW * 0.5 + bowlR + 14, width * 0.81));

      this.layout.grill = { x: grillX, y: grillY, r: grillR };
      this.layout.plate = { x: plateX, y: plateY, w: plateW, h: plateH };
      this.layout.bowl = { x: bowlX, y: plateY, r: bowlR };
    } else {
      // Desktop / tablet landscape layout: big grill left-center, ceramic plate & bowl on right
      const grillR = Math.min(height * 0.44, width * 0.285);
      const grillX = Math.max(grillR + 28, width * 0.40);
      const grillY = height * 0.50;

      const rightCenterX = grillX + grillR + (width - (grillX + grillR)) * 0.50;
      const rightAvailW = width - (grillX + grillR) - 24;
      const plateW = Math.min(rightAvailW * 0.92, Math.max(190, grillR * 1.18), 280);
      const plateH = plateW * 0.68;
      const plateY = height * 0.38;

      const bowlR = Math.min(46, Math.max(34, grillR * 0.21));
      const bowlY = Math.min(height - bowlR - 20, plateY + plateH * 0.5 + bowlR + 48);

      this.layout.grill = { x: grillX, y: grillY, r: grillR };
      this.layout.plate = { x: rightCenterX, y: plateY, w: plateW, h: plateH };
      this.layout.bowl = { x: rightCenterX, y: bowlY, r: bowlR };
    }

    return this.layout;
  }

  // Normalized heat multiplier at (x, y): center = 1.05 (strong fire), outer rim = 0.32 (warm holding zone)
  getHeatAt(x, y) {
    const { grill } = this.layout;
    const dx = x - grill.x;
    const dy = y - grill.y;
    const dist = Math.hypot(dx, dy);
    const usableR = grill.r * 0.88;
    if (dist > usableR) return 0;
    const ratio = dist / usableR;
    // Center strong Binchotan coals (0..0.55) -> smooth falloff to gentle edge warming ring
    if (ratio < 0.48) return 1.05 - ratio * 0.18;
    return Math.max(0.28, 0.96 - (ratio - 0.48) * 1.32);
  }

  isInsideGrill(x, y, margin = 0.86) {
    const { grill } = this.layout;
    return Math.hypot(x - grill.x, y - grill.y) <= grill.r * margin;
  }

  isInsidePlate(x, y, pad = 16) {
    const { plate } = this.layout;
    return (
      Math.abs(x - plate.x) <= plate.w * 0.5 + pad &&
      Math.abs(y - plate.y) <= plate.h * 0.5 + pad
    );
  }

  isInsideBowl(x, y, pad = 14) {
    const { bowl } = this.layout;
    return Math.hypot(x - bowl.x, y - bowl.y) <= bowl.r + pad;
  }

  render(ctx, state, particles, time) {
    const { width, height, grill, plate, bowl } = this.layout;
    ctx.clearRect(0, 0, width, height);

    // 1. Photorealistic Japanese dark wood tabletop
    this._drawWoodBackground(ctx, width, height, grill);

    // 2. Shichirin Cast-Iron Pit & Glowing Binchotan Charcoal Bed
    this._drawCharcoalPit(ctx, grill, time);

    // 3. Rising coal sparks underneath the iron grate
    particles.renderUnderSmoke(ctx);

    // 4. Stainless Steel Yakiniku Iron Grate
    this._drawIronGrate(ctx, grill, time);

    // 5. Realistic Japanese Ceramic Serving Plate & Tasting/Discard Bowl
    this._drawServingPlate(ctx, plate, state, time);
    this._drawTastingBowl(ctx, bowl, state, time);

    // 6. Plated meats (resting neatly on ceramic dish)
    for (const item of state.plateItems) {
      if (state.draggingItem && state.draggingItem.uid === item.uid) continue;
      this._drawMeatItem(ctx, item, false, state.showDonenessHint, time, false);
    }

    // 7. Meats sizzling on the grill
    for (const item of state.grillItems) {
      if (state.draggingItem && state.draggingItem.uid === item.uid) continue;
      this._drawMeatItem(ctx, item, true, state.showDonenessHint, time, false);
    }

    // 8. Sizzling oil bubbles & seasoning splashes
    particles.renderMeatFX(ctx);

    // 9. Currently dragged meat (rendered lifted above everything with dynamic shadow)
    if (state.draggingItem) {
      this._drawMeatItem(ctx, state.draggingItem, false, state.showDonenessHint, time, true);
    }

    // 10. Translucent grill smoke & floating Flash-style feedback popups
    particles.renderOverSmoke(ctx);

    // 11. Active tool pointer indicator (desktop hover or active touch brush stroke)
    if (state.pointer && state.pointer.visible) {
      this._drawToolCursor(ctx, state);
    }
  }

  _drawWoodBackground(ctx, w, h, grill) {
    if (this.assets.woodImg) {
      const img = this.assets.woodImg;
      const scale = Math.max(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (w - dw) * 0.5, (h - dh) * 0.5, dw, dh);
    } else {
      ctx.fillStyle = '#261810';
      ctx.fillRect(0, 0, w, h);
    }

    // Moody warm Japanese izakaya table vignette
    const vig = ctx.createRadialGradient(grill.x, grill.y, grill.r * 0.5, grill.x, grill.y, Math.max(w, h) * 0.85);
    vig.addColorStop(0, 'rgba(255, 120, 40, 0.09)');
    vig.addColorStop(0.45, 'rgba(18, 10, 5, 0.14)');
    vig.addColorStop(1, 'rgba(8, 4, 2, 0.58)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  }

  _drawCharcoalPit(ctx, grill, time) {
    const { x, y, r } = grill;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.3) * 0.7 + Math.sin(time * 5.1) * 0.15;

    ctx.save();
    // Deep recessed outer drop shadow of the cast-iron shichirin grill
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = 26;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = '#14110f';
    ctx.beginPath();
    ctx.arc(x, y, r * 1.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clip photorealistic glowing Binchotan charcoal bed to circular grill rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r * 1.015, 0, Math.PI * 2);
    ctx.clip();

    if (this.assets.charcoalImg) {
      const size = r * 2.08;
      ctx.drawImage(this.assets.charcoalImg, x - size * 0.5, y - size * 0.5, size, size);
    }

    // Breathing molten ember heat glow in center (additive screen blend)
    ctx.globalCompositeOperation = 'screen';
    const emberGrad = ctx.createRadialGradient(x, y, r * 0.04, x, y, r * 0.76);
    emberGrad.addColorStop(0, `rgba(255, 115, 25, ${0.26 + pulse * 0.16})`);
    emberGrad.addColorStop(0.42, `rgba(235, 68, 12, ${0.14 + pulse * 0.10})`);
    emberGrad.addColorStop(0.8, 'rgba(120, 20, 0, 0.03)');
    emberGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = emberGrad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.restore();

    // Subtle dashed warming-zone separator ring so players feel strong-fire center vs edge warm zone
    ctx.save();
    ctx.strokeStyle = `rgba(255, 165, 85, ${0.12 + pulse * 0.05})`;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Outer forged cast-iron rim bevel
    ctx.save();
    const rimGrad = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    rimGrad.addColorStop(0, '#5a534c');
    rimGrad.addColorStop(0.3, '#2d2926');
    rimGrad.addColorStop(0.7, '#1a1715');
    rimGrad.addColorStop(1, '#4a433d');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = Math.max(8, r * 0.058);
    ctx.beginPath();
    ctx.arc(x, y, r * 0.99, 0, Math.PI * 2);
    ctx.stroke();

    // Inner recessed heat-kissed metallic lip
    ctx.strokeStyle = 'rgba(255, 150, 80, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.94, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawIronGrate(ctx, grill, time) {
    const { x, y, r } = grill;
    const grateR = r * 0.915;
    const pulse = 0.5 + 0.5 * Math.sin(time * 2.3);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, grateR, 0, Math.PI * 2);
    ctx.clip();

    const spacing = Math.max(15, Math.round(grateR * 0.115));

    // Cast subtle wire shadow down onto charcoal pit
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.52)';
    ctx.lineWidth = 3.6;
    for (let dy = -grateR; dy <= grateR; dy += spacing) {
      ctx.beginPath();
      ctx.moveTo(x - grateR, y + dy + 4);
      ctx.lineTo(x + grateR, y + dy + 4);
      ctx.stroke();
    }

    // Thick structural crossbars (vertical support rods)
    const crossOffsets = [-grateR * 0.44, 0, grateR * 0.44];
    for (const dx of crossOffsets) {
      ctx.strokeStyle = '#332f2c';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(x + dx, y - grateR);
      ctx.lineTo(x + dx, y + grateR);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(185, 178, 170, 0.25)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x + dx - 1, y - grateR);
      ctx.lineTo(x + dx - 1, y + grateR);
      ctx.stroke();
    }

    // Main horizontal stainless steel yakiniku bars with heat shimmer reflection
    for (let dy = -grateR; dy <= grateR; dy += spacing) {
      const py = y + dy;
      const distNorm = Math.min(1, Math.abs(dy) / grateR);
      // Center bars pick up warm ember glow from underneath
      const heatTint = Math.max(0, 1 - distNorm * 1.45) * (0.28 + pulse * 0.14);

      ctx.strokeStyle = '#24211f';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(x - grateR, py);
      ctx.lineTo(x + grateR, py);
      ctx.stroke();

      // Brushed steel specular top glint
      ctx.strokeStyle = `rgba(${200 + Math.round(heatTint * 55)}, ${188 + Math.round(heatTint * 15)}, ${175 - Math.round(heatTint * 60)}, 0.48)`;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x - grateR, py - 0.9);
      ctx.lineTo(x + grateR, py - 0.9);
      ctx.stroke();
    }
    ctx.restore();

    // Outer stainless steel grate wire hoop
    ctx.save();
    ctx.strokeStyle = '#6c6660';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(x, y, grateR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(235, 226, 214, 0.38)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(x, y, grateR - 1, -Math.PI * 0.85, Math.PI * 0.15);
    ctx.stroke();
    ctx.restore();
  }

  _drawServingPlate(ctx, plate, state, time) {
    const { x, y, w, h } = plate;
    const isDropHighlight =
      state.draggingItem && this.isInsidePlate(state.draggingItem.x, state.draggingItem.y, 24);

    ctx.save();
    // Subtle golden drop-target halo when dragging meat toward plate
    if (state.draggingItem) {
      const glow = isDropHighlight ? 0.65 : 0.22 + 0.1 * Math.sin(time * 6);
      ctx.strokeStyle = `rgba(255, 206, 102, ${glow})`;
      ctx.lineWidth = isDropHighlight ? 4 : 2;
      ctx.beginPath();
      ctx.roundRect(x - w * 0.54, y - h * 0.56, w * 1.08, h * 1.12, 22);
      ctx.stroke();
    }

    // Realistic tabletop shadow beneath ceramic dish
    ctx.shadowColor = 'rgba(0, 0, 0, 0.68)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 8;

    if (this.assets.plateImg) {
      ctx.drawImage(this.assets.plateImg, x - w * 0.5, y - h * 0.5, w, h);
    } else {
      ctx.fillStyle = '#2d2a28';
      ctx.beginPath();
      ctx.roundRect(x - w * 0.5, y - h * 0.5, w, h, 18);
      ctx.fill();
    }
    ctx.restore();

    // Subtle label when plate is empty
    if (state.plateItems.length === 0) {
      ctx.save();
      ctx.font = '600 13px "Noto Sans TC", "PingFang TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isDropHighlight ? 'rgba(255, 224, 140, 0.95)' : 'rgba(225, 212, 195, 0.45)';
      ctx.fillText(isDropHighlight ? '放開即可擺盤！' : '出餐盤・拖曳烤肉至此', x, y);
      ctx.restore();
    }
  }

  _drawTastingBowl(ctx, bowl, state, time) {
    const { x, y, r } = bowl;
    const isDropHighlight =
      state.draggingItem && this.isInsideBowl(state.draggingItem.x, state.draggingItem.y, 18);

    ctx.save();
    if (state.draggingItem) {
      ctx.strokeStyle = isDropHighlight
        ? 'rgba(255, 138, 101, 0.85)'
        : `rgba(255, 190, 150, ${0.18 + 0.08 * Math.sin(time * 5)})`;
      ctx.lineWidth = isDropHighlight ? 3.5 : 1.5;
      ctx.beginPath();
      ctx.arc(x, y, r + 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Small handmade Japanese dark dipping/tasting bowl
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;

    const outerG = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
    outerG.addColorStop(0, '#443c37');
    outerG.addColorStop(0.75, '#27221f');
    outerG.addColorStop(1, '#1a1614');
    ctx.fillStyle = outerG;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Inner recessed bowl well
    ctx.save();
    const innerG = ctx.createRadialGradient(x, y, r * 0.15, x, y, r * 0.8);
    innerG.addColorStop(0, '#1c1816');
    innerG.addColorStop(0.85, '#292320');
    innerG.addColorStop(1, '#4b4139');
    ctx.fillStyle = innerG;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.78, 0, Math.PI * 2);
    ctx.fill();

    // Bowl rim glint
    ctx.strokeStyle = 'rgba(218, 185, 145, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.94, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '600 11px "Noto Sans TC", "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isDropHighlight ? '#ffcc80' : 'rgba(225, 210, 192, 0.65)';
    ctx.fillText(isDropHighlight ? '吃掉/棄肉' : '試吃・棄肉', x, y);
    ctx.restore();
  }

  _drawMeatItem(ctx, item, onGrill, showHint, time, isDragging) {
    const ing = INGREDIENTS_BY_ID[item.ingredientId];
    const spriteSet = this.assets.ingredients[item.ingredientId];
    if (!ing || !spriteSet) return;

    // Responsive meat scale based on grill radius (keeps proportions identical on phone & desktop!)
    const scaleFactor = (this.layout.grill.r / 192) * (item.onPlate ? 0.84 : 1.0);
    // Realistic subtle heat shrinkage as meat cooks
    const avgCook = (item.sides[0] + item.sides[1]) * 0.5;
    const shrink = 1 - Math.min(0.085, (avgCook / 130) * 0.085);

    const drawW = ing.width * scaleFactor * shrink;
    const drawH = ing.height * scaleFactor * shrink;

    // Determine currently visible face & flip squash animation
    let visibleSide = item.faceUp;
    let flipScaleY = 1;
    let flipLift = 0;
    if (item.flipAnim > 0) {
      const p = 1 - item.flipAnim; // 0 -> 1
      const cosVal = Math.cos(p * Math.PI);
      flipScaleY = Math.max(0.08, Math.abs(cosVal));
      flipLift = Math.sin(p * Math.PI) * 18;
      // Midpoint swap visually
      visibleSide = p < 0.5 ? 1 - item.faceUp : item.faceUp;
    }

    const cookVal = item.sides[visibleSide];
    const backCookVal = item.sides[1 - visibleSide];

    // Compose pixel-accurate cooked meat + alpha-clipped sauces/seasonings onto scratch canvas
    const sw = spriteSet.w;
    const sh = spriteSet.h;
    if (this.scratch.width !== sw || this.scratch.height !== sh) {
      this.scratch.width = sw;
      this.scratch.height = sh;
    }
    const sctx = this.sctx;
    sctx.clearRect(0, 0, sw, sh);

    // 1. Interpolate realistic Maillard cooking stages (0=raw, 1=med-rare, 2=well, 3=burnt)
    const stages = spriteSet.stages;
    sctx.globalCompositeOperation = 'source-over';
    if (cookVal <= 50) {
      const t = Math.max(0, Math.min(1, cookVal / 50));
      sctx.globalAlpha = 1;
      sctx.drawImage(stages[0], 0, 0);
      if (t > 0.01) {
        sctx.globalAlpha = t;
        sctx.drawImage(stages[1], 0, 0);
      }
    } else if (cookVal <= 104) {
      const t = Math.max(0, Math.min(1, (cookVal - 50) / 54));
      sctx.globalAlpha = 1;
      sctx.drawImage(stages[1], 0, 0);
      if (t > 0.01) {
        sctx.globalAlpha = t;
        sctx.drawImage(stages[2], 0, 0);
      }
    } else {
      const t = Math.max(0, Math.min(1, (cookVal - 104) / 42));
      sctx.globalAlpha = 1;
      sctx.drawImage(stages[2], 0, 0);
      if (t > 0.01) {
        sctx.globalAlpha = t;
        sctx.drawImage(stages[3], 0, 0);
      }
    }
    sctx.globalAlpha = 1;

    // 2. Render dynamic sauce glazes & sprinkled spices strictly clipped inside meat silhouette!
    sctx.save();
    sctx.globalCompositeOperation = 'source-atop';

    // Natural hot oil specular sheen once meat heats up (>25%) and isn't totally ash-burnt
    if (cookVal > 22 && cookVal < 135) {
      const oilAlpha = Math.sin(Math.min(1, (cookVal - 22) / 110) * Math.PI) * 0.22 * ing.fatLevel;
      const g = sctx.createRadialGradient(sw * 0.36, sh * 0.32, sw * 0.05, sw * 0.45, sh * 0.45, sw * 0.55);
      g.addColorStop(0, `rgba(255, 240, 200, ${oilAlpha})`);
      g.addColorStop(0.6, `rgba(255, 205, 140, ${oilAlpha * 0.35})`);
      g.addColorStop(1, 'rgba(255, 200, 130, 0)');
      sctx.fillStyle = g;
      sctx.fillRect(0, 0, sw, sh);
    }

    // Apply each brushed sauce & sprinkled seasoning without washing out photographic marbling!
    for (const sId of item.seasonings) {
      const s = SEASONINGS_BY_ID[sId];
      if (!s) continue;
      if (s.type === 'brush') {
        // Translucent warm amber-brown brushed sauce glaze that lets marbling & grill marks shine through
        const glazeAlpha = sId === 'garlic' ? 0.14 : 0.30;
        const gGrad = sctx.createRadialGradient(sw * 0.5, sh * 0.5, sw * 0.06, sw * 0.5, sh * 0.5, sw * 0.56);
        if (sId === 'tare') {
          gGrad.addColorStop(0, `rgba(110, 34, 8, ${glazeAlpha + 0.08})`);
          gGrad.addColorStop(1, `rgba(82, 22, 4, ${glazeAlpha * 0.65})`);
        } else if (sId === 'teriyaki') {
          gGrad.addColorStop(0, `rgba(168, 72, 10, ${glazeAlpha + 0.06})`);
          gGrad.addColorStop(1, `rgba(128, 48, 6, ${glazeAlpha * 0.65})`);
        } else {
          gGrad.addColorStop(0, `rgba(218, 178, 92, ${glazeAlpha})`);
          gGrad.addColorStop(1, `rgba(186, 142, 62, ${glazeAlpha * 0.45})`);
        }
        sctx.fillStyle = gGrad;
        sctx.fillRect(0, 0, sw, sh);

        // Crisp glossy wet sauce highlight ribbon (looks mouth-wateringly glazed!)
        const shine = sctx.createLinearGradient(sw * 0.15, sh * 0.12, sw * 0.85, sh * 0.88);
        shine.addColorStop(0, 'rgba(255,255,255,0)');
        shine.addColorStop(0.32, 'rgba(255, 228, 185, 0.24)');
        shine.addColorStop(0.46, 'rgba(255, 255, 255, 0.04)');
        shine.addColorStop(0.72, 'rgba(255, 215, 160, 0.18)');
        shine.addColorStop(1, 'rgba(255,255,255,0)');
        sctx.fillStyle = shine;
        sctx.fillRect(0, 0, sw, sh);

        if (sId === 'garlic') {
          for (let k = 0; k < 28; k++) {
            const gx = (0.14 + seededRand(item.seed + k * 3.1) * 0.72) * sw;
            const gy = (0.16 + seededRand(item.seed + k * 7.7) * 0.68) * sh;
            const gr = 2.2 + seededRand(item.seed + k * 5.3) * 3.0;
            sctx.fillStyle = k % 3 === 0 ? 'rgba(255, 248, 214, 0.90)' : 'rgba(232, 198, 118, 0.84)';
            sctx.beginPath();
            sctx.ellipse(gx, gy, gr, gr * 0.68, seededRand(k) * 3, 0, Math.PI * 2);
            sctx.fill();
          }
        } else if (sId === 'teriyaki' || sId === 'tare') {
          for (let k = 0; k < 14; k++) {
            const sx = (0.16 + seededRand(item.seed + k * 4.3 + (sId === 'tare' ? 10 : 50)) * 0.68) * sw;
            const sy = (0.18 + seededRand(item.seed + k * 6.9) * 0.64) * sh;
            sctx.fillStyle = 'rgba(252, 236, 194, 0.88)';
            sctx.beginPath();
            sctx.ellipse(sx, sy, 2.5, 1.35, seededRand(k * 9) * Math.PI, 0, Math.PI * 2);
            sctx.fill();
          }
        }
      } else if (s.type === 'squeeze') {
        // Fresh lemon juice is CRYSTAL CLEAR — render sparkling translucent droplets & tiny zest glints (zero muddy yellow veil!)
        for (let k = 0; k < 20; k++) {
          const lx = (0.15 + seededRand(item.seed + k * 11.3) * 0.70) * sw;
          const ly = (0.16 + seededRand(item.seed + k * 13.7) * 0.68) * sh;
          const lr = 2.0 + seededRand(item.seed + k * 2.1) * 3.2;
          // Clear glistening juice bead
          sctx.fillStyle = 'rgba(255, 252, 215, 0.34)';
          sctx.beginPath();
          sctx.arc(lx, ly, lr, 0, Math.PI * 2);
          sctx.fill();
          // Crisp bright specular catchlight on each droplet
          sctx.fillStyle = 'rgba(255, 255, 245, 0.85)';
          sctx.beginPath();
          sctx.arc(lx - lr * 0.3, ly - lr * 0.3, lr * 0.34, 0, Math.PI * 2);
          sctx.fill();
        }
        // Subtle tiny lemon pulp flecks
        for (let k = 0; k < 6; k++) {
          const zx = (0.2 + seededRand(item.seed + k * 19.1) * 0.6) * sw;
          const zy = (0.2 + seededRand(item.seed + k * 23.7) * 0.6) * sh;
          sctx.fillStyle = 'rgba(252, 224, 92, 0.78)';
          sctx.beginPath();
          sctx.ellipse(zx, zy, 2.8, 1.2, seededRand(k * 5) * Math.PI, 0, Math.PI * 2);
          sctx.fill();
        }
      } else if (sId === 'salt') {
        // Cracked black pepper & flaky white Japanese sea salt crystals
        for (let k = 0; k < 38; k++) {
          const px = (0.12 + seededRand(item.seed + k * 8.1) * 0.76) * sw;
          const py = (0.14 + seededRand(item.seed + k * 5.7) * 0.72) * sh;
          const pr = 1.6 + seededRand(item.seed + k * 9.3) * 2.0;
          sctx.fillStyle = k % 3 === 0 ? 'rgba(34, 28, 24, 0.92)' : 'rgba(255, 253, 248, 0.94)';
          sctx.fillRect(px, py, pr, pr * (k % 2 === 0 ? 1.1 : 0.8));
        }
      } else if (sId === 'shichimi') {
        // Vibrant Japanese Shichimi Togarashi chili flakes + orange peel + black sesame
        for (let k = 0; k < 36; k++) {
          const cx = (0.12 + seededRand(item.seed + k * 6.4 + 200) * 0.76) * sw;
          const cy = (0.14 + seededRand(item.seed + k * 9.2 + 200) * 0.72) * sh;
          const cr = 2.0 + seededRand(item.seed + k * 3.8) * 2.4;
          if (k % 6 === 0) {
            sctx.fillStyle = 'rgba(28, 22, 20, 0.92)'; // black sesame
          } else if (k % 5 === 0) {
            sctx.fillStyle = 'rgba(245, 152, 34, 0.94)'; // yuzu/orange peel
          } else {
            sctx.fillStyle = 'rgba(218, 38, 18, 0.92)'; // red chili flakes
          }
          sctx.beginPath();
          sctx.ellipse(cx, cy, cr, cr * 0.65, seededRand(k * 7) * Math.PI, 0, Math.PI * 2);
          sctx.fill();
        }
      }
    }
    sctx.restore();

    // 3. Draw onto main scene with realistic shadow, subtle sizzle tremble & drag lift
    ctx.save();
    const sizzleJitter =
      onGrill && !isDragging && cookVal > 5 && cookVal < 138
        ? Math.sin(time * 38 + item.seed) * 0.45 * ing.fatLevel
        : 0;
    const liftY = isDragging ? -14 : -flipLift;
    const dragScale = isDragging ? 1.09 : 1.0;

    ctx.translate(item.x + sizzleJitter, item.y + liftY);
    ctx.rotate(item.angle);
    ctx.scale(dragScale, dragScale * flipScaleY);

    // Subtle brush-apply pop bounce
    if (item.bounceAnim > 0) {
      const b = 1 + Math.sin(item.bounceAnim * Math.PI) * 0.08;
      ctx.scale(b, b);
    }

    ctx.shadowColor = isDragging ? 'rgba(0, 0, 0, 0.62)' : 'rgba(0, 0, 0, 0.56)';
    ctx.shadowBlur = isDragging ? 22 : 9;
    ctx.shadowOffsetX = isDragging ? 6 : 2;
    ctx.shadowOffsetY = isDragging ? 18 : 5;

    ctx.drawImage(this.scratch, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();

    // 4. Casual sleek doneness indicator badge underneath sizzling meat (optional toggle)
    if (showHint && !isDragging && (onGrill || item.onPlate)) {
      this._drawDonenessPill(ctx, item, drawH, cookVal, backCookVal, onGrill);
    }
  }

  _drawDonenessPill(ctx, item, drawH, frontCook, backCook, onGrill) {
    // frontCook = currently visible top face; backCook = bottom face cooking on the charcoal grate
    const avg = (frontCook + backCook) * 0.5;
    const info = getDonenessInfo(avg);
    const frontPct = Math.min(1, frontCook / 112);
    const backPct = Math.min(1, backCook / 112);

    const px = item.x;
    const py = item.y + drawH * 0.5 + 11;
    const barW = 50;
    const isBurntAny = frontCook >= 138 || backCook >= 138;
    const needsFlip = onGrill && !isBurntAny && backCook > 48 && (backCook - frontCook) > 26 && frontCook < 72;
    const warnBurn = onGrill && !isBurntAny && (backCook > 118 || frontCook > 118);

    ctx.save();
    ctx.fillStyle = 'rgba(18, 11, 7, 0.82)';
    ctx.strokeStyle = isBurntAny || warnBurn
      ? 'rgba(255, 92, 68, 0.92)'
      : needsFlip
        ? 'rgba(255, 206, 84, 0.9)'
        : 'rgba(255, 232, 198, 0.24)';
    ctx.lineWidth = isBurntAny || warnBurn || needsFlip ? 1.5 : 1;
    ctx.beginPath();
    ctx.roundRect(px - barW * 0.5 - 7, py - 10, barW + 14, 22, 9);
    ctx.fill();
    ctx.stroke();

    ctx.font = '700 10px "Noto Sans TC", "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelText = isBurntAny ? '烤焦了' : warnBurn ? '快焦了!' : needsFlip ? '翻面!' : info.short;
    ctx.fillStyle = isBurntAny || warnBurn ? '#ff7961' : needsFlip ? '#ffd54f' : info.color;
    ctx.fillText(labelText, px, py - 2.5);

    // Dual mini bars: Left = top face, Right = bottom face (touching grate)
    const bx = px - barW * 0.5;
    const by = py + 5.5;
    const halfW = (barW - 4) * 0.5;

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(bx, by, halfW, 3);
    ctx.fillStyle = getDonenessInfo(frontCook).color;
    ctx.fillRect(bx, by, halfW * frontPct, 3);

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(bx + halfW + 4, by, halfW, 3);
    ctx.fillStyle = getDonenessInfo(backCook).color;
    ctx.fillRect(bx + halfW + 4, by, halfW * backPct, 3);

    ctx.restore();
  }

  _drawToolCursor(ctx, state) {
    const { x, y } = state.pointer;
    if (state.activeTool === 'tongs') return; // Natural cursor / meat drag is clear enough
    const s = SEASONINGS_BY_ID[state.activeTool];
    if (!s) return;

    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.92;
    // Glowing indicator ring showing active seasoning tool
    ctx.fillStyle = 'rgba(20, 13, 9, 0.78)';
    ctx.strokeStyle = s.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(16, -16, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(16, -16, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '700 10px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff5e6';
    ctx.fillText(s.short, 16, 6);
    ctx.restore();
  }
}
