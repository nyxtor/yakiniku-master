// 核心遊戲引擎：多客並進（最多 3 客）、任務耐心時間條、無限無壓力多客、自動最急匹配、進貨成本與破產機制
import {
  INGREDIENTS,
  INGREDIENTS_BY_ID,
  SEASONINGS,
  SEASONINGS_BY_ID,
  DONENESS_BY_ID,
  STAGES,
  CUSTOMERS,
  getCheapestUnlockedMeatCost,
} from './config.js?v=20261230b';
import { ParticleSystem } from './particles.js?v=20261230b';
import { GrillRenderer } from './grillRenderer.js?v=20261230b';

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getOrderSignature(items) {
  return items
    .map((it) => `${it.ingredientId}:${it.targetDoneness}:${[...it.seasonings].sort().join('+')}`)
    .sort()
    .join('|');
}

function getIngredientMultisetKey(ingredientIds) {
  return [...ingredientIds].sort().join(',');
}

function isSubsetMultiset(plateIds, orderIds) {
  if (plateIds.length === 0 || plateIds.length > orderIds.length) return false;
  const counts = {};
  for (const id of orderIds) counts[id] = (counts[id] || 0) + 1;
  for (const id of plateIds) {
    if (!counts[id]) return false;
    counts[id]--;
  }
  return true;
}

export class YakinikuGame {
  constructor(canvas, assets, audio, saveData, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.audio = audio;
    this.saveData = saveData;
    this.callbacks = callbacks || {};

    this.particles = new ParticleSystem();
    this.renderer = new GrillRenderer(assets);

    this.running = false;
    this.paused = false;
    this.mode = 'mission'; // 'mission' | 'endless'
    this.stageIndex = 0;
    this.uidCounter = 1;
    this.orderUidCounter = 1;

    // Playfield entities
    this.grillItems = [];
    this.plateItems = [];
    this.activeTool = 'tongs';
    this.showDonenessHint = true;

    // Multi-customer seating state (1..3 seats)
    this.maxSeats = 1;
    this.seats = [null];
    this.spawnedOrders = 0;
    this.resolvedOrders = 0;
    this.totalOrders = 4;
    this.spawnTimer = 0;
    this.timerUiAccumulator = 0;

    // Session metrics
    this.sessionCoins = 0;
    this.sessionScores = [];
    this.servedCount = 0;
    this.timeoutCount = 0;
    this.streak = 0;
    this.bestSessionStreak = 0;

    // Pointer / drag state
    this.pointer = { x: 0, y: 0, visible: false, isDown: false, isTouch: false };
    this.draggingItem = null;
    this.dragOrigin = null;
    this.pointerDownPos = null;
    this.pointerDownTime = 0;
    this.pointerDownTarget = null;
    this.lastSeasonHitUid = null;
    this.lastSeasonHitTime = 0;

    // Loop timers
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

  setPaused(paused) {
    this.paused = paused;
    if (this.running) {
      this.audio.setGrillActive(!paused);
    }
    if (!paused) {
      this.lastFrameTime = performance.now();
    }
  }

  getUpgrades() {
    return this.saveData?.upgrades || { stove: 1, grate: 1, decor: 1 };
  }

  getMaxGrillCapacity() {
    const grateLv = this.getUpgrades().grate || 1;
    return grateLv >= 2 ? 7 : 5;
  }

  setActiveTool(toolId) {
    this.activeTool = toolId;
    if (this.callbacks.onToolChange) {
      this.callbacks.onToolChange(toolId);
    }
  }

  getUnlockedIngredients() {
    const owned = new Set(this.saveData?.unlockedIngredients || []);
    return INGREDIENTS.filter((i) => i.unlockCost === 0 || owned.has(i.id));
  }

  getUnlockedSeasonings() {
    const owned = new Set(this.saveData?.unlockedSeasonings || []);
    return SEASONINGS.filter((s) => s.unlockCost === 0 || owned.has(s.id));
  }

  startSession(mode, stageIndex = 0) {
    this.mode = mode;
    this.stageIndex = Math.max(0, Math.min(STAGES.length - 1, stageIndex));
    this.grillItems = [];
    this.plateItems = [];
    this.particles.clear();
    this.setActiveTool('tongs');

    const stage = STAGES[this.stageIndex];
    this.maxSeats = mode === 'mission' ? stage.maxConcurrent : 3;
    this.seats = new Array(this.maxSeats).fill(null);

    this.spawnedOrders = 0;
    this.resolvedOrders = 0;
    this.totalOrders = mode === 'mission' ? stage.ordersCount : Infinity;
    this.sessionCoins = 0;
    this.sessionScores = [];
    this.servedCount = 0;
    this.timeoutCount = 0;
    this.streak = 0;
    this.bestSessionStreak = 0;
    this.draggingItem = null;
    this.timerUiAccumulator = 0;

    this.running = true;
    this.paused = false;
    this.audio.unlock();
    this.audio.setGrillActive(true);

    this.resize();
    if (this.checkBankruptcy()) return;

    // Initial customer seating:
    // Mission: seat 1 arrives immediately; subsequent seats arrive smoothly at stage.spawnInterval
    // Endless: 2 customers arrive right away, 3rd arrives ~4s later (zero timer stress!)
    this._spawnCustomerIntoSeat(0, true);
    if (mode === 'endless' && this.maxSeats >= 2) {
      this._spawnCustomerIntoSeat(1, true);
      this.spawnTimer = 4.0;
    } else {
      this.spawnTimer = mode === 'mission' ? Math.max(5.5, stage.spawnInterval) : 4.0;
    }

    this._notifySeats();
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

  checkBankruptcy() {
    const cheapest = getCheapestUnlockedMeatCost(this.saveData);
    if (this.saveData.coins < cheapest && this.grillItems.length === 0 && this.plateItems.length === 0) {
      this.stopSession();
      this.audio.playGameOver();
      if (this.callbacks.onBankrupt) {
        this.callbacks.onBankrupt({
          remainingCoins: this.saveData.coins,
          cheapestCost: cheapest,
          servedTotal: this.saveData.totalServedAllModes || 0,
          bestStreak: this.saveData.endlessBestStreak || 0,
          totalEarned: this.saveData.totalEarned || 0,
          upgrades: { ...this.getUpgrades() },
        });
      }
      return true;
    }
    return false;
  }

  _spendMeatCost(ing, x, y) {
    if (this.saveData.coins < ing.cost) {
      this.audio.playLockedTap();
      this.particles.spawnPopup(x, y - 16, `資金不足！進貨需 ¥${ing.cost}`, '#ff8a80', 0.92);
      return false;
    }
    this.saveData.coins -= ing.cost;
    this.saveData.totalSpentOnMeat = (this.saveData.totalSpentOnMeat || 0) + ing.cost;
    if (this.callbacks.onCoinsChanged) {
      this.callbacks.onCoinsChanged();
    }
    this.particles.spawnPopup(x, y - 34, `-¥${ing.cost}`, '#ff8a80', 0.9);
    this._notifyHUD();
    return true;
  }

  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prevGrill = { ...this.renderer.layout.grill };
    const layout = this.renderer.computeLayout(w, h);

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

  spawnIngredientOnGrill(ingredientId) {
    if (!this.running || this.paused) return false;
    this.audio.unlock();
    const ing = INGREDIENTS_BY_ID[ingredientId];
    if (!ing) return false;

    const maxCap = this.getMaxGrillCapacity();
    if (this.grillItems.length >= maxCap) {
      this.particles.spawnPopup(
        this.renderer.layout.grill.x,
        this.renderer.layout.grill.y,
        `烤網滿囉（上限 ${maxCap} 塊）！`,
        '#ffcc80',
        0.95
      );
      return false;
    }

    const pos = this._findOpenGrillSpot();
    if (!this._spendMeatCost(ing, pos.x, pos.y)) return false;

    const item = this._createMeatEntity(ingredientId, pos.x, pos.y);
    this.grillItems.push(item);

    this.audio.playDropSizzle(ing.fatLevel, 1.0);
    for (let i = 0; i < 4; i++) {
      this.particles.spawnSmoke(pos.x, pos.y, 0.9, false);
    }
    return true;
  }

  startTrayIngredientDrag(ingredientId, clientX, clientY, isTouch) {
    if (!this.running || this.paused) return;
    this.audio.unlock();
    const ing = INGREDIENTS_BY_ID[ingredientId];
    if (!ing) return;

    const pt = this._clientToCanvas(clientX, clientY);
    if (this.saveData.coins < ing.cost) {
      this.audio.playLockedTap();
      this.particles.spawnPopup(
        this.renderer.layout.grill.x,
        this.renderer.layout.grill.y,
        `資金不足！進貨${ing.name}需 ¥${ing.cost}`,
        '#ff8a80',
        0.92
      );
      return;
    }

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

  // ---- Auto-Matching Logic for Multi-Customer Serving ----

  _quickSeasoningAffinity(order, plated) {
    // Score how closely plated seasonings match this customer's requested seasonings
    const used = new Set();
    let score = 0;
    for (const req of order.items) {
      let best = -1;
      let bestIdx = -1;
      for (let i = 0; i < plated.length; i++) {
        if (used.has(i) || plated[i].ingredientId !== req.ingredientId) continue;
        const reqSet = new Set(req.seasonings);
        const hasSet = new Set(plated[i].seasonings);
        let hits = 0;
        let extras = 0;
        for (const s of reqSet) if (hasSet.has(s)) hits++;
        for (const s of hasSet) if (!reqSet.has(s)) extras++;
        const sScore = reqSet.size === 0 ? (hasSet.size === 0 ? 2 : 0) : hits * 2 - extras;
        if (sScore > best) {
          best = sScore;
          bestIdx = i;
        }
      }
      if (bestIdx !== -1) {
        used.add(bestIdx);
        score += Math.max(0, best);
      }
    }
    return score;
  }

  getPlateMatchInfo(preferredSeatIndex = null) {
    const waitingOrders = this.seats.filter((s) => s && s.state === 'waiting');
    if (this.plateItems.length === 0) {
      return {
        status: 'empty',
        targetOrder: null,
        ready: false,
        label: '端給客人',
        subLabel: '',
        matchedSeatIndices: [],
      };
    }

    const plateIds = this.plateItems.map((p) => p.ingredientId);
    const plateKey = getIngredientMultisetKey(plateIds);
    const hasRaw = this.plateItems.some((p) => Math.max(p.sides[0], p.sides[1]) < 28 && (p.sides[0] + p.sides[1]) * 0.5 < 24);

    // 1. Exact complete ingredient matches (all requested meats for that customer are on the plate!)
    const exactMatches = waitingOrders.filter(
      (o) => getIngredientMultisetKey(o.items.map((it) => it.ingredientId)) === plateKey
    );

    if (exactMatches.length > 0) {
      exactMatches.sort((a, b) => {
        if (preferredSeatIndex !== null) {
          if (a.seatIndex === preferredSeatIndex && b.seatIndex !== preferredSeatIndex) return -1;
          if (b.seatIndex === preferredSeatIndex && a.seatIndex !== preferredSeatIndex) return 1;
        }
        // Prefer better seasoning match if two orders differ in sauce;
        // if identical orders (same affinity), ALWAYS deliver to lowest remaining time first!
        const affDiff = this._quickSeasoningAffinity(b, this.plateItems) - this._quickSeasoningAffinity(a, this.plateItems);
        if (affDiff !== 0) return affDiff;
        if (a.hasTimer && b.hasTimer && Math.abs(a.timeLeft - b.timeLeft) > 0.05) {
          return a.timeLeft - b.timeLeft;
        }
        return a.orderNumber - b.orderNumber;
      });

      const best = exactMatches[0];
      if (hasRaw) {
        return {
          status: 'raw',
          targetOrder: best,
          ready: false,
          label: '還沒烤熟喔',
          subLabel: `${this.plateItems.length}/${best.items.length}`,
          matchedSeatIndices: exactMatches.map((o) => o.seatIndex),
        };
      }

      return {
        status: 'ready',
        targetOrder: best,
        ready: true,
        label: `端給 ${best.customer.name}`,
        subLabel: `${best.items.length}/${best.items.length}`,
        matchedSeatIndices: exactMatches.map((o) => o.seatIndex),
      };
    }

    // 2. Partial match: player has placed some items of a multi-item order (require finishing all meats first!)
    const partialMatches = waitingOrders.filter((o) =>
      isSubsetMultiset(plateIds, o.items.map((it) => it.ingredientId))
    );
    if (partialMatches.length > 0) {
      partialMatches.sort((a, b) => {
        if (a.hasTimer && b.hasTimer && Math.abs(a.timeLeft - b.timeLeft) > 0.05) {
          return a.timeLeft - b.timeLeft;
        }
        return a.orderNumber - b.orderNumber;
      });
      const partial = partialMatches[0];
      return {
        status: 'partial',
        targetOrder: partial,
        ready: false,
        label: `還差 ${partial.items.length - this.plateItems.length} 份`,
        subLabel: `${this.plateItems.length}/${partial.items.length}`,
        matchedSeatIndices: partialMatches.map((o) => o.seatIndex),
      };
    }

    // 3. No matching order on the counter
    return {
      status: 'mismatch',
      targetOrder: null,
      ready: false,
      label: '品項不符',
      subLabel: `${this.plateItems.length}`,
      matchedSeatIndices: [],
    };
  }

  servePlate(preferredSeatIndex = null) {
    if (!this.running || this.paused) return;
    this.audio.unlock();
    const { plate } = this.renderer.layout;

    const match = this.getPlateMatchInfo(preferredSeatIndex);
    if (!match.ready || !match.targetOrder) {
      let msg = '請先把烤好的肉放到出餐盤！';
      if (match.status === 'raw') msg = '還有生肉沒烤熟喔！先放回烤網';
      else if (match.status === 'partial') msg = '請把該位客人點的肉都烤好擺盤再出餐！';
      else if (match.status === 'mismatch') msg = '餐盤品項與客人點單不符，請調整或清空';
      this.audio.playLockedTap();
      this.particles.spawnPopup(plate.x, plate.y - 24, msg, '#ffcc80', 0.9);
      return;
    }

    const order = match.targetOrder;
    const evaluation = this._evaluateOrder(order, this.plateItems);
    this.audio.playServeResult(evaluation.score);

    this.sessionCoins += evaluation.earnedCoins;
    this.sessionScores.push(evaluation.score);
    this.servedCount++;
    this.resolvedOrders++;

    if (evaluation.score >= 75) {
      this.streak++;
      if (this.streak > this.bestSessionStreak) {
        this.bestSessionStreak = this.streak;
      }
    } else {
      this.streak = 0;
    }

    const popupColor =
      evaluation.score >= 90
        ? '#ffd54f'
        : evaluation.score >= 75
          ? '#a5d6a7'
          : evaluation.score >= 55
            ? '#ffe082'
            : '#ff8a65';
    this.particles.spawnPopup(
      plate.x,
      plate.y - 34,
      `${evaluation.title} +¥${evaluation.earnedCoins}`,
      popupColor,
      1.1
    );

    // Transition that customer seat into brief joyful reaction while other seats continue smoothly!
    order.state = 'reacting';
    order.mood = evaluation.score >= 75 ? 'happy' : evaluation.score < 55 ? 'bad' : 'normal';
    order.reactionText = `${evaluation.title} +¥${evaluation.earnedCoins}`;
    order.reactTimer = 1.25;

    this.plateItems = [];

    if (this.callbacks.onOrderEvaluated) {
      this.callbacks.onOrderEvaluated(evaluation, order);
    }
    this._notifySeats();
    this._notifyHUD();
  }

  clearPlateToTrash() {
    if (this.plateItems.length === 0) return;
    this.audio.playTrashOrEat(false);
    const { plate } = this.renderer.layout;
    this.plateItems = [];
    this.particles.spawnPopup(plate.x, plate.y, '已清空出餐盤（成本認賠）', '#ffab91', 0.88);
    this._notifySeats();
    this._notifyHUD();
    this.checkBankruptcy();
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

  _spawnCustomerIntoSeat(seatIndex, isInitial = false) {
    if (this.mode === 'mission' && this.spawnedOrders >= this.totalOrders) return false;
    this.spawnedOrders++;

    const unlockedIngs = this.getUnlockedIngredients();
    const unlockedSeasons = this.getUnlockedSeasonings();
    const unlockedSeasonIds = new Set(unlockedSeasons.map((s) => s.id));

    // Existing orders & customers for duplicate avoidance!
    const existingOrders = this.seats.filter((s) => s && s.state === 'waiting');
    const existingFullSigs = new Set(existingOrders.map((s) => s.signature));
    const existingIngSigs = new Set(existingOrders.map((s) => getIngredientMultisetKey(s.items.map((it) => it.ingredientId))));
    const existingCustIds = new Set(this.seats.filter(Boolean).map((s) => s.customer.id));

    // Available purchasing power so customer never orders above working capital
    let inPlayValue = 0;
    for (const m of [...this.grillItems, ...this.plateItems]) {
      const maxS = Math.max(m.sides[0], m.sides[1]);
      if (maxS < 138) {
        inPlayValue += INGREDIENTS_BY_ID[m.ingredientId]?.cost || 0;
      }
    }
    const totalBudget = Math.max(getCheapestUnlockedMeatCost(this.saveData), this.saveData.coins + inPlayValue);

    let maxItems = 2;
    let twoItemChance = 0.42;
    let twoSeasonChance = 0.45;
    let plainChance = 0.10;

    if (this.mode === 'mission') {
      const st = STAGES[this.stageIndex];
      maxItems = st.maxItemsPerOrder;
      twoItemChance = st.twoItemChance;
      twoSeasonChance = st.twoSeasoningChance;
      plainChance = st.plainChance;
    } else {
      maxItems = 2;
      twoItemChance = this.servedCount >= 2 ? 0.42 : 0.25;
      twoSeasonChance = 0.45;
      plainChance = 0.12;
    }

    const buildCandidateItems = () => {
      let itemCount = 1;
      if (maxItems >= 2 && Math.random() < twoItemChance) {
        itemCount = 2;
      }
      let remainingBudget = totalBudget;
      const items = [];
      for (let i = 0; i < itemCount; i++) {
        const affordableIngs = unlockedIngs.filter((ing) => ing.cost <= remainingBudget);
        if (affordableIngs.length === 0) {
          if (items.length === 0) {
            const cheapest = [...unlockedIngs].sort((a, b) => a.cost - b.cost)[0];
            affordableIngs.push(cheapest);
          } else {
            break;
          }
        }
        const ing = pickRandom(affordableIngs);
        remainingBudget = Math.max(0, remainingBudget - ing.cost);
        const targetDoneness = pickRandom(ing.idealDoneness);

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
            const others = unlockedSeasons.filter(
              (s) => s.id !== s1.id && !(s.type === 'brush' && s1.type === 'brush')
            );
            if (others.length > 0) chosenSeasonings.push(pickRandom(others).id);
          }
        }

        items.push({
          ingredientId: ing.id,
          targetDoneness,
          seasonings: chosenSeasonings,
        });
      }
      return items;
    };

    // Roll up to 14 times to strongly avoid duplicate orders across seated customers!
    let bestItems = null;
    let bestSig = '';
    for (let attempt = 0; attempt < 14; attempt++) {
      const cand = buildCandidateItems();
      const fullSig = getOrderSignature(cand);
      const ingSig = getIngredientMultisetKey(cand.map((it) => it.ingredientId));
      bestItems = cand;
      bestSig = fullSig;
      if (!existingFullSigs.has(fullSig) && (!existingIngSigs.has(ingSig) || attempt >= 6)) {
        break;
      }
    }

    // Pick a customer avatar not currently seated if possible
    const availCustomers = CUSTOMERS.filter((c) => !existingCustIds.has(c.id));
    const customer = pickRandom(availCustomers.length > 0 ? availCustomers : CUSTOMERS);

    // Patience duration (Mission Mode only; Decor Lv.2 +15%, Lv.3 +30%!)
    const hasTimer = this.mode === 'mission';
    let maxTime = Infinity;
    if (hasTimer) {
      const st = STAGES[this.stageIndex];
      const decorLv = this.getUpgrades().decor || 1;
      const decorPatienceMult = decorLv >= 3 ? 1.30 : decorLv === 2 ? 1.15 : 1.0;
      const extraItemSec = (bestItems.length - 1) * 20;
      maxTime = Math.round((st.basePatience + extraItemSec) * decorPatienceMult);
    }

    this.seats[seatIndex] = {
      uid: this.orderUidCounter++,
      seatIndex,
      orderNumber: this.spawnedOrders,
      customer,
      items: bestItems,
      signature: bestSig,
      state: 'waiting',
      mood: 'normal',
      reactionText: '',
      hasTimer,
      timeLeft: maxTime,
      maxTime,
      reactTimer: 0,
    };

    if (!isInitial) {
      this.audio.playCustomerArrive();
    }
    return true;
  }

  _evaluateOrder(order, plated) {
    const reqs = order.items;
    const usedPlated = new Set();
    const upgrades = this.getUpgrades();
    const decorMult = upgrades.decor >= 3 ? 1.30 : upgrades.decor === 2 ? 1.15 : 1.0;

    let totalScore = 0;
    let totalEarned = 0;
    let matchedCount = 0;
    const notes = [];

    for (const req of reqs) {
      const ing = INGREDIENTS_BY_ID[req.ingredientId];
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
        matchedCount++;
        totalScore += bestItemScore;
        if (bestItemNote) notes.push(bestItemNote);

        let itemMult;
        if (bestItemScore >= 90) {
          itemMult = 1.30 + (upgrades.stove >= 3 ? 0.20 : 0);
        } else if (bestItemScore >= 75) {
          itemMult = 1.00;
        } else if (bestItemScore >= 55) {
          itemMult = 0.72;
        } else {
          itemMult = 0.25;
        }

        let itemSeasonBonus = 0;
        for (const sId of req.seasonings) {
          const s = SEASONINGS_BY_ID[sId];
          if (s && s.bonusTip) itemSeasonBonus = Math.max(itemSeasonBonus, s.bonusTip);
        }
        const effectiveBonus = bestItemScore >= 55 ? itemSeasonBonus : 0;
        totalEarned += ing.price * (itemMult + effectiveBonus);
      } else {
        notes.push(`缺少 ${ing.name}（未付款）`);
      }
    }

    const extraCount = plated.length - usedPlated.size;
    let avgScore = Math.round(totalScore / Math.max(1, reqs.length));
    if (extraCount > 0) {
      avgScore = Math.max(0, avgScore - extraCount * 10);
      notes.push(matchedCount === 0 ? '送錯餐點囉！' : `多放了 ${extraCount} 件錯菜`);
    }

    let title, reaction;
    if (matchedCount === 0) {
      title = '送錯餐點…';
      reaction = pickRandom(order.customer.bad);
    } else if (avgScore >= 90) {
      title = '職人絕品！';
      reaction = pickRandom(order.customer.happy);
    } else if (avgScore >= 75) {
      title = '美味滿分！';
      reaction = pickRandom(order.customer.happy);
    } else if (avgScore >= 55) {
      title = '普通微利～';
      reaction = pickRandom(order.customer.okay);
    } else {
      title = '烤砸虧本…';
      reaction = pickRandom(order.customer.bad);
    }

    const streakBonus =
      this.streak >= 2 && avgScore >= 75 && matchedCount === reqs.length
        ? Math.min(75, this.streak * 12)
        : 0;
    const earnedCoins = matchedCount === 0 ? 0 : Math.round((totalEarned + streakBonus) * decorMult);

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

    const stoveLv = this.getUpgrades().stove || 1;
    const extraTol = stoveLv >= 2 ? 6 : 0;
    let cookScore = 55;
    let note = '';

    if (maxSide >= 140) {
      cookScore = 10;
      note = '烤焦了！';
    } else if (avg < 24) {
      cookScore = 8;
      note = '還是生的喔！';
    } else if (avg >= targetInfo.min - 4 - extraTol && avg <= targetInfo.max + 4 + extraTol) {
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
      for (const sId of reqSet) if (hasSet.has(sId)) matched++;
      let extra = 0;
      for (const sId of hasSet) if (!reqSet.has(sId)) extra++;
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
        timeouts: this.timeoutCount,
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
    if (!this.paused) {
      this.elapsedTime += dt;
      this._update(dt);
    }
    this.renderer.render(
      this.ctx,
      {
        grillItems: this.grillItems,
        plateItems: this.plateItems,
        draggingItem: this.draggingItem,
        activeTool: this.activeTool,
        showDonenessHint: this.showDonenessHint,
        pointer: this.pointer,
        upgrades: this.getUpgrades(),
      },
      this.particles,
      this.elapsedTime
    );

    this.rafId = requestAnimationFrame((t) => this._loop(t));
  }

  _update(dt) {
    // 1. Multi-customer patience timers, reactions, and arrivals
    let seatsChanged = false;
    let anyTimerActive = false;

    for (let i = 0; i < this.seats.length; i++) {
      const o = this.seats[i];
      if (!o) continue;

      if (o.state === 'waiting' && o.hasTimer) {
        anyTimerActive = true;
        o.timeLeft = Math.max(0, o.timeLeft - dt);
        if (o.timeLeft <= 0) {
          // Customer patiently waited too long -> leaves politely without penalty fine
          o.state = 'reacting';
          o.mood = 'bad';
          o.reactionText = '等太久先走囉…';
          o.reactTimer = 1.3;
          this.sessionScores.push(0);
          this.resolvedOrders++;
          this.timeoutCount++;
          this.streak = 0;
          this.audio.playServeResult(25);
          if (this.callbacks.onCustomerTimeout) {
            this.callbacks.onCustomerTimeout(o);
          }
          seatsChanged = true;
        }
      } else if (o.state === 'reacting') {
        o.reactTimer -= dt;
        if (o.reactTimer <= 0) {
          this.seats[i] = null;
          seatsChanged = true;
        }
      }
    }

    // Check Mission Day completion once all orders are resolved & reactions finished
    if (this.mode === 'mission' && this.resolvedOrders >= this.totalOrders && this.seats.every((s) => s === null)) {
      this._completeMissionStage();
      return;
    }

    // Spawn new customers into empty seats smoothly
    const emptyIdx = this.seats.findIndex((s) => s === null);
    const canSpawnMore = emptyIdx !== -1 && (this.mode === 'endless' || this.spawnedOrders < this.totalOrders);
    if (canSpawnMore) {
      const occupiedCount = this.seats.filter((s) => s !== null).length;
      if (occupiedCount === 0 && this.spawnTimer > 0.85) {
        this.spawnTimer = 0.85;
      }
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        if (!this.checkBankruptcy()) {
          this._spawnCustomerIntoSeat(emptyIdx, false);
          seatsChanged = true;
          this.spawnTimer =
            this.mode === 'mission'
              ? STAGES[this.stageIndex].spawnInterval
              : 4.5 + Math.random() * 2.0;
        } else {
          return;
        }
      }
    }

    if (seatsChanged) {
      this._notifySeats();
      this._notifyHUD();
      if (this.checkBankruptcy()) return;
    }

    if (anyTimerActive) {
      this.timerUiAccumulator += dt;
      if (this.timerUiAccumulator >= 0.1) {
        this.timerUiAccumulator = 0;
        if (this.callbacks.onTimersTick) {
          this.callbacks.onTimersTick(this.seats);
        }
      }
    }

    // 2. Ambient glowing sparks rising gently from the Binchotan charcoal
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      const { grill } = this.renderer.layout;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * grill.r * 0.58;
      this.particles.spawnSpark(grill.x + Math.cos(a) * r, grill.y + Math.sin(a) * r);
      this.sparkTimer = 0.25 + Math.random() * 0.55;
    }

    // 3. Cooking physics & sizzling audio
    let totalSizzle = 0;
    let totalFatWeight = 0;
    let fatCount = 0;
    let hottestItem = 0;
    const upgrades = this.getUpgrades();
    // Stove Lv.2 +12% heat conduction, Lv.3 +22% heat conduction (super helpful with 3 customers!)
    const stoveSpeedMult = upgrades.stove >= 3 ? 1.22 : upgrades.stove === 2 ? 1.12 : 1.0;

    for (const item of this.grillItems) {
      if (item.flipAnim > 0) item.flipAnim = Math.max(0, item.flipAnim - dt * 3.8);
      if (item.bounceAnim > 0) item.bounceAnim = Math.max(0, item.bounceAnim - dt * 4.5);

      if (this.draggingItem && this.draggingItem.uid === item.uid) continue;

      const ing = INGREDIENTS_BY_ID[item.ingredientId];
      const heat = this.renderer.getHeatAt(item.x, item.y);
      if (heat <= 0) continue;

      const downSide = 1 - item.faceUp;
      const upSide = item.faceUp;
      const prevDown = item.sides[downSide];

      const overcookSlow = upgrades.grate >= 3 && item.sides[downSide] > 105 ? 0.65 : 1.0;
      const maxCap = upgrades.stove >= 3 && heat < 0.50 ? 112 : 165;

      const nextDown = item.sides[downSide] + ing.cookRate * heat * stoveSpeedMult * overcookSlow * dt;
      item.sides[downSide] = item.sides[downSide] > maxCap ? item.sides[downSide] : Math.min(maxCap, nextDown);
      const nextUp = item.sides[upSide] + ing.cookRate * heat * stoveSpeedMult * 0.085 * overcookSlow * dt;
      item.sides[upSide] = item.sides[upSide] > maxCap ? item.sides[upSide] : Math.min(maxCap, nextUp);

      const maxSide = Math.max(item.sides[0], item.sides[1]);
      if (maxSide > hottestItem) hottestItem = maxSide;

      const juiceFactor = maxSide > 142 ? 0.35 : 1.0;
      totalSizzle += heat * (0.28 + 0.32 * ing.fatLevel) * juiceFactor;
      totalFatWeight += ing.fatLevel;
      fatCount++;

      item.smokeTimer -= dt * (0.6 + heat * 1.15);
      if (item.smokeTimer <= 0) {
        const isBurnt = maxSide > 122;
        this.particles.spawnSmoke(item.x, item.y, heat * ing.fatLevel, isBurnt);
        item.smokeTimer = isBurnt ? 0.16 + Math.random() * 0.14 : 0.34 + Math.random() * 0.32;
      }

      if (maxSide > 16 && maxSide < 138) {
        item.bubbleTimer -= dt * (0.8 + heat * ing.fatLevel * 2.4);
        if (item.bubbleTimer <= 0) {
          const rx = (Math.random() - 0.5) * ing.width * 0.45;
          const ry = (Math.random() - 0.5) * ing.height * 0.45;
          this.particles.spawnOilBubble(item.x + rx, item.y + ry);
          item.bubbleTimer = 0.18 + Math.random() * 0.25;
        }
      }

      if (prevDown < 138 && item.sides[downSide] >= 138) {
        this.particles.spawnPopup(item.x, item.y - 24, '焦掉啦！', '#ff7043', 0.92);
      }
    }

    for (const item of this.plateItems) {
      if (item.bounceAnim > 0) item.bounceAnim = Math.max(0, item.bounceAnim - dt * 4.5);
    }

    this.particles.update(dt);
    this.audio.update(dt, {
      sizzleIntensity: Math.min(1, totalSizzle),
      fatRatio: fatCount > 0 ? totalFatWeight / fatCount : 0.5,
      hottestItem,
    });
  }

  // ---- Unified Pointer Events ----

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
    return { x: clientX - rect.left, y: clientY - rect.top };
  }

  _hitTestMeat(x, y, extraPad = 14) {
    const scaleFactor = this.renderer.layout.grill.r / 192;

    for (let i = this.grillItems.length - 1; i >= 0; i--) {
      const item = this.grillItems[i];
      const ing = INGREDIENTS_BY_ID[item.ingredientId];
      const rx = ing.width * scaleFactor * 0.52 + extraPad;
      const ry = ing.height * scaleFactor * 0.52 + extraPad;
      if (Math.abs(x - item.x) <= rx && Math.abs(y - item.y) <= ry) {
        return { item, location: 'grill', index: i };
      }
    }

    for (let i = this.plateItems.length - 1; i >= 0; i--) {
      const item = this.plateItems[i];
      const ing = INGREDIENTS_BY_ID[item.ingredientId];
      const rx = ing.width * scaleFactor * 0.84 * 0.54 + extraPad;
      const ry = ing.height * scaleFactor * 0.84 * 0.54 + extraPad;
      if (Math.abs(x - item.x) <= rx && Math.abs(y - item.y) <= ry) {
        return { item, location: 'plate', index: i };
      }
    }

    return null;
  }

  _onPointerDown(e) {
    if (!this.running || this.paused) return;
    e.preventDefault();
    this.audio.unlock();

    const isTouch = e.pointerType === 'touch';
    const pt = this._clientToCanvas(e.clientX, e.clientY);
    this.pointer = { x: pt.x, y: pt.y, visible: true, isDown: true, isTouch };
    this.pointerDownPos = { ...pt };
    this.pointerDownTime = performance.now();

    const hit = this._hitTestMeat(pt.x, pt.y, isTouch ? 18 : 10);

    if (this.activeTool !== 'tongs') {
      if (hit) {
        this._applySeasoningToItem(hit.item, this.activeTool);
        this.lastSeasonHitUid = hit.item.uid;
        this.lastSeasonHitTime = performance.now();
      }
      return;
    }

    this.pointerDownTarget = hit;
  }

  _onPointerMove(e) {
    if (!this.running || this.paused) return;
    const isTouch = e.pointerType === 'touch';
    const pt = this._clientToCanvas(e.clientX, e.clientY);
    this.pointer.x = pt.x;
    this.pointer.y = pt.y;
    this.pointer.isTouch = isTouch;
    this.pointer.visible = !isTouch || this.pointer.isDown;

    if (!this.pointer.isDown) return;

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

    if (!this.draggingItem && this.pointerDownTarget && this.pointerDownPos) {
      const dist = Math.hypot(pt.x - this.pointerDownPos.x, pt.y - this.pointerDownPos.y);
      if (dist > (isTouch ? 10 : 6)) {
        const { item, location } = this.pointerDownTarget;
        this.draggingItem = item;
        this.dragOrigin = { from: location, x: item.x, y: item.y, onPlate: item.onPlate };
        this.audio.playTongsClick();
      }
    }

    if (this.draggingItem) {
      const touchLiftY = isTouch ? -28 : 0;
      this.draggingItem.x = pt.x;
      this.draggingItem.y = pt.y + touchLiftY;
    }
  }

  _onPointerUp(e) {
    if (!this.running || this.paused) return;
    const isTouch = e.pointerType === 'touch';
    if (!this.pointer.isDown && !this.draggingItem) return;

    const pt = this._clientToCanvas(e.clientX, e.clientY);
    this.pointer.isDown = false;
    if (isTouch) this.pointer.visible = false;

    if (this.draggingItem) {
      this._finishDrag(this.draggingItem, this.dragOrigin);
      this.draggingItem = null;
      this.dragOrigin = null;
      this.pointerDownTarget = null;
      return;
    }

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
    if (!alreadyHad) item.seasonings.push(seasoningId);
    item.bounceAnim = 1.0;

    if (s.type === 'brush') {
      this.audio.playBrushSauce(!item.onPlate);
      this.particles.spawnSeasoningBurst(item.x, item.y, s.accent, 10, true);
      if (!item.onPlate) this.particles.spawnSmoke(item.x, item.y, 0.9, false);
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

    // Re-evaluate auto-match highlight if meat on plate just got seasoned
    if (item.onPlate) {
      this._notifySeats();
      this._notifyHUD();
    }
  }

  _finishDrag(item, origin) {
    const x = item.x;
    const y = item.y;
    const ing = INGREDIENTS_BY_ID[item.ingredientId];

    // 1. Dropped into Discard Bowl ("丟掉")
    if (this.renderer.isInsideBowl(x, y, 22)) {
      this._removeFromLists(item.uid);
      const avg = (item.sides[0] + item.sides[1]) * 0.5;
      this.audio.playTrashOrEat(false);
      const { bowl } = this.renderer.layout;
      this.particles.spawnPopup(
        bowl.x,
        bowl.y - 22,
        avg > 125 ? '烤焦丟掉（蝕本！）' : '丟掉食材（成本認賠）',
        '#ffab91',
        0.88
      );
      this._notifySeats();
      this._notifyHUD();
      this.checkBankruptcy();
      return;
    }

    // 2. Dropped onto Ceramic Serving Plate
    if (this.renderer.isInsidePlate(x, y, 26)) {
      if (origin.from === 'tray') {
        const { plate } = this.renderer.layout;
        this.particles.spawnPopup(plate.x, plate.y - 20, '先放上烤網烤熟喔！', '#ffcc80', 0.9);
        return;
      }
      if (this.plateItems.length >= 4 && origin.from !== 'plate') {
        this._restoreDragOrigin(item, origin);
        this.particles.spawnPopup(
          this.renderer.layout.plate.x,
          this.renderer.layout.plate.y - 20,
          '餐盤滿了！請先上菜',
          '#ffcc80',
          0.9
        );
        return;
      }

      this._removeFromLists(item.uid);
      item.onPlate = true;
      item.bounceAnim = 0.85;
      this.plateItems.push(item);
      this._relayoutPlateItems();
      this.audio.playPlateClink();
      this._notifySeats();
      this._notifyHUD();
      return;
    }

    // 3. Dropped onto the Charcoal Grill
    if (this.renderer.isInsideGrill(x, y, 0.88)) {
      const maxCap = this.getMaxGrillCapacity();
      if (origin.from === 'tray' && this.grillItems.length >= maxCap) {
        this.particles.spawnPopup(x, y - 20, `烤網滿囉（上限 ${maxCap} 塊）！`, '#ffcc80', 0.9);
        return;
      }

      const { grill } = this.renderer.layout;
      const dx = x - grill.x;
      const dy = y - grill.y;
      const dist = Math.hypot(dx, dy);
      const maxD = grill.r * 0.76;
      if (dist > maxD) {
        item.x = grill.x + (dx / dist) * maxD;
        item.y = grill.y + (dy / dist) * maxD;
      }

      if (origin.from === 'tray') {
        if (!this._spendMeatCost(ing, item.x, item.y)) return;
      }

      this._removeFromLists(item.uid);
      item.onPlate = false;
      item.bounceAnim = 0.7;
      this.grillItems.push(item);

      if (origin.from !== 'grill') {
        this.audio.playDropSizzle(ing.fatLevel, 1.0);
        for (let i = 0; i < 3; i++) this.particles.spawnSmoke(item.x, item.y, 0.85, false);
      } else {
        const heat = this.renderer.getHeatAt(item.x, item.y);
        if (heat < 0.55) {
          this.particles.spawnPopup(item.x, item.y - 22, '邊緣微火保溫', '#ffe0b2', 0.82);
        }
      }
      this._notifySeats();
      this._notifyHUD();
      return;
    }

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
    if (origin.from === 'plate') this._relayoutPlateItems();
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

  _notifySeats() {
    if (this.callbacks.onSeatsUpdate) {
      this.callbacks.onSeatsUpdate(this.seats, this.getPlateMatchInfo());
    }
  }

  _notifyHUD() {
    if (this.callbacks.onHUDUpdate) {
      const match = this.getPlateMatchInfo();
      const st = STAGES[this.stageIndex];
      this.callbacks.onHUDUpdate({
        mode: this.mode,
        day: st.day,
        rankLabel: st.rankLabel,
        stageTitle: st.title,
        shortTitle: st.shortTitle,
        resolvedOrders: this.resolvedOrders,
        totalOrders: this.totalOrders,
        servedCount: this.servedCount,
        sessionCoins: this.sessionCoins,
        streak: this.streak,
        plateCount: this.plateItems.length,
        match,
      });
    }
  }
}
