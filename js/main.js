// UI 串接、經營成本、職人商店確認彈窗與週轉金提醒、破產重來與手機觸控
import {
  INGREDIENTS,
  INGREDIENTS_BY_ID,
  SEASONINGS,
  SEASONINGS_BY_ID,
  EQUIPMENT_UPGRADES,
  DONENESS_BY_ID,
  STAGES,
  STARTING_COINS,
  createFreshSaveData,
  loadSaveData,
  saveGameData,
  getCheapestUnlockedMeatCost,
  getRecommendedWorkingCapital,
  hasAffordableUpgrade,
} from './config.js?v=20261230b';
import { AssetManager } from './assets.js?v=20261230b';
import { BBQAudioEngine } from './audio.js?v=20261230b';
import { YakinikuGame } from './game.js?v=20261230b';

const $ = (id) => document.getElementById(id);

let saveData = loadSaveData();
const assets = new AssetManager();
const audio = new BBQAudioEngine();
let game = null;
let gradeBannerTimer = null;
let lockToastTimer = null;
let currentShopTab = 'ingredients';
let lockToastTargetTab = 'ingredients';
let resetConfirmArmed = false;
let pendingPurchase = null;

// ---- Crisp Custom Inline SVG Icons for Classic Japanese Seasonings & Customer Portraits ----

function getToolSvg(type) {
  switch (type) {
    case 'tongs':
      return `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#f0e4d4" stroke-width="2" stroke-linecap="round"><path d="M4 20 L15 5 C16.5 3.5 19 4 19 6"/><path d="M7 20 L19 9 C20.5 7.5 21 9.5 19.5 11"/></svg>`;
    case 'tare':
      return `<svg viewBox="0 0 24 24" width="18" height="18"><rect x="6" y="7" width="12" height="13" rx="3" fill="#6b2810" stroke="#e3a668" stroke-width="1.3"/><rect x="9" y="3" width="6" height="4" rx="1" fill="#c77d42"/><path d="M8 12h8v5H8z" fill="#f3dfc2" opacity="0.88"/><circle cx="12" cy="14.5" r="1.7" fill="#7c2612"/></svg>`;
    case 'teriyaki':
      return `<svg viewBox="0 0 24 24" width="18" height="18"><rect x="6" y="7" width="12" height="13" rx="3" fill="#b35412" stroke="#f6c76c" stroke-width="1.3"/><rect x="9" y="3" width="6" height="4" rx="1" fill="#e69a38"/><path d="M8 12h8v5H8z" fill="#fff2cc" opacity="0.9"/><path d="M10 14.5h4" stroke="#a34a10" stroke-width="1.6" stroke-linecap="round"/></svg>`;
    case 'garlic':
      return `<svg viewBox="0 0 24 24" width="18" height="18"><ellipse cx="12" cy="15" rx="8.5" ry="5" fill="#46372d" stroke="#d8b982" stroke-width="1.2"/><ellipse cx="12" cy="14" rx="6.2" ry="3.4" fill="#e9cf89"/><circle cx="10" cy="13.5" r="1.2" fill="#fff8de"/><circle cx="14" cy="14.2" r="1.1" fill="#fff8de"/><circle cx="12" cy="12.6" r="1" fill="#d9b25c"/></svg>`;
    case 'salt':
      return `<svg viewBox="0 0 24 24" width="18" height="18"><rect x="7" y="8" width="10" height="12" rx="2.5" fill="#e5e0d6" stroke="#b9ad9b" stroke-width="1.2"/><path d="M8 8 C8 4.5 16 4.5 16 8Z" fill="#9ea3a8"/><circle cx="10" cy="13" r="1" fill="#3a332d"/><circle cx="14" cy="15" r="1" fill="#3a332d"/><circle cx="12" cy="17" r="1" fill="#fff"/></svg>`;
    case 'shichimi':
      return `<svg viewBox="0 0 24 24" width="18" height="18"><rect x="7.5" y="7" width="9" height="13" rx="2.5" fill="#c9311a" stroke="#f5a264" stroke-width="1.2"/><rect x="9" y="3.5" width="6" height="3.5" rx="1" fill="#d49e5d"/><rect x="9.5" y="11" width="5" height="6" rx="1" fill="#fdf1dc"/><path d="M11 13h2M12 12v4" stroke="#b82314" stroke-width="1.4" stroke-linecap="round"/></svg>`;
    case 'lemon':
      return `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M4 15 A9 9 0 0 0 20 15 Z" fill="#f7d83b" stroke="#fff3a8" stroke-width="1.4"/><path d="M6.5 15 A6.5 6.5 0 0 0 17.5 15 Z" fill="#ffe97d"/><line x1="12" y1="15" x2="12" y2="21" stroke="#fff8d6" stroke-width="1"/><line x1="12" y1="15" x2="8" y2="19.5" stroke="#fff8d6" stroke-width="1"/><line x1="12" y1="15" x2="16" y2="19.5" stroke="#fff8d6" stroke-width="1"/></svg>`;
    default:
      return '';
  }
}

function getCustomerAvatarSvg(customer, mood = 'normal') {
  const mouth =
    mood === 'happy'
      ? '<path d="M18 30 Q24 36 30 30" fill="none" stroke="#5a2e22" stroke-width="2.2" stroke-linecap="round"/>'
      : mood === 'bad'
        ? '<path d="M19 33 Q24 29 29 33" fill="none" stroke="#5a2e22" stroke-width="2" stroke-linecap="round"/>'
        : '<path d="M20 31 Q24 33.5 28 31" fill="none" stroke="#5a2e22" stroke-width="2" stroke-linecap="round"/>';
  const eyes =
    mood === 'happy'
      ? '<path d="M16 24 Q19 20.5 21.5 24" fill="none" stroke="#261812" stroke-width="2" stroke-linecap="round"/><path d="M26.5 24 Q29 20.5 32 24" fill="none" stroke="#261812" stroke-width="2" stroke-linecap="round"/>'
      : '<circle cx="19" cy="23.5" r="2" fill="#261812"/><circle cx="29" cy="23.5" r="2" fill="#261812"/>';

  return `
    <svg viewBox="0 0 48 48" width="100%" height="100%">
      <rect width="48" height="48" fill="${customer.avatarBg}"/>
      <ellipse cx="24" cy="46" rx="16" ry="11" fill="${customer.shirtColor}"/>
      <path d="M20 36 L24 41 L28 36" fill="none" stroke="${customer.accentColor}" stroke-width="2.2"/>
      <circle cx="24" cy="23" r="12.5" fill="#f5d2b5"/>
      <path d="M11 22 C11 11 17 8 24 8 C31 8 37 11 37 22 C34 16 29 14 24 14 C19 14 14 16 11 22Z" fill="${customer.hairColor}"/>
      <circle cx="15.5" cy="27.5" r="2.2" fill="#f29a8c" opacity="0.45"/>
      <circle cx="32.5" cy="27.5" r="2.2" fill="#f29a8c" opacity="0.45"/>
      ${eyes}
      ${mouth}
    </svg>
  `;
}

// ---- Screen & Modal Helpers ----

function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  $(screenId).classList.add('active');
}

function openModal(modalId) {
  $(modalId).classList.remove('hidden');
  if ((modalId === 'modal-shop' || modalId === 'modal-help') && game && game.running) {
    game.setPaused(true);
  }
}

function closeModal(modalId) {
  $(modalId).classList.add('hidden');
  if (modalId === 'modal-confirm-buy') {
    pendingPurchase = null;
    return;
  }
  if (modalId === 'modal-help') {
    if (game && game.running && $('modal-shop').classList.contains('hidden')) {
      game.setPaused(false);
    }
    return;
  }
  if (modalId === 'modal-shop') {
    resetConfirmArmed = false;
    $('btn-reset-save').textContent = '重置存檔';
    if (game && game.running) {
      game.setPaused(false);
      // If user deliberately spent down below cheapest meat while grill & plate are empty, trigger bankruptcy!
      game.checkBankruptcy();
    } else if (saveData.coins < getCheapestUnlockedMeatCost(saveData)) {
      showBankruptcyModal({
        remainingCoins: saveData.coins,
        cheapestCost: getCheapestUnlockedMeatCost(saveData),
        servedTotal: saveData.totalServedAllModes || 0,
        bestStreak: saveData.endlessBestStreak || 0,
        totalEarned: saveData.totalEarned || 0,
      });
    }
  }
}

function refreshTitleStats() {
  $('title-coins').textContent = `¥${saveData.coins.toLocaleString()}`;
  $('title-streak').textContent = `${saveData.endlessBestStreak}`;
  $('title-served').textContent = `${saveData.endlessServed}`;

  const canBuy = hasAffordableUpgrade(saveData);
  $('title-shop-badge').classList.toggle('hidden', !canBuy);
  $('game-shop-dot').classList.toggle('hidden', !canBuy);
}

// ---- Locked Item Toast Prompt ----

function showLockToast(tab, itemName, cost) {
  audio.playLockedTap();
  lockToastTargetTab = tab;
  $('lock-toast-text').textContent = `🔒「${itemName}」尚未解鎖！請前往商店（¥${cost.toLocaleString()}）升級購入`;
  $('lock-toast').classList.remove('hidden');

  if (lockToastTimer) clearTimeout(lockToastTimer);
  lockToastTimer = setTimeout(() => {
    $('lock-toast').classList.add('hidden');
  }, 3000);
}

// ---- Bankruptcy Game Over Flow ----

function showBankruptcyModal(info) {
  closeModal('modal-confirm-buy');
  $('modal-shop').classList.add('hidden');
  $('gameover-reason').textContent =
    `目前僅剩 ¥${info.remainingCoins.toLocaleString()}，不足以進貨最便宜的肉品（¥${info.cheapestCost}），且烤網與出餐盤皆已無食材可供營業。`;
  $('go-served').textContent = `${info.servedTotal} 位`;
  $('go-earned').textContent = `¥${info.totalEarned.toLocaleString()}`;
  $('go-streak').textContent = `${info.bestStreak}`;
  openModal('modal-gameover');
}

function resetFullSaveData() {
  const fresh = createFreshSaveData();
  Object.keys(saveData).forEach((k) => delete saveData[k]);
  Object.assign(saveData, fresh);
  saveGameData(saveData);
  syncSettingButtons();
  audio.setSfxEnabled(saveData.sfxEnabled);
  audio.setBgmEnabled(saveData.bgmEnabled);
  if (game) {
    game.setShowDonenessHint(saveData.showDonenessHint);
    if (game.running) game.stopSession();
  }
  refreshTitleStats();
}

// ---- Shop Modal Rendering & Confirmation Dialog with Working Capital Advisory ----

function openShop(tab = 'ingredients') {
  audio.unlock();
  currentShopTab = tab;
  $('lock-toast').classList.add('hidden');
  resetConfirmArmed = false;
  $('btn-reset-save').textContent = '重置存檔';
  renderShop();
  openModal('modal-shop');
}

function requestPurchaseConfirm({ kind, title, actionLabel, itemLabel, cost, extraMeatId = null, onConfirm }) {
  if (saveData.coins < cost) return;
  audio.unlock();

  const before = saveData.coins;
  const after = before - cost;
  const cheapestCost = getCheapestUnlockedMeatCost(saveData);
  const recommendedReserve = getRecommendedWorkingCapital(saveData, extraMeatId);

  $('confirm-buy-title').textContent = title;
  $('confirm-buy-item').textContent = `${itemLabel}（-¥${cost.toLocaleString()}）`;
  $('confirm-bal-before').textContent = `¥${before.toLocaleString()}`;
  $('confirm-bal-after').textContent = `¥${after.toLocaleString()}`;
  $('btn-confirm-buy-yes').textContent = actionLabel;

  const alertEl = $('confirm-reserve-alert');
  alertEl.classList.remove('safe', 'warn', 'danger');
  if (after < cheapestCost) {
    alertEl.classList.add('danger');
    alertEl.textContent =
      `🚨 週轉金危險提醒：${kind === 'upgrade' ? '升級' : '購入'}後僅剩 ¥${after.toLocaleString()}，低於最便宜進貨價（¥${cheapestCost}），若烤網無肉將直接破產歇業！強烈建議預留至少 ¥${recommendedReserve.toLocaleString()} 週轉金。`;
  } else if (after < recommendedReserve) {
    alertEl.classList.add('warn');
    alertEl.textContent =
      `⚠️ 週轉金提醒：${kind === 'upgrade' ? '升級' : '購入'}後將剩餘 ¥${after.toLocaleString()}，建議預留至少 ¥${recommendedReserve.toLocaleString()} 作為進貨週轉金，避免營業資金吃緊。如仍要進行可直接確認。`;
  } else {
    alertEl.classList.add('safe');
    alertEl.textContent =
      `✓ ${kind === 'upgrade' ? '升級' : '購入'}後將剩餘 ¥${after.toLocaleString()}，週轉金充裕（建議保留 ¥${recommendedReserve.toLocaleString()} 以上）。`;
  }

  pendingPurchase = onConfirm;
  openModal('modal-confirm-buy');
}

function renderShop() {
  $('shop-wallet-coins').textContent = `¥${saveData.coins.toLocaleString()}`;

  document.querySelectorAll('.shop-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.shopTab === currentShopTab);
  });

  const c = saveData.coins;
  const canBuyIng = INGREDIENTS.some((i) => !saveData.unlockedIngredients.includes(i.id) && c >= i.unlockCost);
  const canBuySeason = SEASONINGS.some((s) => !saveData.unlockedSeasonings.includes(s.id) && c >= s.unlockCost);
  const canBuyEquip = ['stove', 'grate', 'decor'].some((k) => {
    const next = EQUIPMENT_UPGRADES[k].levels.find((l) => l.level === (saveData.upgrades[k] || 1) + 1);
    return next && c >= next.cost;
  });

  $('tab-dot-ingredients').classList.toggle('hidden', !canBuyIng);
  $('tab-dot-seasonings').classList.toggle('hidden', !canBuySeason);
  $('tab-dot-equipment').classList.toggle('hidden', !canBuyEquip);

  const container = $('shop-content');
  container.innerHTML = '';

  if (currentShopTab === 'ingredients') {
    for (const ing of INGREDIENTS) {
      const owned = saveData.unlockedIngredients.includes(ing.id);
      const affordable = c >= ing.unlockCost;
      const row = document.createElement('div');
      row.className = `shop-row${owned ? ' owned' : ''}`;
      row.innerHTML = `
        <img class="shop-thumb" src="${ing.sprite}" alt="${ing.name}" />
        <div class="shop-info">
          <div class="shop-info-top">
            <strong>${ing.name}</strong>
            <span class="shop-lv-pill">進貨 ¥${ing.cost} ・ 基準售價 ¥${ing.price}</span>
          </div>
          <div class="shop-sub">${ing.desc}</div>
        </div>
        ${
          owned
            ? `<span class="shop-owned-pill">✓ 已解鎖</span>`
            : `<button class="shop-buy-btn" type="button" ${affordable ? '' : 'disabled'}>¥${ing.unlockCost.toLocaleString()} 購入</button>`
        }
      `;
      if (!owned) {
        row.querySelector('.shop-buy-btn').addEventListener('click', () => {
          requestPurchaseConfirm({
            kind: 'buy',
            title: '確認購入嗎？',
            actionLabel: '確認購入',
            itemLabel: `解鎖肉類「${ing.name}」`,
            cost: ing.unlockCost,
            extraMeatId: ing.id,
            onConfirm: () => buyIngredient(ing),
          });
        });
      }
      container.appendChild(row);
    }
  } else if (currentShopTab === 'seasonings') {
    for (const s of SEASONINGS) {
      const owned = saveData.unlockedSeasonings.includes(s.id);
      const affordable = c >= s.unlockCost;
      const row = document.createElement('div');
      row.className = `shop-row${owned ? ' owned' : ''}`;
      row.innerHTML = `
        <div class="shop-icon-box">${getToolSvg(s.iconType)}</div>
        <div class="shop-info">
          <div class="shop-info-top">
            <strong>${s.name}</strong>
            ${s.bonusTip > 0 ? `<span class="shop-lv-pill">點單小費 +${Math.round(s.bonusTip * 100)}%</span>` : ''}
          </div>
          <div class="shop-sub">${s.desc}</div>
        </div>
        ${
          owned
            ? `<span class="shop-owned-pill">✓ 已解鎖</span>`
            : `<button class="shop-buy-btn" type="button" ${affordable ? '' : 'disabled'}>¥${s.unlockCost.toLocaleString()} 購入</button>`
        }
      `;
      if (!owned) {
        row.querySelector('.shop-buy-btn').addEventListener('click', () => {
          requestPurchaseConfirm({
            kind: 'buy',
            title: '確認購入嗎？',
            actionLabel: '確認購入',
            itemLabel: `解鎖調料「${s.name}」`,
            cost: s.unlockCost,
            onConfirm: () => buySeasoning(s),
          });
        });
      }
      container.appendChild(row);
    }
  } else {
    const icons = { stove: '🔥', grate: '🕸️', decor: '🏮' };
    for (const key of ['stove', 'grate', 'decor']) {
      const cat = EQUIPMENT_UPGRADES[key];
      const curLv = saveData.upgrades[key] || 1;
      const curObj = cat.levels.find((l) => l.level === curLv);
      const nextObj = cat.levels.find((l) => l.level === curLv + 1);
      const isMax = !nextObj;
      const affordable = nextObj && c >= nextObj.cost;

      const row = document.createElement('div');
      row.className = `shop-row${isMax ? ' owned' : ''}`;
      row.innerHTML = `
        <div class="shop-icon-box">${icons[key]}</div>
        <div class="shop-info">
          <div class="shop-info-top">
            <strong>${isMax ? curObj.name : nextObj.name}</strong>
            <span class="shop-lv-pill">Lv.${curLv} / 3</span>
          </div>
          <div class="shop-sub">${isMax ? curObj.desc : `目前：${curObj.name} → ${nextObj.desc}`}</div>
          <div class="shop-visual-note">✨ 質感變化：${isMax ? curObj.visualNote : nextObj.visualNote}</div>
        </div>
        ${
          isMax
            ? `<span class="shop-owned-pill">★ 已滿級</span>`
            : `<button class="shop-buy-btn" type="button" ${affordable ? '' : 'disabled'}>¥${nextObj.cost.toLocaleString()} 升級</button>`
        }
      `;
      if (!isMax) {
        row.querySelector('.shop-buy-btn').addEventListener('click', () => {
          requestPurchaseConfirm({
            kind: 'upgrade',
            title: '確認升級嗎？',
            actionLabel: '確認升級',
            itemLabel: `升級「${nextObj.name}」（Lv.${nextObj.level}）`,
            cost: nextObj.cost,
            onConfirm: () => buyEquipment(key, nextObj),
          });
        });
      }
      container.appendChild(row);
    }
  }
}

function buyIngredient(ing) {
  if (saveData.coins < ing.unlockCost || saveData.unlockedIngredients.includes(ing.id)) return;
  saveData.coins -= ing.unlockCost;
  saveData.unlockedIngredients.push(ing.id);
  saveGameData(saveData);
  audio.playPurchaseSuccess();
  onProgressChanged();
}

function buySeasoning(s) {
  if (saveData.coins < s.unlockCost || saveData.unlockedSeasonings.includes(s.id)) return;
  saveData.coins -= s.unlockCost;
  saveData.unlockedSeasonings.push(s.id);
  saveGameData(saveData);
  audio.playPurchaseSuccess();
  onProgressChanged();
}

function buyEquipment(key, nextObj) {
  if (saveData.coins < nextObj.cost) return;
  saveData.coins -= nextObj.cost;
  saveData.upgrades[key] = nextObj.level;
  saveGameData(saveData);
  audio.playPurchaseSuccess();
  onProgressChanged();
}

function onProgressChanged() {
  refreshTitleStats();
  renderShop();
  if (game && game.running) {
    buildToolAndIngredientDocks();
    updateActiveToolUI(game.activeTool);
    game._notifyHUD();
  }
}

// ---- Stage Selector ----

function renderStageSelector() {
  const list = $('stage-list');
  list.innerHTML = '';

  STAGES.forEach((stage, idx) => {
    const unlocked = stage.day <= saveData.unlockedDay;
    const stars = saveData.stageStars[stage.day] || 0;
    const claimed = !!saveData.claimedStageBonuses[stage.day];
    const starText = unlocked
      ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
      : '🔒 需前店 ★★★';

    const btn = document.createElement('button');
    btn.className = 'stage-item';
    btn.disabled = !unlocked;
    btn.innerHTML = `
      <div class="stage-item-main">
        <strong><span class="shop-lv-pill">${stage.rankLabel} ${stage.difficulty}</span> ${stage.title}</strong>
        <small>${stage.subtitle}</small>
        <small style="color:#f4be55">${claimed ? '✓ 已達成 ★★★ 並領取通關獎金' : stage.rewardNote}</small>
      </div>
      <div class="stage-stars">${starText}</div>
    `;
    btn.addEventListener('click', () => {
      closeModal('modal-stages');
      startGameplay('mission', idx);
    });
    list.appendChild(btn);
  });
}

// ---- Gameplay UI Builders ----

function buildToolAndIngredientDocks() {
  // 1. Left Anchor Tongs Button + Fixed 3x2 Full-Name Seasoning Rack
  const sBar = $('seasoning-bar');
  sBar.innerHTML = '';

  const tongsBtn = document.createElement('button');
  tongsBtn.className = 'tool-btn tongs-anchor active';
  tongsBtn.dataset.toolId = 'tongs';
  tongsBtn.type = 'button';
  tongsBtn.innerHTML = `<span class="tool-swatch">${getToolSvg('tongs')}</span><span>夾子</span>`;
  tongsBtn.addEventListener('click', () => {
    audio.unlock();
    game.setActiveTool('tongs');
  });
  sBar.appendChild(tongsBtn);

  const grid = document.createElement('div');
  grid.className = 'seasoning-grid';

  const unlockedSeasonIds = new Set(game.getUnlockedSeasonings().map((s) => s.id));
  for (const s of SEASONINGS) {
    const isUnlocked = unlockedSeasonIds.has(s.id);
    const btn = document.createElement('button');
    btn.className = isUnlocked ? 'tool-btn' : 'tool-btn locked';
    btn.dataset.toolId = s.id;
    btn.type = 'button';
    btn.title = isUnlocked ? s.name : `前往商店以 ¥${s.unlockCost.toLocaleString()} 解鎖`;
    btn.innerHTML = `<span class="tool-swatch">${getToolSvg(s.iconType)}</span><span>${s.short}${isUnlocked ? '' : '<span class="lock-mini">🔒</span>'}</span>`;

    if (isUnlocked) {
      btn.addEventListener('click', () => {
        audio.unlock();
        game.setActiveTool(game.activeTool === s.id ? 'tongs' : s.id);
      });
    } else {
      btn.addEventListener('click', () => {
        audio.unlock();
        showLockToast('seasonings', s.name, s.unlockCost);
      });
    }

    grid.appendChild(btn);
  }
  sBar.appendChild(grid);

  // 2. Chilled Ingredient Cards — displays wholesale cost for unlocked meats & unlock cost for locked meats
  const iBar = $('ingredient-bar');
  iBar.innerHTML = '';

  const unlockedIngIds = new Set(game.getUnlockedIngredients().map((i) => i.id));
  for (const ing of INGREDIENTS) {
    const isUnlocked = unlockedIngIds.has(ing.id);
    const canAffordMeat = saveData.coins >= ing.cost;
    const card = document.createElement('div');
    card.className = isUnlocked
      ? `ing-card${canAffordMeat ? '' : ' unaffordable'}`
      : 'ing-card locked';
    card.dataset.ingId = ing.id;
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.title = isUnlocked
      ? `${ing.name}｜進貨成本 ¥${ing.cost} / 基準售價 ¥${ing.price} — ${ing.desc}`
      : `尚未解鎖！前往商店以 ¥${ing.unlockCost.toLocaleString()} 購入`;
    card.innerHTML = `
      <img class="ing-thumb" src="${ing.sprite}" alt="${ing.name}" draggable="false" />
      <span class="ing-name">${ing.name}</span>
      <span class="ing-price ${isUnlocked ? 'cost-tag' : ''}">${isUnlocked ? `進貨¥${ing.cost}` : `🔒¥${ing.unlockCost.toLocaleString()}`}</span>
    `;

    let downX = 0;
    let downY = 0;
    let downScrollLeft = 0;
    let startedDrag = false;
    let movedHoriz = false;

    card.addEventListener('pointerdown', (e) => {
      audio.unlock();
      downX = e.clientX;
      downY = e.clientY;
      downScrollLeft = iBar.scrollLeft;
      startedDrag = false;
      movedHoriz = false;
      const isTouch = e.pointerType === 'touch';

      const onMove = (me) => {
        const dx = me.clientX - downX;
        const dy = me.clientY - downY;
        const scrollDelta = Math.abs(iBar.scrollLeft - downScrollLeft);
        if (!startedDrag && !movedHoriz) {
          if (scrollDelta > 4 || (isTouch && Math.abs(dx) > 10 && Math.abs(dx) >= Math.abs(dy))) {
            movedHoriz = true;
            return;
          }
          if (isUnlocked && ((!isTouch && Math.hypot(dx, dy) > 8) || (isTouch && dy < -18 && Math.abs(dy) > Math.abs(dx) * 1.4))) {
            startedDrag = true;
            game.startTrayIngredientDrag(ing.id, me.clientX, me.clientY, isTouch);
          }
        }
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);

        const scrollDelta = Math.abs(iBar.scrollLeft - downScrollLeft);
        if (!startedDrag && !movedHoriz && scrollDelta <= 4) {
          if (isUnlocked) {
            game.spawnIngredientOnGrill(ing.id);
          } else {
            showLockToast('ingredients', ing.name, ing.unlockCost);
          }
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (isUnlocked) {
          game.spawnIngredientOnGrill(ing.id);
        } else {
          showLockToast('ingredients', ing.name, ing.unlockCost);
        }
      }
    });

    iBar.appendChild(card);
  }
}

function refreshIngredientAffordability() {
  document.querySelectorAll('#ingredient-bar .ing-card:not(.locked)').forEach((card) => {
    const ing = INGREDIENTS_BY_ID[card.dataset.ingId];
    if (!ing) return;
    card.classList.toggle('unaffordable', saveData.coins < ing.cost);
  });
}

function updateActiveToolUI(toolId) {
  document.querySelectorAll('#seasoning-bar .tool-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.toolId === toolId);
  });
}

function renderCustomerSlots(seats, matchInfo) {
  const container = $('customer-slots');
  if (!container) return;
  const cols = Math.max(1, seats.length);
  container.style.setProperty('--seat-cols', String(cols));
  container.innerHTML = '';

  const targetUid = matchInfo?.targetOrder?.uid || null;
  const isReady = !!matchInfo?.ready;
  const partialSet = new Set(matchInfo?.status === 'partial' ? matchInfo.matchedSeatIndices : []);
  const narrow3 = cols >= 3 && window.innerWidth <= 480;

  seats.forEach((order, seatIndex) => {
    const slot = document.createElement('div');
    slot.dataset.seatIndex = String(seatIndex);

    if (!order) {
      slot.className = 'customer-slot is-empty';
      slot.textContent = '候位中…';
      container.appendChild(slot);
      return;
    }

    if (order.state === 'reacting') {
      slot.className = 'customer-slot is-reacting';
      slot.innerHTML = `
        <div class="slot-avatar">${getCustomerAvatarSvg(order.customer, order.mood)}</div>
        <div class="slot-react-text ${order.mood === 'bad' ? 'bad' : ''}">${order.reactionText}</div>
      `;
      container.appendChild(slot);
      return;
    }

    const isAutoTarget = isReady && order.uid === targetUid;
    const isPartial = partialSet.has(seatIndex);
    const pct = order.hasTimer ? Math.max(0, Math.min(100, (order.timeLeft / order.maxTime) * 100)) : 100;
    const timeState = !order.hasTimer ? '' : pct <= 25 ? 'danger' : pct <= 50 ? 'warn' : '';
    const isUrgent = order.hasTimer && pct <= 22 && !isAutoTarget;

    slot.className = `customer-slot${isAutoTarget ? ' is-auto-target' : isPartial ? ' is-partial' : ''}${isUrgent ? ' is-urgent' : ''}`;

    const shortName = narrow3 ? order.customer.name.replace(/(先生|阿姨|主廚)$/, '') : order.customer.name;
    const timerBadgeHtml = order.hasTimer
      ? `<span class="slot-time-text ${timeState}" data-timer-text="${seatIndex}">${Math.ceil(order.timeLeft)}s</span>`
      : '';
    const readyBadgeHtml = isAutoTarget ? `<span class="slot-badge-ready">可上菜</span>` : '';
    const timerBarHtml = order.hasTimer
      ? `<div class="slot-timer-wrap"><div class="slot-timer-bar ${timeState}" data-timer-bar="${seatIndex}" style="width:${pct.toFixed(1)}%"></div></div>`
      : '';

    const reqsHtml = order.items
      .map((req) => {
        const ing = INGREDIENTS_BY_ID[req.ingredientId];
        const doneInfo = DONENESS_BY_ID[req.targetDoneness];
        const seasonsHtml =
          req.seasonings.length === 0
            ? `<span class="season-tag plain">原味</span>`
            : req.seasonings
                .map((sId) => {
                  const s = SEASONINGS_BY_ID[sId];
                  const verb = s.type === 'brush' ? '刷' : s.type === 'squeeze' ? '擠' : '撒';
                  return `<span class="season-tag" style="border-color:${s.accent}">${verb}${s.short}</span>`;
                })
                .join('');
        return `
          <div class="slot-req-row">
            <div class="slot-req-main">
              <img class="slot-req-thumb" src="${ing.sprite}" alt="${ing.name}" />
              <span class="slot-req-name">${ing.name}</span>
              <span class="doneness-tag" style="background:${doneInfo.color}">${doneInfo.short}</span>
            </div>
            <div class="slot-seasons">${seasonsHtml}</div>
          </div>
        `;
      })
      .join('');

    slot.innerHTML = `
      <div class="slot-head">
        <div class="slot-avatar">${getCustomerAvatarSvg(order.customer, 'normal')}</div>
        <span class="slot-name">${shortName}</span>
        ${readyBadgeHtml || timerBadgeHtml}
      </div>
      ${timerBarHtml}
      <div class="slot-reqs">${reqsHtml}</div>
    `;

    // Clicking a completely matched customer card directly serves them!
    slot.addEventListener('click', () => {
      if (!game || !game.running) return;
      const check = game.getPlateMatchInfo(seatIndex);
      if (check.ready && check.targetOrder && check.targetOrder.seatIndex === seatIndex) {
        game.servePlate(seatIndex);
      }
    });

    container.appendChild(slot);
  });
}

function updateCustomerTimersUI(seats) {
  seats.forEach((order, seatIndex) => {
    if (!order || order.state !== 'waiting' || !order.hasTimer) return;
    const pct = Math.max(0, Math.min(100, (order.timeLeft / order.maxTime) * 100));
    const state = pct <= 25 ? 'danger' : pct <= 50 ? 'warn' : '';

    const bar = document.querySelector(`[data-timer-bar="${seatIndex}"]`);
    if (bar) {
      bar.style.width = `${pct.toFixed(1)}%`;
      bar.classList.toggle('warn', state === 'warn');
      bar.classList.toggle('danger', state === 'danger');
    }

    const txt = document.querySelector(`[data-timer-text="${seatIndex}"]`);
    if (txt) {
      txt.textContent = `${Math.ceil(order.timeLeft)}s`;
      txt.classList.toggle('warn', state === 'warn');
      txt.classList.toggle('danger', state === 'danger');
    }

    const slotEl = document.querySelector(`.customer-slot[data-seat-index="${seatIndex}"]`);
    if (slotEl && !slotEl.classList.contains('is-auto-target')) {
      slotEl.classList.toggle('is-urgent', pct <= 22);
    }
  });
}

function updateHUD(hud) {
  const narrow = window.innerWidth <= 480;
  if (hud.mode === 'mission') {
    $('hud-mode-label').textContent = narrow
      ? `${hud.rankLabel} ${hud.shortTitle}`
      : `${hud.rankLabel} ${hud.stageTitle}`;
    $('hud-progress').textContent = `${hud.resolvedOrders}/${hud.totalOrders}客`;
  } else {
    $('hud-mode-label').textContent = narrow ? '♾️ 無限' : '♾️ 無限模式';
    $('hud-progress').textContent = narrow ? `${hud.servedCount}位` : `已招待 ${hud.servedCount} 位`;
  }

  $('hud-coins').textContent = `¥${saveData.coins.toLocaleString()}`;
  $('hud-streak').textContent = `${hud.streak}`;

  const serveBtn = $('btn-serve');
  const clearBtn = $('btn-clear-plate');
  const match = hud.match || { ready: false, label: '端給客人', subLabel: '' };

  $('serve-label').textContent = match.label;
  const countEl = $('serve-count');
  if (match.subLabel) {
    countEl.textContent = match.subLabel;
    countEl.classList.remove('hidden');
  } else {
    countEl.classList.add('hidden');
  }

  serveBtn.disabled = !match.ready;
  serveBtn.classList.toggle('ready-pulse', !!match.ready);
  clearBtn.classList.toggle('hidden', hud.plateCount === 0);

  const canBuy = hasAffordableUpgrade(saveData);
  $('game-shop-dot').classList.toggle('hidden', !canBuy);
  refreshIngredientAffordability();
}

function positionPlateControls(layout) {
  const ctrl = $('plate-controls');
  if (!ctrl || !layout) return;
  const topY = Math.min(layout.height - 40, layout.plate.y + layout.plate.h * 0.5 + 8);
  ctrl.style.left = `${layout.plate.x}px`;
  ctrl.style.top = `${topY}px`;
}

function showGradeBanner(evaluation) {
  const banner = $('grade-banner');
  $('grade-title').textContent = `${evaluation.title}（${evaluation.score} 分）`;
  const noteText = evaluation.notes.length > 0 ? ` ・ ${evaluation.notes.join(' / ')}` : '';
  $('grade-detail').textContent = `+¥${evaluation.earnedCoins}${noteText}`;
  banner.classList.remove('hidden');

  if (gradeBannerTimer) clearTimeout(gradeBannerTimer);
  gradeBannerTimer = setTimeout(() => {
    banner.classList.add('hidden');
  }, 1500);
}

// ---- Start / Complete Gameplay Flows ----

function startGameplay(mode, stageIndex = 0) {
  showScreen('screen-game');
  $('grade-banner').classList.add('hidden');
  $('lock-toast').classList.add('hidden');
  game.startSession(mode, stageIndex);
  buildToolAndIngredientDocks();
  requestAnimationFrame(() => game.resize());
}

function handleStageComplete(summary) {
  const { stage, avgScore, stars, coins, served } = summary;

  const prevStars = saveData.stageStars[stage.day] || 0;
  if (stars > prevStars) saveData.stageStars[stage.day] = stars;

  // Strictly require ★★★ (3 stars) to unlock the next restaurant rank & claim 3-star bonus!
  let bonusAwarded = 0;
  if (stars >= 3 && !saveData.claimedStageBonuses[stage.day]) {
    saveData.claimedStageBonuses[stage.day] = true;
    bonusAwarded = stage.clearBonus;
    saveData.coins += bonusAwarded;
    saveData.totalEarned += bonusAwarded;
  }

  let unlockedNext = false;
  if (stars >= 3 && stage.day < STAGES.length && saveData.unlockedDay <= stage.day) {
    saveData.unlockedDay = stage.day + 1;
    unlockedNext = true;
  }
  saveGameData(saveData);
  refreshTitleStats();

  $('clear-stage-title').textContent = `${stage.rankLabel}・${stage.title}`;
  $('clear-stars').textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
  $('clear-avg-score').textContent = `${avgScore} 分`;
  $('clear-coins').textContent = `¥${(coins + bonusAwarded).toLocaleString()}`;
  $('clear-served').textContent = summary.timeouts > 0 ? `${served} 位（棄單 ${summary.timeouts}）` : `${served} 位`;

  const unlockBox = $('clear-unlock-box');
  const threeStarReq = stage.starThresholds[2];
  if (stars >= 3) {
    if (unlockedNext) {
      const nextShop = STAGES[stage.day];
      unlockBox.textContent = `🎉 達成 ★★★ 職人通關！${bonusAwarded > 0 ? `獲得獎金 +¥${bonusAwarded.toLocaleString()}，` : ''}已解鎖下一等級「${nextShop.rankLabel} ${nextShop.title}」！`;
    } else if (stage.day === STAGES.length) {
      unlockBox.textContent = `🏆 全店 ★★★ 制霸！${bonusAwarded > 0 ? `獲得獎金 +¥${bonusAwarded.toLocaleString()}，` : ''}你已是傳說級炭火燒肉職人！`;
    } else {
      unlockBox.textContent = `✨ 完美 ★★★ 通關！${bonusAwarded > 0 ? `獲得獎金 +¥${bonusAwarded.toLocaleString()}！` : '手藝爐火純青！'}`;
    }
    unlockBox.classList.remove('hidden');
  } else {
    const gap = Math.max(1, threeStarReq - avgScore);
    unlockBox.textContent = `距離 ★★★ 晉級還差 ${gap} 分（需平均 ≥${threeStarReq} 分）！本局營業收入已保留，可先到商店升級爐具或裝潢再挑戰！`;
    unlockBox.classList.remove('hidden');
  }

  const nextBtn = $('btn-clear-next');
  const hasNextUnlocked = stage.day < STAGES.length && saveData.unlockedDay > stage.day;
  nextBtn.classList.toggle('hidden', !hasNextUnlocked);
  nextBtn.onclick = () => {
    closeModal('modal-stage-clear');
    startGameplay('mission', stage.day);
  };

  $('btn-clear-shop').onclick = () => {
    closeModal('modal-stage-clear');
    showScreen('screen-title');
    openShop('ingredients');
  };

  $('btn-clear-replay').onclick = () => {
    closeModal('modal-stage-clear');
    startGameplay('mission', stage.day - 1);
  };

  $('btn-clear-home').onclick = () => {
    closeModal('modal-stage-clear');
    showScreen('screen-title');
  };

  openModal('modal-stage-clear');
}

function syncSettingButtons() {
  $('btn-toggle-hint').classList.toggle('active', saveData.showDonenessHint);
  $('btn-toggle-sfx').classList.toggle('active', saveData.sfxEnabled);
  $('btn-toggle-sfx').textContent = saveData.sfxEnabled ? '🔊' : '🔇';
  $('btn-toggle-bgm').classList.toggle('active', saveData.bgmEnabled);
  $('btn-toggle-bgm').textContent = saveData.bgmEnabled ? '🎵' : '🔕';
}

// ---- Bootstrapping ----

async function init() {
  audio.setSfxEnabled(saveData.sfxEnabled);
  audio.setBgmEnabled(saveData.bgmEnabled);
  syncSettingButtons();
  refreshTitleStats();

  await assets.loadAll((progress) => {
    $('loading-bar').style.width = `${Math.max(10, Math.round(progress * 100))}%`;
  });

  game = new YakinikuGame($('grill-canvas'), assets, audio, saveData, {
    onToolChange: updateActiveToolUI,
    onHUDUpdate: updateHUD,
    onLayoutUpdate: positionPlateControls,
    onSeatsUpdate: renderCustomerSlots,
    onTimersTick: updateCustomerTimersUI,
    onCustomerTimeout: (order) => {
      showGradeBanner({
        title: `${order.customer.name} 棄單離開了…`,
        score: 0,
        earnedCoins: 0,
        notes: ['等待超時，升級裝潢可延長耐心時間'],
      });
    },
    onCoinsChanged: () => {
      saveGameData(saveData);
      refreshTitleStats();
      refreshIngredientAffordability();
    },
    onOrderEvaluated: (evaluation) => {
      showGradeBanner(evaluation);

      saveData.coins += evaluation.earnedCoins;
      saveData.totalEarned += evaluation.earnedCoins;
      saveData.totalServedAllModes = (saveData.totalServedAllModes || 0) + 1;
      if (game.mode === 'endless') {
        saveData.endlessServed += 1;
        if (game.bestSessionStreak > saveData.endlessBestStreak) {
          saveData.endlessBestStreak = game.bestSessionStreak;
        }
      }
      saveGameData(saveData);
      refreshTitleStats();
    },
    onStageComplete: handleStageComplete,
    onBankrupt: showBankruptcyModal,
  });

  // Automatically re-fit canvas whenever multi-customer counter strip height changes!
  if (typeof ResizeObserver !== 'undefined') {
    const stageWrap = document.querySelector('.stage-wrap');
    if (stageWrap) {
      const ro = new ResizeObserver(() => {
        if (game && game.running) game.resize();
      });
      ro.observe(stageWrap);
    }
  }

  game.setShowDonenessHint(saveData.showDonenessHint);

  // Wire buttons
  $('btn-mode-mission').addEventListener('click', () => {
    audio.unlock();
    renderStageSelector();
    openModal('modal-stages');
  });

  $('btn-mode-endless').addEventListener('click', () => {
    audio.unlock();
    startGameplay('endless', 0);
  });

  $('btn-title-shop').addEventListener('click', () => openShop('ingredients'));
  $('btn-game-shop').addEventListener('click', () => openShop('ingredients'));
  $('btn-lock-go-shop').addEventListener('click', () => openShop(lockToastTargetTab));

  $('btn-confirm-buy-yes').addEventListener('click', () => {
    const fn = pendingPurchase;
    closeModal('modal-confirm-buy');
    if (fn) fn();
  });

  $('btn-gameover-restart').addEventListener('click', () => {
    audio.unlock();
    resetFullSaveData();
    closeModal('modal-gameover');
    showScreen('screen-title');
  });

  document.querySelectorAll('.shop-tab').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      currentShopTab = tabBtn.dataset.shopTab;
      renderShop();
    });
  });

  $('btn-reset-save').addEventListener('click', () => {
    if (!resetConfirmArmed) {
      resetConfirmArmed = true;
      $('btn-reset-save').textContent = '再點一次確認重置！';
      return;
    }
    resetFullSaveData();
    resetConfirmArmed = false;
    $('btn-reset-save').textContent = `已重置（創業金 ¥${STARTING_COINS}）`;
    closeModal('modal-shop');
    showScreen('screen-title');
  });

  $('btn-home').addEventListener('click', () => {
    game.stopSession();
    refreshTitleStats();
    showScreen('screen-title');
  });

  $('btn-serve').addEventListener('click', () => game.servePlate());
  $('btn-clear-plate').addEventListener('click', () => game.clearPlateToTrash());

  $('btn-toggle-hint').addEventListener('click', () => {
    saveData.showDonenessHint = !saveData.showDonenessHint;
    game.setShowDonenessHint(saveData.showDonenessHint);
    saveGameData(saveData);
    syncSettingButtons();
  });

  $('btn-toggle-sfx').addEventListener('click', () => {
    audio.unlock();
    saveData.sfxEnabled = !saveData.sfxEnabled;
    audio.setSfxEnabled(saveData.sfxEnabled);
    saveGameData(saveData);
    syncSettingButtons();
  });

  $('btn-toggle-bgm').addEventListener('click', () => {
    audio.unlock();
    saveData.bgmEnabled = !saveData.bgmEnabled;
    audio.setBgmEnabled(saveData.bgmEnabled);
    saveGameData(saveData);
    syncSettingButtons();
  });

  $('btn-title-help').addEventListener('click', () => openModal('modal-help'));
  $('btn-game-help').addEventListener('click', () => openModal('modal-help'));

  document.querySelectorAll('[data-close-modal]').forEach((el) => {
    el.addEventListener('click', () => closeModal(el.dataset.closeModal));
  });

  window.addEventListener('resize', () => {
    if (game) {
      game.resize();
      if (game.running) game._notifyHUD();
    }
  });
  window.addEventListener('orientationchange', () => {
    setTimeout(() => {
      if (game) {
        game.resize();
        if (game.running) game._notifyHUD();
      }
    }, 120);
  });

  setTimeout(() => {
    showScreen('screen-title');
  }, 240);
}

init().catch((err) => {
  console.error(err);
  $('screen-loading').innerHTML = `<div class="loading-box"><p>載入素材時發生錯誤：${err.message}</p></div>`;
});
