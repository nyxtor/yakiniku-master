// UI 串接、日式角色頭像與調料圖示渲染、手機拖曳/點擊控制與進度存檔
import {
  INGREDIENTS_BY_ID,
  SEASONINGS_BY_ID,
  DONENESS_BY_ID,
  STAGES,
  loadSaveData,
  saveGameData,
} from './config.js';
import { AssetManager } from './assets.js';
import { BBQAudioEngine } from './audio.js';
import { YakinikuGame } from './game.js';

const $ = (id) => document.getElementById(id);

const saveData = loadSaveData();
const assets = new AssetManager();
const audio = new BBQAudioEngine();
let game = null;
let gradeBannerTimer = null;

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
}

function closeModal(modalId) {
  $(modalId).classList.add('hidden');
}

function refreshTitleStats() {
  $('title-coins').textContent = `¥${saveData.totalCoins.toLocaleString()}`;
  $('title-streak').textContent = `${saveData.endlessBestStreak}`;
  $('title-served').textContent = `${saveData.endlessServed}`;
}

function renderStageSelector() {
  const list = $('stage-list');
  list.innerHTML = '';

  STAGES.forEach((stage, idx) => {
    const unlocked = stage.day <= saveData.unlockedDay;
    const stars = saveData.stageStars[stage.day] || 0;
    const starText = unlocked
      ? `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`
      : '🔒 未解鎖';

    const btn = document.createElement('button');
    btn.className = 'stage-item';
    btn.disabled = !unlocked;
    btn.innerHTML = `
      <div class="stage-item-main">
        <strong>Day ${stage.day}・${stage.title}</strong>
        <small>${stage.subtitle}（${stage.ordersCount} 位客人）</small>
        <small style="color:#f4be55">${stage.unlockNote}</small>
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
  // 1. Tongs + Unlocked Classic Seasonings
  const sBar = $('seasoning-bar');
  sBar.innerHTML = '';

  const tongsBtn = document.createElement('button');
  tongsBtn.className = 'tool-btn active';
  tongsBtn.dataset.toolId = 'tongs';
  tongsBtn.innerHTML = `<span class="tool-swatch">${getToolSvg('tongs')}</span><span>夾子</span>`;
  tongsBtn.addEventListener('click', () => {
    audio.unlock();
    game.setActiveTool('tongs');
  });
  sBar.appendChild(tongsBtn);

  const unlockedSeasons = game.getUnlockedSeasonings();
  for (const s of unlockedSeasons) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.dataset.toolId = s.id;
    btn.innerHTML = `<span class="tool-swatch">${getToolSvg(s.iconType)}</span><span>${s.short}</span>`;

    // Hybrid interaction: Tap to select tool OR drag directly onto any meat!
    let startX = 0;
    let startY = 0;
    let draggingSeason = false;
    const ghost = $('drag-season-ghost');

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.unlock();
      startX = e.clientX;
      startY = e.clientY;
      draggingSeason = false;

      const onMove = (me) => {
        const dist = Math.hypot(me.clientX - startX, me.clientY - startY);
        if (!draggingSeason && dist > 12) {
          draggingSeason = true;
          ghost.textContent = `${s.type === 'brush' ? '🖌️' : s.type === 'squeeze' ? '🍋' : '🧂'} ${s.short}`;
          ghost.classList.remove('hidden');
        }
        if (draggingSeason) {
          ghost.style.left = `${me.clientX}px`;
          ghost.style.top = `${me.clientY}px`;
        }
      };

      const onUp = (ue) => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        ghost.classList.add('hidden');

        if (draggingSeason) {
          game.applySeasoningAtClientPoint(s.id, ue.clientX, ue.clientY);
        } else {
          // Toggle active tool (tap again returns to Tongs)
          game.setActiveTool(game.activeTool === s.id ? 'tongs' : s.id);
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    sBar.appendChild(btn);
  }

  // 2. Chilled Ingredient Cards (Tap to drop onto grill OR drag upward directly onto exact spot!)
  const iBar = $('ingredient-bar');
  iBar.innerHTML = '';

  const unlockedIngs = game.getUnlockedIngredients();
  for (const ing of unlockedIngs) {
    const card = document.createElement('div');
    card.className = 'ing-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.title = `${ing.name} — ${ing.desc}`;
    card.innerHTML = `
      <img class="ing-thumb" src="${ing.sprite}" alt="${ing.name}" draggable="false" />
      <span class="ing-name">${ing.name}</span>
      <span class="ing-price">¥${ing.price}</span>
    `;

    let downX = 0;
    let downY = 0;
    let startedDrag = false;
    let movedHoriz = false;

    card.addEventListener('pointerdown', (e) => {
      audio.unlock();
      downX = e.clientX;
      downY = e.clientY;
      startedDrag = false;
      movedHoriz = false;
      const isTouch = e.pointerType === 'touch';

      const onMove = (me) => {
        const dx = me.clientX - downX;
        const dy = me.clientY - downY;
        if (!startedDrag && !movedHoriz) {
          // On touch, allow horizontal scroll of tray; upward drag initiates meat placement!
          if (isTouch && Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.2) {
            movedHoriz = true;
            return;
          }
          if ((!isTouch && Math.hypot(dx, dy) > 8) || (isTouch && dy < -14)) {
            startedDrag = true;
            game.startTrayIngredientDrag(ing.id, me.clientX, me.clientY, isTouch);
          }
        }
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);

        if (!startedDrag && !movedHoriz) {
          // Crisp single tap -> immediately drops sizzling meat onto an open grill spot!
          game.spawnIngredientOnGrill(ing.id);
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        game.spawnIngredientOnGrill(ing.id);
      }
    });

    iBar.appendChild(card);
  }
}

function updateActiveToolUI(toolId) {
  document.querySelectorAll('#seasoning-bar .tool-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.toolId === toolId);
  });
}

function renderOrderUI(order, mood = 'normal', overrideSpeech = null) {
  if (!order) return;
  $('customer-avatar').innerHTML = getCustomerAvatarSvg(order.customer, mood);
  $('customer-name').textContent = order.customer.name;
  $('customer-role').textContent = order.customer.role;
  $('customer-speech').textContent = overrideSpeech || order.greeting;

  const container = $('order-items');
  container.innerHTML = '';

  for (const req of order.items) {
    const ing = INGREDIENTS_BY_ID[req.ingredientId];
    const doneInfo = DONENESS_BY_ID[req.targetDoneness];
    const card = document.createElement('div');
    card.className = 'order-card';

    const seasonHtml =
      req.seasonings.length === 0
        ? `<span class="season-tag plain">原味不加料</span>`
        : req.seasonings
            .map((sId) => {
              const s = SEASONINGS_BY_ID[sId];
              const verb = s.type === 'brush' ? '刷' : s.type === 'squeeze' ? '擠' : '撒';
              return `<span class="season-tag" style="border-color:${s.accent}">${verb}${s.short}</span>`;
            })
            .join('');

    card.innerHTML = `
      <img class="order-card-thumb" src="${ing.sprite}" alt="${ing.name}" />
      <div class="order-card-info">
        <div class="order-card-top">
          <span>${ing.name}</span>
          <span class="doneness-tag" style="background:${doneInfo.color}">${doneInfo.label}</span>
        </div>
        <div class="order-seasonings">${seasonHtml}</div>
      </div>
    `;
    container.appendChild(card);
  }
}

function updateHUD(hud) {
  const narrow = window.innerWidth <= 480;
  if (hud.mode === 'mission') {
    $('hud-mode-label').textContent = narrow ? `Day ${hud.day}` : `Day ${hud.day} ${hud.stageTitle}`;
    $('hud-progress').textContent = `${Math.min(hud.orderIndex, hud.totalOrders)}/${hud.totalOrders}客`;
  } else {
    $('hud-mode-label').textContent = narrow ? '♾️ 無限' : '♾️ 無限模式';
    $('hud-progress').textContent = narrow ? `${hud.servedCount}位` : `已招待 ${hud.servedCount} 位`;
  }

  $('hud-coins').textContent = `¥${hud.sessionCoins.toLocaleString()}`;
  $('hud-streak').textContent = `${hud.streak}`;

  const serveBtn = $('btn-serve');
  const clearBtn = $('btn-clear-plate');
  $('serve-count').textContent = `${hud.plateCount}/${hud.requiredCount}`;
  serveBtn.disabled = hud.plateCount === 0;
  serveBtn.classList.toggle('ready-pulse', hud.plateCount > 0 && hud.plateCount >= hud.requiredCount);
  clearBtn.classList.toggle('hidden', hud.plateCount === 0);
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
  game.startSession(mode, stageIndex);
  buildToolAndIngredientDocks();
  // Ensure accurate sizing once layout flex settles
  requestAnimationFrame(() => game.resize());
}

function handleStageComplete(summary) {
  const { stage, avgScore, stars, coins, served } = summary;

  // Persist stars, coins, and unlock next Day
  saveData.totalCoins += coins;
  const prevStars = saveData.stageStars[stage.day] || 0;
  if (stars > prevStars) saveData.stageStars[stage.day] = stars;
  let unlockedNext = false;
  if (stars >= 1 && stage.day < STAGES.length && saveData.unlockedDay <= stage.day) {
    saveData.unlockedDay = stage.day + 1;
    unlockedNext = true;
  }
  saveGameData(saveData);
  refreshTitleStats();

  $('clear-stage-title').textContent = `Day ${stage.day}・${stage.title}`;
  $('clear-stars').textContent = `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`;
  $('clear-avg-score').textContent = `${avgScore} 分`;
  $('clear-coins').textContent = `¥${coins.toLocaleString()}`;
  $('clear-served').textContent = `${served} 位`;

  const unlockBox = $('clear-unlock-box');
  if (unlockedNext) {
    const nextStage = STAGES[stage.day];
    unlockBox.textContent = `🎉 解鎖 Day ${nextStage.day}「${nextStage.title}」：${nextStage.unlockNote}`;
    unlockBox.classList.remove('hidden');
  } else if (stage.day === STAGES.length && stars >= 1) {
    unlockBox.textContent = '🏆 恭喜獲得炭火燒肉職人認證！隨時可以重溫關卡或暢玩無限模式！';
    unlockBox.classList.remove('hidden');
  } else if (stars === 0) {
    unlockBox.textContent = '再多注意雙面翻面與指定醬料，就能順利過關解鎖下一天喔！';
    unlockBox.classList.remove('hidden');
  } else {
    unlockBox.classList.add('hidden');
  }

  const nextBtn = $('btn-clear-next');
  const hasNextUnlocked = stage.day < STAGES.length && saveData.unlockedDay > stage.day;
  nextBtn.classList.toggle('hidden', !hasNextUnlocked);
  nextBtn.onclick = () => {
    closeModal('modal-stage-clear');
    startGameplay('mission', stage.day);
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

  game = new YakinikuGame($('grill-canvas'), assets, audio, {
    onToolChange: updateActiveToolUI,
    onHUDUpdate: updateHUD,
    onLayoutUpdate: positionPlateControls,
    onOrderChange: (order) => renderOrderUI(order, 'normal'),
    onOrderEvaluated: (evaluation, order) => {
      const mood = evaluation.score >= 75 ? 'happy' : evaluation.score < 55 ? 'bad' : 'normal';
      renderOrderUI(order, mood, evaluation.reaction);
      showGradeBanner(evaluation);

      // Persist Endless Mode progress continuously after every satisfied guest!
      if (game.mode === 'endless') {
        saveData.totalCoins += evaluation.earnedCoins;
        saveData.endlessServed += 1;
        if (game.bestSessionStreak > saveData.endlessBestStreak) {
          saveData.endlessBestStreak = game.bestSessionStreak;
        }
        if (game.sessionCoins > saveData.endlessBestEarnings) {
          saveData.endlessBestEarnings = game.sessionCoins;
        }
        saveGameData(saveData);
        refreshTitleStats();
      }
    },
    onStageComplete: handleStageComplete,
  });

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
    setTimeout(() => game && game.resize(), 120);
  });

  // Short cozy transition from loading to title screen
  setTimeout(() => {
    showScreen('screen-title');
  }, 240);
}

init().catch((err) => {
  console.error(err);
  $('screen-loading').innerHTML = `<div class="loading-box"><p>載入素材時發生錯誤：${err.message}</p></div>`;
});
