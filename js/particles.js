// 寫實烤肉粒子系統：油煙、炭火火星、油光氣泡、醬料飛濺、撒料顆粒、飄浮評價字樣

export class ParticleSystem {
  constructor() {
    this.smoke = [];
    this.sparks = [];
    this.bubbles = [];
    this.splashes = [];
    this.popups = [];
  }

  clear() {
    this.smoke.length = 0;
    this.sparks.length = 0;
    this.bubbles.length = 0;
    this.splashes.length = 0;
    this.popups.length = 0;
  }

  spawnSmoke(x, y, intensity = 0.5, isBurnt = false) {
    if (this.smoke.length > 90) return;
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.5;
    const speed = 16 + Math.random() * 22 + (isBurnt ? 14 : 0);
    this.smoke.push({
      x: x + (Math.random() - 0.5) * 28,
      y: y + (Math.random() - 0.5) * 18,
      vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 8,
      vy: Math.sin(angle) * speed,
      radius: 10 + Math.random() * 14,
      grow: 18 + Math.random() * 14,
      alpha: (isBurnt ? 0.34 : 0.16) * Math.min(1.2, 0.5 + intensity),
      life: 0,
      maxLife: 1.5 + Math.random() * 1.1,
      isBurnt,
      wobbleSeed: Math.random() * Math.PI * 2,
    });
  }

  spawnSpark(x, y) {
    if (this.sparks.length > 35) return;
    this.sparks.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 24,
      vy: -(28 + Math.random() * 44),
      size: 1.3 + Math.random() * 2.1,
      life: 0,
      maxLife: 0.7 + Math.random() * 0.85,
      hue: 18 + Math.random() * 26,
    });
  }

  spawnOilBubble(x, y) {
    if (this.bubbles.length > 65) return;
    this.bubbles.push({
      x,
      y,
      radius: 1.2 + Math.random() * 2.6,
      life: 0,
      maxLife: 0.25 + Math.random() * 0.32,
    });
  }

  spawnSeasoningBurst(x, y, color, count = 10, isLiquid = false) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = isLiquid ? 18 + Math.random() * 38 : 10 + Math.random() * 32;
      this.splashes.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (isLiquid ? 10 : 4),
        size: isLiquid ? 2.2 + Math.random() * 3.0 : 1.5 + Math.random() * 2.2,
        color,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
      });
    }
  }

  spawnPopup(x, y, text, color = '#ffe082', scale = 1.0) {
    this.popups.push({
      x,
      y,
      vy: -36,
      text,
      color,
      scale,
      life: 0,
      maxLife: 1.35,
    });
  }

  update(dt) {
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const p = this.smoke[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.smoke.splice(i, 1);
        continue;
      }
      p.x += (p.vx + Math.sin(p.life * 2.8 + p.wobbleSeed) * 10) * dt;
      p.y += p.vy * dt;
      p.radius += p.grow * dt;
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.sparks.splice(i, 1);
        continue;
      }
      s.x += (s.vx + Math.sin(s.life * 9) * 14) * dt;
      s.y += s.vy * dt;
      s.vy *= 0.985;
    }

    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.life += dt;
      if (b.life >= b.maxLife) {
        this.bubbles.splice(i, 1);
      }
    }

    for (let i = this.splashes.length - 1; i >= 0; i--) {
      const sp = this.splashes[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this.splashes.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 90 * dt;
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.life += dt;
      if (pop.life >= pop.maxLife) {
        this.popups.splice(i, 1);
        continue;
      }
      pop.y += pop.vy * dt;
      pop.vy *= 0.94;
    }
  }

  renderUnderSmoke(ctx) {
    // Sparks rising from coals
    for (const s of this.sparks) {
      const t = s.life / s.maxLife;
      const alpha = (1 - t) * 0.95;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = `hsl(${s.hue}, 100%, ${65 + (1 - t) * 25}%)`;
      ctx.shadowColor = `hsl(${s.hue}, 100%, 55%)`;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  renderMeatFX(ctx) {
    // Sizzling oil bubbles on top of hot meat
    for (const b of this.bubbles) {
      const t = b.life / b.maxLife;
      const r = b.radius * (0.4 + Math.sin(t * Math.PI) * 0.9);
      const alpha = Math.sin(t * Math.PI) * 0.72;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 240, 200, ${alpha})`;
      ctx.fillStyle = `rgba(255, 224, 150, ${alpha * 0.45})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Seasoning splashes
    for (const sp of this.splashes) {
      const t = sp.life / sp.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * (1 - t * 0.3), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  renderOverSmoke(ctx) {
    // Soft curling translucent grill smoke
    for (const p of this.smoke) {
      const t = p.life / p.maxLife;
      const fadeIn = Math.min(1, t * 4);
      const fadeOut = Math.max(0, 1 - t);
      const a = p.alpha * fadeIn * fadeOut;
      if (a <= 0.004) continue;

      const grad = ctx.createRadialGradient(p.x, p.y, p.radius * 0.1, p.x, p.y, p.radius);
      if (p.isBurnt) {
        grad.addColorStop(0, `rgba(45, 38, 36, ${a})`);
        grad.addColorStop(0.55, `rgba(72, 64, 60, ${a * 0.6})`);
        grad.addColorStop(1, 'rgba(72, 64, 60, 0)');
      } else {
        grad.addColorStop(0, `rgba(248, 244, 238, ${a})`);
        grad.addColorStop(0.55, `rgba(235, 228, 218, ${a * 0.5})`);
        grad.addColorStop(1, 'rgba(235, 228, 218, 0)');
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating Flash-style feedback text popups
    for (const pop of this.popups) {
      const t = pop.life / pop.maxLife;
      const alpha = t < 0.7 ? 1 : Math.max(0, 1 - (t - 0.7) / 0.3);
      const bounce = t < 0.15 ? 0.7 + (t / 0.15) * 0.38 : 1.0 + Math.max(0, 0.08 * (1 - (t - 0.15) * 4));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${Math.round(17 * pop.scale * bounce)}px "Noto Sans TC", "PingFang TC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(22, 12, 6, 0.85)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }
}
