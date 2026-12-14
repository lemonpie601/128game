// 밤의 생존자 128 — UI 컨트롤러 & 입력 바인딩

import { CHARACTERS, WEAPONS, EVOLUTIONS, PASSIVES, META_UPGRADES } from './data.js';
import { sound } from './audio.js';
import { Renderer } from './renderer.js';
import { GameEngine } from './engine.js';

const $ = (id) => document.getElementById(id);

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

let selectedCharId = CHARACTERS[0].id;
let currentChoices = [];
let bannerTimer = null;
let codexReturnState = null;

const canvas = $('gameCanvas');
const renderer = new Renderer(canvas);

const engine = new GameEngine(renderer, {
  onHud: updateHud,
  onLevelUp: showLevelUp,
  onChest: showChest,
  onBanner: showBanner,
  onGameOver: (summary) => showResult(summary, false),
  onVictory: (summary) => showResult(summary, true)
});

engine.startLoop();

// ===== 초기 렌더링 =====
function renderTitle() {
  $('titleGold').textContent = engine.save.gold.toLocaleString();
  $('titleBestTime').textContent = formatTime(engine.save.bestTime);
  $('titleBestKills').textContent = engine.save.bestKills.toLocaleString();

  const grid = $('charGrid');
  grid.innerHTML = '';
  for (const c of CHARACTERS) {
    const startW = WEAPONS[c.weapon];
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `char-card ${c.id === selectedCharId ? 'selected' : ''}`;
    card.innerHTML = `
      <div class="char-top">
        <div class="char-avatar" style="background:${c.color}33;border-color:${c.color}">${startW.icon}</div>
        <div>
          <div class="char-name">${c.name}</div>
          <div class="char-role">${c.title}</div>
        </div>
      </div>
      <div class="char-desc">${c.desc}</div>
      <div class="char-badge">${c.badge}</div>
    `;
    card.addEventListener('click', () => {
      selectedCharId = c.id;
      renderTitle();
    });
    grid.appendChild(card);
  }
}

function renderShop() {
  $('shopGold').textContent = engine.save.gold.toLocaleString();
  const grid = $('shopGrid');
  grid.innerHTML = '';
  for (const up of META_UPGRADES) {
    const lv = engine.save.meta[up.id] || 0;
    const isMax = lv >= up.maxLevel;
    const cost = engine.getMetaCost(up, lv);
    const canBuy = !isMax && engine.save.gold >= cost;

    const item = document.createElement('div');
    item.className = 'shop-item';
    const pips = Array.from({ length: up.maxLevel }, (_, i) =>
      `<div class="shop-pip ${i < lv ? 'filled' : ''}"></div>`
    ).join('');

    item.innerHTML = `
      <div class="shop-item-head">
        <span>${up.icon} ${up.name}</span>
        <span style="color:var(--gold);font-size:12px;">Lv.${lv}/${up.maxLevel}</span>
      </div>
      <div style="font-size:12px;color:var(--text-dim);">${up.desc}</div>
      <div class="shop-pips">${pips}</div>
      <button class="shop-buy-btn" ${canBuy ? '' : 'disabled'}>
        ${isMax ? '최대 강화 완료' : `🪙 ${cost.toLocaleString()} 강화`}
      </button>
    `;
    item.querySelector('button').addEventListener('click', () => {
      if (engine.buyMetaUpgrade(up.id)) {
        renderShop();
        renderTitle();
      }
    });
    grid.appendChild(item);
  }
}

function renderCodex() {
  const grid = $('codexGrid');
  grid.innerHTML = '';
  for (const evo of Object.values(EVOLUTIONS)) {
    const w = WEAPONS[evo.base];
    const p = PASSIVES[evo.passive];
    const row = document.createElement('div');
    row.className = 'codex-row';
    row.innerHTML = `
      <div>${w.icon} <strong>${w.name}</strong> + ${p.icon} ${p.name}</div>
      <div class="codex-evo">→ ${evo.icon} ${evo.name}</div>
    `;
    grid.appendChild(row);
  }
}

// ===== HUD 업데이트 =====
function updateHud(snap) {
  $('timerDisplay').textContent = formatTime(snap.time);
  $('killDisplay').textContent = snap.kills.toLocaleString();
  $('goldDisplay').textContent = snap.gold.toLocaleString();
  $('levelBadge').textContent = `LV ${snap.level}`;
  $('xpBarFill').style.width = `${(snap.xpRatio * 100).toFixed(1)}%`;

  $('weaponSlots').innerHTML = snap.weapons.map(w => `
    <div class="item-slot ${w.evolved ? 'evolved' : ''}" title="${w.name}">
      ${w.icon}<span class="slot-lv">${w.label}</span>
    </div>
  `).join('');

  $('passiveSlots').innerHTML = snap.passives.map(p => `
    <div class="item-slot" title="${p.name}">
      ${p.icon}<span class="slot-lv">${p.label}</span>
    </div>
  `).join('');

  if (snap.boss) {
    $('bossBarWrap').classList.remove('hidden');
    $('bossName').textContent = snap.boss.name;
    $('bossBarFill').style.width = `${Math.max(0, (snap.boss.hp / snap.boss.maxHp) * 100).toFixed(1)}%`;
  } else {
    $('bossBarWrap').classList.add('hidden');
  }
}

function showBanner(text, color = '#ffd166') {
  const el = $('eventBanner');
  el.textContent = text;
  el.style.borderColor = color;
  el.style.color = color;
  el.classList.remove('hidden');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.add('hidden'), 3600);
}

// ===== 레벨업 모달 =====
function showLevelUp(level, choices) {
  currentChoices = choices;
  $('levelUpTitle').textContent = `레벨 ${level} 달성 — 능력을 선택하세요`;
  const grid = $('choiceGrid');
  grid.innerHTML = '';

  choices.forEach((c, idx) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'choice-card';
    const isSynergy = c.tag && c.tag.includes('시너지');
    card.innerHTML = `
      <span class="choice-hotkey">${idx + 1}</span>
      <div class="choice-icon">${c.icon}</div>
      <span class="choice-tag ${isSynergy ? 'synergy' : ''}">${c.tag || ''}</span>
      <div class="choice-name">${c.name}</div>
      <div class="choice-desc">${c.desc}</div>
      ${c.synergy ? `<div class="choice-synergy">✨ 진화 조합: ${c.synergy}</div>` : ''}
    `;
    card.addEventListener('click', () => pickLevelUpChoice(idx));
    grid.appendChild(card);
  });

  $('levelUpModal').classList.remove('hidden');
}

function pickLevelUpChoice(idx) {
  if (engine.state !== 'levelup' || !currentChoices[idx]) return;
  $('levelUpModal').classList.add('hidden');
  engine.applyChoice(currentChoices[idx]);
  currentChoices = [];
}

// ===== 보물상자 모달 =====
function showChest({ rewards, goldBonus }) {
  const box = $('chestRewards');
  box.innerHTML = rewards.map(r => `
    <div class="chest-reward-item ${r.isEvolution ? 'evo' : ''}">
      <div style="font-size:34px;">${r.icon}</div>
      <div>
        <div style="font-size:11px;font-weight:800;color:var(--gold);">${r.subtitle}</div>
        <div style="font-size:16px;font-weight:900;">${r.name}</div>
        <div style="font-size:12px;color:#cbd5e1;margin-top:2px;">${r.desc}</div>
      </div>
    </div>
  `).join('');
  $('chestGoldText').textContent = `🪙 보너스 골드 +${goldBonus}G 획득!`;
  $('chestModal').classList.remove('hidden');
}

// ===== 결과 화면 =====
function showResult(summary, victory) {
  $('hud').classList.add('hidden');
  const badge = $('resultBadge');
  badge.textContent = victory ? 'VICTORY' : 'GAME OVER';
  badge.className = `result-badge ${victory ? 'victory' : ''}`;
  $('resultTitle').textContent = victory ? '적월의 군주를 물리쳤습니다!' : '어둠에 삼켜졌습니다';
  $('resTime').textContent = formatTime(summary.time);
  $('resLevel').textContent = `Lv.${summary.level}`;
  $('resKills').textContent = summary.kills.toLocaleString();
  $('resGold').textContent = `+${summary.goldEarned.toLocaleString()}G`;

  $('resWeaponList').innerHTML = summary.weapons.map(w => `
    <div class="dps-row">
      <span>${w.icon} <strong>${w.name}</strong> <small style="color:var(--gold)">${w.level}</small></span>
      <span>총 <strong>${w.damage.toLocaleString()}</strong> <small style="color:var(--text-dim)">(${w.dps.toLocaleString()}/s)</small></span>
    </div>
  `).join('');

  if (victory) $('btnEndless').classList.remove('hidden');
  else $('btnEndless').classList.add('hidden');

  $('resultModal').classList.remove('hidden');
}

function showPauseModal() {
  const s = engine.getStats();
  $('pauseStats').innerHTML = `
    <div>❤️ 체력: <strong>${Math.ceil(engine.player.hp)} / ${engine.player.maxHp}</strong></div>
    <div>⚔️ 공격력: <strong>${Math.round(s.might * 100)}%</strong></div>
    <div>⏱️ 쿨다운: <strong>${Math.round(s.cooldown * 100)}%</strong></div>
    <div>👟 이동속도: <strong>${Math.round(s.moveSpeed)}</strong></div>
    <div>🔮 공격범위: <strong>${Math.round(s.area * 100)}%</strong></div>
    <div>🧲 자석범위: <strong>${Math.round(s.magnet)}</strong></div>
  `;
  $('pauseModal').classList.remove('hidden');
}

// ===== 버튼 이벤트 =====
function startNewRun() {
  $('titleScreen').classList.add('hidden');
  $('resultModal').classList.add('hidden');
  $('pauseModal').classList.add('hidden');
  $('hud').classList.remove('hidden');
  engine.startRun(selectedCharId);
}

$('btnStartGame').addEventListener('click', startNewRun);
$('btnRetry').addEventListener('click', startNewRun);

$('btnEndless').addEventListener('click', () => {
  $('resultModal').classList.add('hidden');
  $('hud').classList.remove('hidden');
  engine.continueEndless();
});

$('btnBackTitle').addEventListener('click', () => {
  $('resultModal').classList.add('hidden');
  $('hud').classList.add('hidden');
  engine.state = 'title';
  renderTitle();
  $('titleScreen').classList.remove('hidden');
});

$('btnOpenShop').addEventListener('click', () => {
  renderShop();
  $('shopModal').classList.remove('hidden');
});
$('btnCloseShop').addEventListener('click', () => $('shopModal').classList.add('hidden'));

function openCodex(fromState) {
  codexReturnState = fromState;
  renderCodex();
  if (fromState === 'playing') engine.state = 'paused';
  $('codexModal').classList.remove('hidden');
}
function closeCodex() {
  $('codexModal').classList.add('hidden');
  if (codexReturnState === 'playing') engine.state = 'playing';
  codexReturnState = null;
}

$('btnOpenCodex').addEventListener('click', () => openCodex('title'));
$('btnCodexHud').addEventListener('click', () => openCodex(engine.state));
$('btnPauseCodex').addEventListener('click', () => openCodex('paused'));
$('btnCloseCodex').addEventListener('click', closeCodex);
$('btnCloseCodexX').addEventListener('click', closeCodex);

$('btnCloseChest').addEventListener('click', () => {
  $('chestModal').classList.add('hidden');
  engine.closeChest();
});

$('btnMuteHud').addEventListener('click', () => {
  const muted = sound.toggleMute();
  $('btnMuteHud').textContent = muted ? '🔇' : '🔊';
});

$('btnPauseHud').addEventListener('click', () => {
  if (engine.togglePause()) showPauseModal();
  else $('pauseModal').classList.add('hidden');
});

$('btnResume').addEventListener('click', () => {
  $('pauseModal').classList.add('hidden');
  engine.state = 'playing';
});

$('btnQuitToTitle').addEventListener('click', () => {
  $('pauseModal').classList.add('hidden');
  $('hud').classList.add('hidden');
  engine.state = 'title';
  renderTitle();
  $('titleScreen').classList.remove('hidden');
});

// ===== 키보드 / 마우스 / 터치 입력 =====
window.addEventListener('keydown', (e) => {
  engine.keys.add(e.code);

  if (engine.state === 'levelup') {
    if (e.key === '1') pickLevelUpChoice(0);
    else if (e.key === '2') pickLevelUpChoice(1);
    else if (e.key === '3') pickLevelUpChoice(2);
    return;
  }

  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (!$('codexModal').classList.contains('hidden')) {
      closeCodex();
      return;
    }
    if (engine.state === 'playing') {
      engine.togglePause();
      showPauseModal();
    } else if (engine.state === 'paused') {
      $('pauseModal').classList.add('hidden');
      engine.togglePause();
    }
  }
});

window.addEventListener('keyup', (e) => {
  engine.keys.delete(e.code);
});

window.addEventListener('blur', () => {
  engine.keys.clear();
  engine.pointerMove.active = false;
  engine.joystick.active = false;
});

// 마우스 드래그 이동 (PC에서 한 손 플레이도 가능!)
canvas.addEventListener('mousedown', (e) => {
  if (engine.state !== 'playing') return;
  engine.pointerMove.active = true;
  engine.pointerMove.x = e.clientX;
  engine.pointerMove.y = e.clientY;
});
window.addEventListener('mousemove', (e) => {
  if (!engine.pointerMove.active) return;
  engine.pointerMove.x = e.clientX;
  engine.pointerMove.y = e.clientY;
});
window.addEventListener('mouseup', () => {
  engine.pointerMove.active = false;
});

// 터치 가상 조이스틱
let touchId = null;
let joyOriginX = 0;
let joyOriginY = 0;
const joyMaxR = 42;

canvas.addEventListener('touchstart', (e) => {
  if (engine.state !== 'playing' || touchId !== null) return;
  const t = e.changedTouches[0];
  touchId = t.identifier;
  joyOriginX = t.clientX;
  joyOriginY = t.clientY;
  engine.joystick.active = true;
  engine.joystick.dx = 0;
  engine.joystick.dy = 0;
  $('joystickZone').classList.remove('hidden');
  $('joystickBase').style.left = `${joyOriginX}px`;
  $('joystickBase').style.top = `${joyOriginY}px`;
  $('joystickKnob').style.transform = 'translate(-50%, -50%)';
}, { passive: true });

window.addEventListener('touchmove', (e) => {
  if (touchId === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === touchId) {
      const dx = t.clientX - joyOriginX;
      const dy = t.clientY - joyOriginY;
      const d = Math.hypot(dx, dy);
      const clamped = Math.min(d, joyMaxR);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      engine.joystick.dx = d > 6 ? Math.cos(ang) * (clamped / joyMaxR) : 0;
      engine.joystick.dy = d > 6 ? Math.sin(ang) * (clamped / joyMaxR) : 0;
      $('joystickKnob').style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
      break;
    }
  }
}, { passive: true });

const endTouch = (e) => {
  if (touchId === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === touchId) {
      touchId = null;
      engine.joystick.active = false;
      engine.joystick.dx = 0;
      engine.joystick.dy = 0;
      $('joystickZone').classList.add('hidden');
      break;
    }
  }
};
window.addEventListener('touchend', endTouch);
window.addEventListener('touchcancel', endTouch);

window.addEventListener('resize', () => renderer.resize());

// 초기 타이틀 렌더
renderTitle();
