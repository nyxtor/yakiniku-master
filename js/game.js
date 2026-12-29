// 核心遊戲引擎：任務模式、無限模式（無限來客・無時間限制）、桌機滑鼠與手機觸控互動
import {
  INGREDIENTS,
  INGREDIENTS_BY_ID,
  SEASONINGS,
  SEASONINGS_BY_ID,
  DONENESS_BY_ID,
  STAGES,
  CUSTOMERS,
  getDonenessInfo,
} from './config.js';
import { ParticleSystem } from './particles.js';
import { GrillRenderer } from './grillRenderer.js';

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class YakinikuGame {
  constructor(canvas, assets, audio, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.audio = audio;
    this.callbacks = callbacks || {};

    this.particles = new ParticleSystem();
    this.renderer = new GrillRenderer(assets);

    this.running = false;
    this.mode = 'mission'; // 'mission' | 'endless'
    this.stageIndex = 0;   // 0..STAGES.length-1
    this.uidCounter = 1;

    // Playfield entities
    this.grillItems = [];
    this.plateItems = [];
    this.activeTool = 'tongs'; // 'tongs' | seasoningId
    this.showDonenessHint = true;

    // Session stats
    this.currentOrder = null;
    this.orderIndex = 0;
    this.totalOrders = 4;
    this.sessionCoins = 0;
    this.sessionScores = [];
    this.servedCount = 0;
    this.streak = 0;
    this.bestSessionStreak = 0;
    this.isTransitioningOrder = false;

    // Pointer / drag state (unified Mouse & Touch)
    this.pointer = { x: 0, y: 0, visible: false, isDown: false, isTouch: false };
    this.draggingItem = null;
    this.dragOrigin = null; // { from: 'grill' | 'plate' | 'tray', x, y, onPlate }
    this.pointerDownPos = null;
    this.pointerDownTime = 0;
    this.pointerDownTarget = null;
    this.lastSeasonHitUid = null;
    this.lastSeasonHitTime = 0;

    // Timers
    this.lastFrameTime = 0;
    this.elapsedTime = 0;
    this.sparkTimer = 0;
    this.rafId = null;

    this._bindCanvasEvents();
    this.resize();
  }

  setShowDonenessHint(show) {
    this.showDonenessHint = show;
  }

  setActiveTool(toolId) {
    this.activeTool = toolId;
    if (this.callbacks.onToolChange) {
      this.callbacks.onToolChange(toolId);
    }
  }

  getUnlockedIngredients() {
    if (this.mode === 'endless') return INGREDIENTS;
    const day = STAGES[this.stageIndex].day;
    return INGREDIENTS.filter((i) => i.unlockDay <= day);
  }

  getUnlockedSeasonings() {
    if (this.mode === 'endless') return SEASONINGS;
    const day = STAGES[this.stageIndex].day;
    return SEASONINGS.filter((s) => s.unlockDay <= day);
  }

  startSession(mode, stageIndex = 0) {
    this.mode = mode;
    this.stageIndex = Math.max(0, Math.min(STAGES.length - 1, stageIndex));
    this.grillItems = [];
    this.plateItems = [];
    this.particles.clear();
    this.setActiveTool('tongs');

    this.orderIndex = 0;
    this.totalOrders = mode === 'mission' ? STAGES[this.stageIndex].ordersCount : Infinity;
    this.sessionCoins = 0;
    this.sessionScores = [];
    this.servedCount = 0;
    this.streak = 0;
    this.bestSessionStreak = 0;
    this.isTransitioningOrder = false;
    this.draggingItem = null;

    this.running = true;
    this.audio.unlock();
    this.audio.setGrillActive(true);

    this.resize();
    this._spawnNextCustomer(true);
    this._notifyHUD();

    if (!this.rafId) {
      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame((t) => this._loop(t));
    }
  }

  stopSession() {
    this.running = false;
    this.audio.setGrillActive(false);
    this.draggingItem = null;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(260, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prevGrill = { ...this.renderer.layout.grill };
    const layout = this.renderer.computeLayout(w, h);

    // Keep existing meats gracefully centered on grill/plate across window resize or phone rotation
    if (prevGrill.r > 0) {
      const scaleR = layout.grill.r / prevGrill.r;
      for (const item of this.grillItems) {
        const dx = (item.x - prevGrill.x) * scaleR;
        const dy = (item.y - prevGrill.y) * scaleR;
        item.x = layout.grill.x + dx;
        item.y = layout.grill.y + dy;
      }
      this._relayoutPlateItems();
    }

    if (this.callbacks.onLayoutUpdate) {
      this.callbacks.onLayoutUpdate(layout);
    }
  }

  // Spawn an ingredient cleanly onto an open spot on the grill (Tap-to-grill convenience!)
  spawnIngredientOnGrill(ingredientId) {
    if (!this.running) return false;
    this.audio.unlock();

    if (this.grillItems.length >= 7) {
      this.particles.spawnPopup(
        this.renderer.layout.grill.x,
        this.renderer.layout.grill.y,
        '烤網滿囉！先夾起來一些吧',
        '#ffcc80',
        0.95
      );
      return false;
    }

    const pos = this._findOpenGrillSpot();
    const item = this._createMeatEntity(ingredientId, pos.x, pos.y);
    this.grillItems.push(item);

    const ing = INGREDIENTS_BY_ID[ingredientId];
    this.audio.playDropSizzle(ing.fatLevel, 1.0);
    for (let i = 0; i < 4; i++) {
      this.particles.spawnSmoke(pos.x, pos.y, 0.9, false);
    }
    this.particles.spawnPopup(pos.x, pos.y - 26, '滋——！', '#ffe0b2', 0.9);
    return true;
  }

  // Begin dragging a fresh ingredient from the HTML tray directly onto the canvas
  startTrayIngredientDrag(ingredientId, clientX, clientY, isTouch) {
    if (!this.running) return;
    this.audio.unlock();
    const pt = this._clientToCanvas(clientX, clientY);
    const liftOffset = isTouch ? -26 : 0;
    const item = this._createMeatEntity(ingredientId, pt.x, pt.y + liftOffset);
    this.draggingItem = item;
    this.dragOrigin = { from: 'tray', x: pt.x, y: pt.y, onPlate: false };
    this.pointer.isDown = true;
    this.pointer.isTouch = isTouch;
    this.pointer.x = pt.x;
    this.pointer.y = pt.y;
    this.setActiveTool('tongs');
  }

  // One-shot drag of a seasoning bottle from the dock onto a meat on canvas
  applySeasoningAtClientPoint(seasoningId, clientX, clientY) {
    if (!this.running) return false;
    this.audio.unlock();
    const pt = this._clientToCanvas(clientX, clientY);
    const hit = this._hitTestMeat(pt.x, pt.y, 26);
    if (hit) {
      this._applySeasoningToItem(hit.item, seasoningId);
      return true;
    }
    return false;
  }

  // Serve everything currently on the ceramic serving plate to the waiting customer!
  servePlate() {
    if (!this.running || this.isTransitioningOrder || !this.currentOrder) return;
    this.audio.unlock();

    if (this.plateItems.length === 0) {
      const { plate } = this.renderer.layout;
      this.particles.spawnPopup(plate.x, plate.y - 24, '請先把烤好的肉放到出餐盤！', '#ffcc80', 0.92);
      return;
    }

    const evaluation = this._evaluateOrder(this.currentOrder, this.plateItems);
    this.audio.playServeResult(evaluation.score);

    // Update session metrics
    this.sessionCoins += evaluation.earnedCoins;
    this.sessionScores.push(evaluation.score);
    this.servedCount++;

    if (evaluation.score >= 75) {
      this.streak++;
      if (this.streak > this.bestSessionStreak) {
        this.bestSessionStreak = this.streak;
      }
    } else {
      this.streak = 0;
    }

    // Visual celebration popup over the plate
    const { plate } = this.renderer.layout;
    const popupColor =
      evaluation.score >= 90
        ? '#ffd54f'
        : evaluation.score >= 75
          ? '#a5d6a7'
          : evaluation.score >= 55
            ? '#ffe082'
            : '#ff8a65';
    this.particles.spawnPopup(plate.x, plate.y - 34, `${evaluation.title} +¥${evaluation.earnedCoins}`, popupColor, 1.12);

    // Clear plate
    this.plateItems = [];
    this.isTransitioningOrder = true;

    if (this.callbacks.onOrderEvaluated) {
      this.callbacks.onOrderEvaluated(evaluation, this.currentOrder);
    }
    this._notifyHUD();

    // Advance after brief joyful reaction pause
    setTimeout(() => {
      if (!this.running) return;
      this.isTransitioningOrder = false;

      if (this.mode === 'mission' && this.servedCount >= this.totalOrders) {
        this._completeMissionStage();
      } else {
        this._spawnNextCustomer(false);
      }
    }, 1550);
  }

  clearPlateToTrash() {
    if (this.plateItems.length === 0) return;
    this.audio.playTrashOrEat(false);
    const { plate } = this.renderer.layout;
    this.plateItems = [];
    this.particles.spawnPopup(plate.x, plate.y, '已清空出餐盤', '#cfd8dc', 0.9);
    this._notifyHUD();
  }

  _createMeatEntity(ingredientId, x, y) {
    return {
      uid: this.uidCounter++,
      ingredientId,
      x,
      y,
      angle: (Math.random() - 0.5) * 0.32,
      sides: [0, 0],
      faceUp: 0,
      flipAnim: 0,
      bounceAnim: 0.7,
      seasonings: [],
      onPlate: false,
      seed: Math.random() * 1000,
      smokeTimer: 0.1 + Math.random() * 0.3,
      bubbleTimer: 0.15 + Math.random() * 0.25,
    };
  }

  _findOpenGrillSpot() {
    const { grill } = this.renderer.layout;
    const maxR = grill.r * 0.54;
    let bestPos = { x: grill.x, y: grill.y };
    let bestMinDist = -1;

    // Sample candidate points near grill center and pick the least crowded spot
    for (let attempt = 0; attempt < 24; attempt++) {
      const a = (attempt / 24) * Math.PI * 2 + Math.random() * 0.4;
      const dist = attempt === 0 ? 0 : (0.22 + (attempt % 3) * 0.28) * maxR;
      const cx = grill.x + Math.cos(a) * dist;
      const cy = grill.y + Math.sin(a) * dist;

      let minDist = 9999;
      for (const m of this.grillItems) {
        const d = Math.hypot(cx - m.x, cy - m.y);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        bestPos = { x: cx, y: cy };
      }
    }
    return bestPos;
  }

  _spawnNextCustomer(isFirst) {
    this.orderIndex++;
    const unlockedIngs = this.getUnlockedIngredients();
    const unlockedSeasons = this.getUnlockedSeasonings();
    const unlockedSeasonIds = new Set(unlockedSeasons.map((s) => s.id));

    let itemCount = 1;
    let twoSeasonChance = 0.45;
    let plainChance = 0.10;

    if (this.mode === 'mission') {
      const st = STAGES[this.stageIndex];
      twoSeasonChance = st.twoSeasoningChance;
      plainChance = st.plainChance;
      if (st.maxItemsPerOrder >= 3 && Math.random() < (st.threeItemChance || 0)) {
        itemCount = 3;
      } else if (st.maxItemsPerOrder >= 2 && (this.orderIndex > 1 || st.day >= 3) && Math.random() < st.twoItemChance) {
        itemCount = 2;
      }
    } else {
      // Endless mode: relaxed variety — mostly 1 or 2 items, occasionally 3 after a few guests
      const r = Math.random();
      if (this.servedCount >= 4 && r < 0.20) {
        itemCount = 3;
      } else if (r < 0.62) {
        itemCount = 2;
      } else {
        itemCount = 1;
      }
      twoSeasonChance = 0.48;
      plainChance = 0.12;
    }

    const items = [];
    for (let i = 0; i < itemCount; i++) {
      const ing = pickRandom(unlockedIngs);
      const targetDoneness = pickRandom(ing.idealDoneness);

      // Choose realistic Japanese classic sauce/seasoning pairing from unlocked seasonings
      const validPresets = ing.classicSauces.filter((combo) =>
        combo.every((sId) => unlockedSeasonIds.has(sId))
      );

      let chosenSeasonings = [];
      if (Math.random() < plainChance) {
        chosenSeasonings = [];
      } else if (validPresets.length > 0 && Math.random() < 0.78) {
        chosenSeasonings = [...pickRandom(validPresets)];
        if (chosenSeasonings.length > 1 && Math.random() > twoSeasonChance) {
          chosenSeasonings = [chosenSeasonings[0]];
        }
      } else {
        const s1 = pickRandom(unlockedSeasons);
        chosenSeasonings = [s1.id];
        if (unlockedSeasons.length > 1 && Math.random() < twoSeasonChance) {
          const others = unlockedSeasons.filter((s) => s.id !== s1.id && !(s.type === 'brush' && s1.type === 'brush'));
          if (others.length > 0) {
            chosenSeasonings.push(pickRandom(others).id);
          }
        }
      }

      items.push({
        ingredientId: ing.id,
        targetDoneness,
        seasonings: chosenSeasonings,
      });
    }

    const customer = pickRandom(CUSTOMERS);
    this.currentOrder = {
      orderNumber: this.orderIndex,
      customer,
      greeting: pickRandom(customer.greetings),
      items,
    };

    if (!isFirst) {
      this.audio.playCustomerArrive();
    }

    if (this.callbacks.onOrderChange) {
      this.callbacks.onOrderChange(this.currentOrder);
    }
    this._notifyHUD();
  }

  _evaluateOrder(order, plated) {
    const reqs = order.items;
    const usedPlated = new Set();
    let totalScore = 0;
    let baseRevenue = 0;
    const notes = [];

    // Match each requested item to the best matching plated piece
    for (const req of reqs) {
      const ing = INGREDIENTS_BY_ID[req.ingredientId];
      baseRevenue += ing.price;

      let bestIdx = -1;
      let bestItemScore = -1;
      let bestItemNote = '';

      for (let i = 0; i < plated.length; i++) {
        if (usedPlated.has(i)) continue;
        const p = plated[i];
        if (p.ingredientId !== req.ingredientId) continue;

        const { score, note } = this._gradeSinglePiece(req, p);
        if (score > bestItemScore) {
          bestItemScore = score;
          bestIdx = i;
          bestItemNote = note;
        }
      }

      if (bestIdx !== -1) {
        usedPlated.add(bestIdx);
        totalScore += bestItemScore;
        if (bestItemNote) notes.push(bestItemNote);
      } else {
        notes.push(`缺少 ${ing.name}`);
      }
    }

    // Small gentle deduction if extra unrequested pieces were placed on the dish
    const extraCount = plated.length - usedPlated.size;
    let avgScore = Math.round(totalScore / Math.max(1, reqs.length));
    if (extraCount > 0) {
      avgScore = Math.max(0, avgScore - extraCount * 8);
      notes.push(`多放了 ${extraCount} 件食材`);
    }

    let title, reaction, tipMult;
    if (avgScore >= 90) {
      title = '職人絕品！';
      reaction = pickRandom(order.customer.happy);
      tipMult = 1.35;
    } else if (avgScore >= 75) {
      title = '美味滿分！';
      reaction = pickRandom(order.customer.happy);
      tipMult = 1.15;
    } else if (avgScore >= 55) {
      title = '香噴噴～';
      reaction = pickRandom(order.customer.okay);
      tipMult = 0.85;
    } else {
      title = '火候失手…';
      reaction = pickRandom(order.customer.bad);
      tipMult = 0.4;
    }

    const streakBonus = this.streak >= 2 && avgScore >= 75 ? Math.min(200, this.streak * 40) : 0;
    const earnedCoins = Math.round(baseRevenue * tipMult + streakBonus);

    return {
      score: avgScore,
      title,
      reaction,
      notes: notes.slice(0, 2),
      earnedCoins,
    };
  }

  _gradeSinglePiece(req, piece) {
    const targetInfo = DONENESS_BY_ID[req.targetDoneness];
    const s0 = piece.sides[0];
    const s1 = piece.sides[1];
    const avg = (s0 + s1) * 0.5;
    const minSide = Math.min(s0, s1);
    const maxSide = Math.max(s0, s1);

    // 1. Doneness score (0..55)
    let cookScore = 55;
    let note = '';

    if (maxSide >= 140) {
      cookScore = 10;
      note = '烤焦了！';
    } else if (avg < 24) {
      cookScore = 8;
      note = '還是生的喔！';
    } else if (avg >= targetInfo.min - 4 && avg <= targetInfo.max + 4) {
      // Inside generous target window! Check if both sides were reasonably cooked
      if (minSide < 22 && avg > 42) {
        cookScore = 40;
        note = '記得翻面烤另一面喔';
      } else {
        cookScore = 55;
      }
    } else {
      const dist = avg < targetInfo.min ? targetInfo.min - avg : avg - targetInfo.max;
      cookScore = Math.max(15, Math.round(52 - dist * 0.95));
      note = avg < targetInfo.min ? '稍微生了一點' : '稍微烤太熟了';
    }

    // 2. Seasoning accuracy score (0..45)
    let seasonScore = 45;
    const reqSet = new Set(req.seasonings);
    const hasSet = new Set(piece.seasonings);

    if (reqSet.size === 0) {
      if (hasSet.size > 0) {
        seasonScore = Math.max(15, 45 - hasSet.size * 16);
        if (!note) note = '客人要原味不加料喔';
      }
    } else {
      let matched = 0;
      for (const sId of reqSet) {
        if (hasSet.has(sId)) matched++;
      }
      let extra = 0;
      for (const sId of hasSet) {
        if (!reqSet.has(sId)) extra++;
      }
      const matchRatio = matched / reqSet.size;
      seasonScore = Math.max(0, Math.round(matchRatio * 45 - extra * 11));
      if (matched < reqSet.size && !note) {
        const missing = [...reqSet].filter((id) => !hasSet.has(id)).map((id) => SEASONINGS_BY_ID[id].short);
        note = `少了${missing.join('、')}`;
      } else if (extra > 0 && !note) {
        note = '多加了別的調料';
      }
    }

    return { score: Math.min(100, cookScore + seasonScore), note };
  }

  _completeMissionStage() {
    const stage = STAGES[this.stageIndex];
    const avg =
      this.sessionScores.length > 0
        ? Math.round(this.sessionScores.reduce((a, b) => a + b, 0) / this.sessionScores.length)
        : 0;
    let stars = 0;
    if (avg >= stage.starThresholds[2]) stars = 3;
    else if (avg >= stage.starThresholds[1]) stars = 2;
    else if (avg >= stage.starThresholds[0]) stars = 1;

    this.running = false;
    this.audio.setGrillActive(false);

    if (this.callbacks.onStageComplete) {
      this.callbacks.onStageComplete({
        stage,
        avgScore: avg,
        stars,
        coins: this.sessionCoins,
        served: this.servedCount,
      });
    }
  }

  _loop(now) {
    if (!this.running) {
      this.rafId = null;
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;
    this.elapsedTime += dt;

    this._update(dt);
    this.renderer.render(
      this.ctx,
      {
        grillItems: this.grillItems,
        plateItems: this.plateItems,
        draggingItem: this.draggingItem,
        activeTool: this.activeTool,
        showDonenessHint: this.showDonenessHint,
        pointer: this.pointer,
      },
      this.particles,
      this.elapsedTime
    );

    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _update(dt) {
    // Ambient glowing sparks rising gently from the Binchotan charcoal
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      const { grill } = this.renderer.layout;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * grill.r * 0.58;
      this.particles.spawnSpark(grill.x + Math.cos(a) * r, grill.y + Math.sin(a) * r);
      this.sparkTimer = 0.25 + Math.random() * 0.55;
    }

    // Update cooking simulation & gather audio sizzle energy
    let totalSizzle = 0;
    let totalFatWeight = 0;
    let fatCount = 0;
    let hottestItem = 0;

    for (const item of this.grillItems) {
      if (item.flipAnim > 0) {
        item.flipAnim = Math.max(0, item.flipAnim - dt * 3.8);
      }
      if (item.bounceAnim > 0) {
        item.bounceAnim = Math.max(0, item.bounceAnim - dt * 4.5);
      }

      if (this.draggingItem && this.draggingItem.uid === item.uid) continue;

      const ing = INGREDIENTS_BY_ID[item.ingredientId];
      const heat = this.renderer.getHeatAt(item.x, item.y);
      if (heat <= 0) continue;

      const downSide = 1 - item.faceUp;
      const upSide = item.faceUp;
      const prevDown = item.sides[downSide];

      // Underside sears on iron grate; topside gets gentle radiant warmth
      item.sides[downSide] = Math.min(165, item.sides[downSide] + ing.cookRate * heat * dt);
      item.sides[upSide] = Math.min(165, item.sides[upSide] + ing.cookRate * heat * 0.085 * dt);

      const maxSide = Math.max(item.sides[0], item.sides[1]);
      if (maxSide > hottestItem) hottestItem = maxSide;

      // Sizzle energy peaks while meat still has juicy moisture and tapers gently if completely dry-burnt
      const juiceFactor = maxSide > 142 ? 0.35 : 1.0;
      totalSizzle += heat * (0.28 + 0.32 * ing.fatLevel) * juiceFactor;
      totalFatWeight += ing.fatLevel;
      fatCount++;

      // Visual smoke particles (white steamy smoke -> grey-black warning smoke when near burnt!)
      item.smokeTimer -= dt * (0.6 + heat * 1.15);
      if (item.smokeTimer <= 0) {
        const isBurnt = maxSide > 122;
        this.particles.spawnSmoke(item.x, item.y, heat * ing.fatLevel, isBurnt);
        item.smokeTimer = isBurnt ? 0.16 + Math.random() * 0.14 : 0.34 + Math.random() * 0.32;
      }

      // Sizzling oil micro-bubbles shimmering on heated fatty meat
      if (maxSide > 16 && maxSide < 138) {
        item.bubbleTimer -= dt * (0.8 + heat * ing.fatLevel * 2.4);
        if (item.bubbleTimer <= 0) {
          const rx = (Math.random() - 0.5) * ing.width * 0.45;
          const ry = (Math.random() - 0.5) * ing.height * 0.45;
          this.particles.spawnOilBubble(item.x + rx, item.y + ry);
          item.bubbleTimer = 0.18 + Math.random() * 0.25;
        }
      }

      // Gentle subtle audio/visual notice when underside crosses burnt threshold
      if (prevDown < 138 && item.sides[downSide] >= 138) {
        this.particles.spawnPopup(item.x, item.y - 24, '焦掉啦！', '#ff7043', 0.92);
      }
    }

    for (const item of this.plateItems) {
      if (item.bounceAnim > 0) {
        item.bounceAnim = Math.max(0, item.bounceAnim - dt * 4.5);
      }
    }

    this.particles.update(dt);
    this.audio.update(dt, {
      sizzleIntensity: Math.min(1, totalSizzle),
      fatRatio: fatCount > 0 ? totalFatWeight / fatCount : 0.5,
      hottestItem,
    });
  }

  // ---- Unified Pointer Events (Desktop Mouse + Mobile Touch) ----

  _bindCanvasEvents() {
    this.canvas.addEventListener('pointerdown', (e) => this._onPointerDown(e));
    window.addEventListener('pointermove', (e) => this._onPointerMove(e));
    window.addEventListener('pointerup', (e) => this._onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this._onPointerUp(e));
    this.canvas.addEventListener('pointerleave', () => {
      if (!this.pointer.isDown) this.pointer.visible = false;
    });
  }

  _clientToCanvas(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  _hitTestMeat(x, y, extraPad = 14) {
    const scaleFactor = this.renderer.layout.grill.r / 192;

    // Check grill items top-to-bottom (last drawn on top)
    for (let i = this.grillItems.length - 1; i >= 0; i--) {
      const item = this.grillItems[i];
      const ing = INGREDIENTS_BY_ID[item.ingredientId];
      const rx = (ing.width * scaleFactor) * 0.52 + extraPad;
      const ry = (ing.height * scaleFactor) * 0.52 + extraPad;
      if (Math.abs(x - item.x) <= rx && Math.abs(y - item.y) <= ry) {
        return { item, location: 'grill', index: i };
      }
    }

    // Check plated items
    for (let i = this.plateItems.length - 1; i >= 0; i--) {
      const item = this.plateItems[i];
      const ing = INGREDIENTS_BY_ID[item.ingredientId];
      const rx = (ing.width * scaleFactor * 0.84) * 0.54 + extraPad;
      const ry = (ing.height * scaleFactor * 0.84) * 0.54 + extraPad;
      if (Math.abs(x - item.x) <= rx && Math.abs(y - item.y) <= ry) {
        return { item, location: 'plate', index: i };
      }
    }

    return null;
  }

  _onPointerDown(e) {
    if (!this.running) return;
    e.preventDefault();
    this.audio.unlock();

    const isTouch = e.pointerType === 'touch';
    const pt = this._clientToCanvas(e.clientX, e.clientY);
    this.pointer = { x: pt.x, y: pt.y, visible: true, isDown: true, isTouch };
    this.pointerDownPos = { ...pt };
    this.pointerDownTime = performance.now();

    const hit = this._hitTestMeat(pt.x, pt.y, isTouch ? 18 : 10);

    // If a seasoning/sauce tool is selected, tapping or swiping over meat applies it directly!
    if (this.activeTool !== 'tongs') {
      if (hit) {
        this._applySeasoningToItem(hit.item, this.activeTool);
        this.lastSeasonHitUid = hit.item.uid;
        this.lastSeasonHitTime = performance.now();
      }
      return;
    }

    // Tongs mode: record hit target; short tap = flip, drag > threshold = lift & move
    this.pointerDownTarget = hit;
  }

  _onPointerMove(e) {
    if (!this.running) return;
    const isTouch = e.pointerType === 'touch';
    const pt = this._clientToCanvas(e.clientX, e.clientY);
    this.pointer.x = pt.x;
    this.pointer.y = pt.y;
    this.pointer.isTouch = isTouch;
    this.pointer.visible = !isTouch || this.pointer.isDown;

    if (!this.pointer.isDown) return;

    // Swiping with an active sauce brush / seasoning shaker coats meats as you rub across them!
    if (this.activeTool !== 'tongs' && !this.draggingItem) {
      const hit = this._hitTestMeat(pt.x, pt.y, isTouch ? 18 : 10);
      const now = performance.now();
      if (hit && (hit.item.uid !== this.lastSeasonHitUid || now - this.lastSeasonHitTime > 650)) {
        this._applySeasoningToItem(hit.item, this.activeTool);
        this.lastSeasonHitUid = hit.item.uid;
        this.lastSeasonHitTime = now;
      }
      return;
    }

    // Initiate drag once pointer moves beyond tap threshold
    if (!this.draggingItem && this.pointerDownTarget && this.pointerDownPos) {
      const dist = Math.hypot(pt.x - this.pointerDownPos.x, pt.y - this.pointerDownPos.y);
      if (dist > (isTouch ? 10 : 6)) {
        const { item, location } = this.pointerDownTarget;
        this.draggingItem = item;
        this.dragOrigin = {
          from: location,
          x: item.x,
          y: item.y,
          onPlate: item.onPlate,
        };
        this.audio.playTongsClick();
      }
    }

    // Update dragged item coordinates (offset slightly upward on mobile touch so finger doesn't hide meat!)
    if (this.draggingItem) {
      const touchLiftY = isTouch ? -28 : 0;
      this.draggingItem.x = pt.x;
      this.draggingItem.y = pt.y + touchLiftY;
    }
  }

  _onPointerUp(e) {
    if (!this.running) return;
    const isTouch = e.pointerType === 'touch';
    if (!this.pointer.isDown && !this.draggingItem) return;

    const pt = this._clientToCanvas(e.clientX, e.clientY);
    this.pointer.isDown = false;
    if (isTouch) this.pointer.visible = false;

    // Case A: Was dragging an item (from grill, plate, or ingredient tray)
    if (this.draggingItem) {
      this._finishDrag(this.draggingItem, this.dragOrigin);
      this.draggingItem = null;
      this.dragOrigin = null;
      this.pointerDownTarget = null;
      return;
    }

    // Case B: Short tap in Tongs mode -> Flip meat on grill!
    if (this.activeTool === 'tongs' && this.pointerDownTarget && this.pointerDownPos) {
      const dist = Math.hypot(pt.x - this.pointerDownPos.x, pt.y - this.pointerDownPos.y);
      const dur = performance.now() - this.pointerDownTime;
      if (dist <= 16 && dur < 420 && this.pointerDownTarget.location === 'grill') {
        this._flipMeat(this.pointerDownTarget.item);
      }
    }

    this.pointerDownTarget = null;
    this.pointerDownPos = null;
  }

  _flipMeat(item) {
    item.faceUp = 1 - item.faceUp;
    item.flipAnim = 1.0;
    const ing = INGREDIENTS_BY_ID[item.ingredientId];
    this.audio.playTongsClick();

    // Fresh sizzle burst if newly face-down side still has juices/rawness
    const newDownCook = item.sides[1 - item.faceUp];
    if (newDownCook < 125) {
      this.audio.playDropSizzle(ing.fatLevel, newDownCook < 40 ? 0.95 : 0.6);
      this.particles.spawnSmoke(item.x, item.y, 0.85, newDownCook > 118);
    }
  }

  _applySeasoningToItem(item, seasoningId) {
    const s = SEASONINGS_BY_ID[seasoningId];
    if (!s) return;

    const alreadyHad = item.seasonings.includes(seasoningId);
    if (!alreadyHad) {
      item.seasonings.push(seasoningId);
    }
    item.bounceAnim = 1.0;

    if (s.type === 'brush') {
      this.audio.playBrushSauce(!item.onPlate);
      this.particles.spawnSeasoningBurst(item.x, item.y, s.accent, 10, true);
      if (!item.onPlate) {
        this.particles.spawnSmoke(item.x, item.y, 0.9, false);
      }
    } else if (s.type === 'squeeze') {
      this.audio.playLemonSqueeze();
      this.particles.spawnSeasoningBurst(item.x, item.y, '#fff59d', 12, true);
    } else {
      this.audio.playShakeSpice();
      this.particles.spawnSeasoningBurst(item.x, item.y, s.color, 14, false);
    }

    const actionWord = s.type === 'brush' ? '刷上' : s.type === 'squeeze' ? '擠上' : '撒上';
    this.particles.spawnPopup(
      item.x,
      item.y - 26,
      alreadyHad ? `再加一點${s.short}` : `${actionWord}${s.short}！`,
      '#ffe8b3',
      0.86
    );
  }

  _finishDrag(item, origin) {
    const x = item.x;
    const y = item.y;
    const ing = INGREDIENTS_BY_ID[item.ingredientId];

    // 1. Dropped into Tasting / Discard Bowl?
    if (this.renderer.isInsideBowl(x, y, 22)) {
      this._removeFromLists(item.uid);
      const avg = (item.sides[0] + item.sides[1]) * 0.5;
      const isGoodEat = avg >= 40 && avg <= 125;
      this.audio.playTrashOrEat(isGoodEat);
      const { bowl } = this.renderer.layout;
      this.particles.spawnPopup(
        bowl.x,
        bowl.y - 22,
        isGoodEat ? '偷吃一口，好香！' : avg > 125 ? '丟棄烤焦肉' : '放回清理',
        isGoodEat ? '#ffd54f' : '#cfd8dc',
        0.92
      );
      this._notifyHUD();
      return;
    }

    // 2. Dropped onto Ceramic Serving Plate?
    if (this.renderer.isInsidePlate(x, y, 26)) {
      if (origin.from === 'tray') {
        // Don't serve raw meat straight from tray without touching grill (friendly nudge)
        const { plate } = this.renderer.layout;
        this.particles.spawnPopup(plate.x, plate.y - 20, '先放上烤網烤熟喔！', '#ffcc80', 0.9);
        return;
      }
      if (this.plateItems.length >= 4 && origin.from !== 'plate') {
        this._restoreDragOrigin(item, origin);
        this.particles.spawnPopup(this.renderer.layout.plate.x, this.renderer.layout.plate.y - 20, '餐盤滿了！請先上菜', '#ffcc80', 0.9);
        return;
      }

      this._removeFromLists(item.uid);
      item.onPlate = true;
      item.bounceAnim = 0.85;
      this.plateItems.push(item);
      this._relayoutPlateItems();
      this.audio.playPlateClink();
      this._notifyHUD();
      return;
    }

    // 3. Dropped onto the Charcoal Grill?
    if (this.renderer.isInsideGrill(x, y, 0.88)) {
      if (origin.from === 'tray' && this.grillItems.length >= 7) {
        this.particles.spawnPopup(x, y - 20, '烤網滿囉！', '#ffcc80', 0.9);
        return;
      }

      // Clamp gracefully inside usable grill grate
      const { grill } = this.renderer.layout;
      const dx = x - grill.x;
      const dy = y - grill.y;
      const dist = Math.hypot(dx, dy);
      const maxD = grill.r * 0.76;
      if (dist > maxD) {
        item.x = grill.x + (dx / dist) * maxD;
        item.y = grill.y + (dy / dist) * maxD;
      }

      this._removeFromLists(item.uid);
      item.onPlate = false;
      item.bounceAnim = 0.7;
      this.grillItems.push(item);

      if (origin.from !== 'grill') {
        this.audio.playDropSizzle(ing.fatLevel, 1.0);
        for (let i = 0; i < 3; i++) {
          this.particles.spawnSmoke(item.x, item.y, 0.85, false);
        }
      } else {
        // Moved between hot center & warm edge zone
        const heat = this.renderer.getHeatAt(item.x, item.y);
        if (heat < 0.55) {
          this.particles.spawnPopup(item.x, item.y - 22, '邊緣微火保溫', '#ffe0b2', 0.82);
        }
      }
      this._notifyHUD();
      return;
    }

    // 4. Dropped nowhere valid -> restore gently
    if (origin.from !== 'tray') {
      this._restoreDragOrigin(item, origin);
    }
  }

  _removeFromLists(uid) {
    this.grillItems = this.grillItems.filter((m) => m.uid !== uid);
    this.plateItems = this.plateItems.filter((m) => m.uid !== uid);
  }

  _restoreDragOrigin(item, origin) {
    item.x = origin.x;
    item.y = origin.y;
    item.onPlate = origin.onPlate;
    if (origin.from === 'plate') {
      this._relayoutPlateItems();
    }
  }

  _relayoutPlateItems() {
    const { plate } = this.renderer.layout;
    const count = this.plateItems.length;
    if (count === 0) return;

    if (count === 1) {
      this.plateItems[0].x = plate.x;
      this.plateItems[0].y = plate.y;
      this.plateItems[0].angle = -0.05;
    } else if (count === 2) {
      this.plateItems[0].x = plate.x - plate.w * 0.19;
      this.plateItems[0].y = plate.y - plate.h * 0.04;
      this.plateItems[0].angle = -0.14;
      this.plateItems[1].x = plate.x + plate.w * 0.19;
      this.plateItems[1].y = plate.y + plate.h * 0.05;
      this.plateItems[1].angle = 0.12;
    } else {
      const cols = count === 3 ? [-0.25, 0, 0.25] : [-0.24, 0.24, -0.2, 0.2];
      const rows = count === 3 ? [-0.08, 0.10, -0.06] : [-0.17, -0.17, 0.17, 0.17];
      this.plateItems.forEach((m, idx) => {
        m.x = plate.x + plate.w * (cols[idx] || 0);
        m.y = plate.y + plate.h * (rows[idx] || 0);
        m.angle = (idx % 2 === 0 ? -1 : 1) * 0.1;
      });
    }
  }

  _notifyHUD() {
    if (this.callbacks.onHUDUpdate) {
      this.callbacks.onHUDUpdate({
        mode: this.mode,
        day: STAGES[this.stageIndex].day,
        stageTitle: STAGES[this.stageIndex].title,
        orderIndex: this.orderIndex,
        totalOrders: this.totalOrders,
        servedCount: this.servedCount,
        sessionCoins: this.sessionCoins,
        streak: this.streak,
        plateCount: this.plateItems.length,
        requiredCount: this.currentOrder ? this.currentOrder.items.length : 0,
      });
    }
  }
}
