// 밤의 생존자 128 — 메인 게임 엔진 (공간 분할 충돌, 웨이브 디렉터, 8종 무기 + 8종 진화, 보물상자, 메타 저장)

import {
  CHARACTERS,
  WEAPONS,
  EVOLUTIONS,
  PASSIVES,
  ENEMY_TYPES,
  META_UPGRADES,
  WAVE_SCHEDULE
} from './data.js';
import { sound } from './audio.js';

const SAVE_KEY = 'night_survivor_128_save_v1';

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    return {
      gold: Number(parsed.gold) || 0,
      bestTime: Number(parsed.bestTime) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      runs: Number(parsed.runs) || 0,
      meta: { ...defaultSave().meta, ...(parsed.meta || {}) }
    };
  } catch {
    return defaultSave();
  }
}

export function defaultSave() {
  return {
    gold: 0,
    bestTime: 0,
    bestKills: 0,
    runs: 0,
    meta: { might: 0, maxHp: 0, speed: 0, magnet: 0, greed: 0, revival: 0 }
  };
}

export function persistSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore storage quota errors
  }
}

class SpatialHash {
  constructor(cellSize = 84) {
    this.cellSize = cellSize;
    this.buckets = new Map();
  }
  clear() {
    this.buckets.clear();
  }
  _key(cx, cy) {
    return `${cx},${cy}`;
  }
  insert(obj) {
    const cx = Math.floor(obj.x / this.cellSize);
    const cy = Math.floor(obj.y / this.cellSize);
    const k = this._key(cx, cy);
    let arr = this.buckets.get(k);
    if (!arr) {
      arr = [];
      this.buckets.set(k, arr);
    }
    arr.push(obj);
  }
  query(x, y, radius) {
    const minX = Math.floor((x - radius) / this.cellSize);
    const maxX = Math.floor((x + radius) / this.cellSize);
    const minY = Math.floor((y - radius) / this.cellSize);
    const maxY = Math.floor((y + radius) / this.cellSize);
    const out = [];
    for (let cx = minX; cx <= maxX; cx++) {
      for (let cy = minY; cy <= maxY; cy++) {
        const arr = this.buckets.get(this._key(cx, cy));
        if (arr) {
          for (let i = 0; i < arr.length; i++) out.push(arr[i]);
        }
      }
    }
    return out;
  }
}

export class GameEngine {
  constructor(renderer, callbacks) {
    this.renderer = renderer;
    this.cb = callbacks; // { onHud, onLevelUp, onChest, onBanner, onGameOver, onVictory }
    this.save = loadSave();

    this.state = 'title'; // title | playing | paused | levelup | chest | gameover | victory
    this.time = 0;
    this.kills = 0;
    this.runGold = 0;
    this.screenFlash = 0;
    this.endless = false;
    this.finalBossSpawned = false;
    this.nextMiniBossTime = 90;
    this.nextSwarmTime = 50;
    this.spawnTimer = 0;
    this.propSpawnTimer = 0;

    this.camera = { x: 0, y: 0, shake: 0, shakeX: 0, shakeY: 0 };
    this.keys = new Set();
    this.joystick = { active: false, dx: 0, dy: 0 };
    this.pointerMove = { active: false, x: 0, y: 0 };

    this.grid = new SpatialHash(84);

    this.player = null;
    this.weaponStates = {};
    this.passives = {};
    this.weaponDamage = {};

    this.enemies = [];
    this.projectiles = [];
    this.slashes = [];
    this.orbitals = [];
    this.zones = [];
    this.lightnings = [];
    this.pendingStrikes = [];
    this.gems = [];
    this.pickups = [];
    this.props = [];
    this.particles = [];
    this.floatingTexts = [];

    this._hudAccum = 0;
    this._raf = null;
    this._lastTs = 0;
  }

  startRun(charId) {
    sound.init();
    const char = CHARACTERS.find(c => c.id === charId) || CHARACTERS[0];
    const m = this.save.meta;

    this.time = 0;
    this.kills = 0;
    this.runGold = 0;
    this.screenFlash = 0;
    this.endless = false;
    this.finalBossSpawned = false;
    this.nextMiniBossTime = 90;
    this.nextSwarmTime = 50;
    this.spawnTimer = 0;
    this.propSpawnTimer = 0;

    this.enemies = [];
    this.projectiles = [];
    this.slashes = [];
    this.orbitals = [];
    this.zones = [];
    this.lightnings = [];
    this.pendingStrikes = [];
    this.gems = [];
    this.pickups = [];
    this.props = [];
    this.particles = [];
    this.floatingTexts = [];

    this.weaponStates = {};
    this.passives = {};
    this.weaponDamage = {};

    const baseMaxHp = Math.round(char.stats.maxHp + m.maxHp * 15);
    this.player = {
      char,
      x: 0,
      y: 0,
      radius: 14,
      hp: baseMaxHp,
      maxHp: baseMaxHp,
      baseMaxHp,
      xp: 0,
      level: 1,
      xpToNext: 10,
      facingX: 1,
      facingY: 0,
      moving: false,
      invuln: 0,
      hurtFlash: 0,
      revivals: m.revival || 0,
      magnetBoostTimer: 0
    };

    this.camera = { x: 0, y: 0, shake: 0, shakeX: 0, shakeY: 0 };

    // 시작 무기 부여
    this.addOrUpgradeWeapon(char.weapon);

    // 주변에 초기 촛불 6개 배치
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI * 2 * i) / 6 + Math.random() * 0.4;
      const dist = 260 + Math.random() * 240;
      this.props.push({ x: Math.cos(ang) * dist, y: Math.sin(ang) * dist, hp: 1, seed: Math.random() * 10 });
    }

    this.state = 'playing';
    this.cb.onBanner?.('생존 시작! 몰려오는 밤의 무리를 물리치세요', '#ffd166');
    this.cb.onHud?.(this.getHudSnapshot());
  }

  // 플레이어 최종 능력치 계산 (캐릭터 + 메타 + 패시브)
  getStats() {
    const p = this.player;
    const base = p.char.stats;
    const m = this.save.meta;

    const lv = (id) => this.passives[id] || 0;

    const might = base.might * (1 + m.might * 0.08 + lv('spinach') * 0.12);
    const cooldown = Math.max(0.32, base.cooldown * (1 - lv('empty_tome') * 0.08));
    const area = base.area * (1 + lv('spellbinder') * 0.12);
    const duration = 1 + lv('spellbinder') * 0.12;
    const moveSpeed = base.moveSpeed * (1 + m.speed * 0.05 + lv('bracer') * 0.08);
    const projSpeed = 1 + lv('bracer') * 0.12;
    const amount = base.amount + lv('duplicator');
    const magnet = base.magnet * (1 + m.magnet * 0.15 + lv('attractorb') * 0.4);
    const regen = base.regen + lv('pummarola') * 0.65;
    const armor = base.armor + lv('pummarola') * 0.5;
    const greed = 1 + m.greed * 0.1;
    const crit = base.crit;

    return { might, cooldown, area, duration, moveSpeed, projSpeed, amount, magnet, regen, armor, greed, crit };
  }

  addOrUpgradeWeapon(id) {
    if (!this.weaponStates[id]) {
      this.weaponStates[id] = {
        id,
        level: 1,
        evolved: null,
        timer: 0.2,
        orbitAngle: 0,
        orbitActiveTimer: 0,
        orbitCooldown: 0,
        burstQueue: 0,
        burstTimer: 0,
        soulBonus: 0
      };
      this.weaponDamage[id] = 0;
    } else if (this.weaponStates[id].level < WEAPONS[id].maxLevel) {
      this.weaponStates[id].level += 1;
    }
  }

  evolveWeapon(baseId) {
    const wDef = WEAPONS[baseId];
    const ws = this.weaponStates[baseId];
    if (!wDef || !ws || ws.evolved) return null;
    const evo = EVOLUTIONS[wDef.evoId];
    ws.evolved = evo.id;
    ws.timer = 0.05;
    ws.orbitActiveTimer = 9999;
    return evo;
  }

  addOrUpgradePassive(id) {
    const cur = this.passives[id] || 0;
    if (cur >= PASSIVES[id].maxLevel) return;
    this.passives[id] = cur + 1;
    if (id === 'hollow_heart') {
      const oldMax = this.player.maxHp;
      this.player.maxHp = Math.round(this.player.baseMaxHp * (1 + this.passives.hollow_heart * 0.22));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + (this.player.maxHp - oldMax) + 15);
    }
  }

  getOwnedWeaponIds() {
    return Object.keys(this.weaponStates);
  }
  getOwnedPassiveIds() {
    return Object.keys(this.passives);
  }

  getAvailableEvolutions() {
    const list = [];
    for (const id of Object.keys(this.weaponStates)) {
      const ws = this.weaponStates[id];
      const def = WEAPONS[id];
      if (!ws.evolved && ws.level >= def.maxLevel && (this.passives[def.evoPassive] || 0) >= 1) {
        list.push(id);
      }
    }
    return list;
  }

  // 레벨업 선택지 3개 생성
  generateLevelUpChoices() {
    const ownedW = this.getOwnedWeaponIds();
    const ownedP = this.getOwnedPassiveIds();
    const candidates = [];

    // 무기 후보 (최대 6슬롯)
    for (const id of Object.keys(WEAPONS)) {
      const ws = this.weaponStates[id];
      const def = WEAPONS[id];
      if (ws) {
        if (ws.level < def.maxLevel && !ws.evolved) {
          candidates.push({
            kind: 'weapon',
            id,
            name: def.name,
            icon: def.icon,
            nextLevel: ws.level + 1,
            maxLevel: def.maxLevel,
            desc: def.levels[ws.level],
            tag: `Lv.${ws.level} → ${ws.level + 1}`,
            synergy: PASSIVES[def.evoPassive]?.name,
            weight: 3.2
          });
        }
      } else if (ownedW.length < 6) {
        candidates.push({
          kind: 'weapon',
          id,
          name: def.name,
          icon: def.icon,
          nextLevel: 1,
          maxLevel: def.maxLevel,
          desc: def.desc,
          tag: '신규 무기',
          synergy: PASSIVES[def.evoPassive]?.name,
          weight: 2.0
        });
      }
    }

    // 패시브 후보 (최대 6슬롯)
    for (const id of Object.keys(PASSIVES)) {
      const lv = this.passives[id] || 0;
      const def = PASSIVES[id];
      if (lv > 0) {
        if (lv < def.maxLevel) {
          candidates.push({
            kind: 'passive',
            id,
            name: def.name,
            icon: def.icon,
            nextLevel: lv + 1,
            maxLevel: def.maxLevel,
            desc: def.desc,
            tag: `Lv.${lv} → ${lv + 1}`,
            synergy: `${def.evoFor} 진화`,
            weight: 2.6
          });
        }
      } else if (ownedP.length < 6) {
        // 보유 무기와 진화 시너지가 있으면 가중치 상승!
        const matchesOwned = ownedW.some(wid => WEAPONS[wid].evoPassive === id);
        candidates.push({
          kind: 'passive',
          id,
          name: def.name,
          icon: def.icon,
          nextLevel: 1,
          maxLevel: def.maxLevel,
          desc: def.desc,
          tag: matchesOwned ? '신규 · 진화 시너지!' : '신규 패시브',
          synergy: `${def.evoFor} 진화`,
          weight: matchesOwned ? 3.5 : 1.7
        });
      }
    }

    // 가중치 랜덤 3개 추출
    const picked = [];
    const pool = [...candidates];
    while (picked.length < 3 && pool.length > 0) {
      const totalW = pool.reduce((s, c) => s + c.weight, 0);
      let r = Math.random() * totalW;
      let idx = 0;
      for (let i = 0; i < pool.length; i++) {
        r -= pool[i].weight;
        if (r <= 0) {
          idx = i;
          break;
        }
      }
      picked.push(pool.splice(idx, 1)[0]);
    }

    // 전부 만렙일 때 대체 보상
    if (picked.length === 0) {
      picked.push(
        { kind: 'bonus_heal', id: 'heal', name: '구운 칠면조', icon: '🍗', desc: '체력을 40 즉시 회복합니다.', tag: '보너스' },
        { kind: 'bonus_gold', id: 'gold', name: '황금 주머니', icon: '🪙', desc: '골드 +50 획득합니다.', tag: '보너스' }
      );
    }

    return picked;
  }

  applyChoice(choice) {
    if (choice.kind === 'weapon') {
      this.addOrUpgradeWeapon(choice.id);
    } else if (choice.kind === 'passive') {
      this.addOrUpgradePassive(choice.id);
    } else if (choice.kind === 'bonus_heal') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 40);
    } else if (choice.kind === 'bonus_gold') {
      this.runGold += 50;
    }
    this.state = 'playing';
    this.cb.onHud?.(this.getHudSnapshot());
  }

  openTreasureChest() {
    sound.playChest();
    this.state = 'chest';
    const rewards = [];
    const goldBonus = 45 + Math.floor(Math.random() * 45);
    this.runGold += goldBonus;

    // 1. 진화 가능한 무기가 있으면 최우선 진화!
    const evoList = this.getAvailableEvolutions();
    if (evoList.length > 0) {
      const baseId = evoList[0];
      const evo = this.evolveWeapon(baseId);
      rewards.push({
        isEvolution: true,
        icon: evo.icon,
        name: evo.name,
        subtitle: `${WEAPONS[baseId].name} → 초월 진화!`,
        desc: evo.desc
      });
    } else {
      // 2. 보유 중인 미완성 무기/패시브 중 1~3개 랜덤 업그레이드!
      const roll = Math.random();
      const count = roll < 0.14 ? 3 : roll < 0.42 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const upgradable = [];
        for (const wid of Object.keys(this.weaponStates)) {
          if (!this.weaponStates[wid].evolved && this.weaponStates[wid].level < WEAPONS[wid].maxLevel) {
            upgradable.push({ kind: 'weapon', id: wid });
          }
        }
        for (const pid of Object.keys(this.passives)) {
          if (this.passives[pid] < PASSIVES[pid].maxLevel) {
            upgradable.push({ kind: 'passive', id: pid });
          }
        }
        if (upgradable.length === 0) break;
        const pick = upgradable[Math.floor(Math.random() * upgradable.length)];
        if (pick.kind === 'weapon') {
          this.addOrUpgradeWeapon(pick.id);
          const w = WEAPONS[pick.id];
          const lv = this.weaponStates[pick.id].level;
          rewards.push({
            isEvolution: false,
            icon: w.icon,
            name: `${w.name} Lv.${lv}`,
            subtitle: '무기 강화',
            desc: w.levels[lv - 1]
          });
        } else {
          this.addOrUpgradePassive(pick.id);
          const ps = PASSIVES[pick.id];
          const lv = this.passives[pick.id];
          rewards.push({
            isEvolution: false,
            icon: ps.icon,
            name: `${ps.name} Lv.${lv}`,
            subtitle: '패시브 강화',
            desc: ps.desc
          });
        }
      }
    }

    if (rewards.length === 0) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50);
      rewards.push({
        isEvolution: false,
        icon: '🍗',
        name: '성찬 회복 & 황금',
        subtitle: '체력 +50 회복',
        desc: '모든 장비가 최고 레벨입니다! 체력과 보너스 골드를 획득합니다.'
      });
    }

    this.cb.onChest?.({ rewards, goldBonus });
  }

  closeChest() {
    this.state = 'playing';
    this.cb.onHud?.(this.getHudSnapshot());
  }

  continueEndless() {
    this.endless = true;
    this.state = 'playing';
    this.cb.onBanner?.('무한 모드 돌입! 한계까지 살아남으세요!', '#00f5d4');
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      return true;
    }
    if (this.state === 'paused') {
      this.state = 'playing';
      return false;
    }
    return false;
  }

  startLoop() {
    const tick = (ts) => {
      if (!this._lastTs) this._lastTs = ts;
      const dt = Math.min(0.05, (ts - this._lastTs) / 1000);
      this._lastTs = ts;

      if (this.state === 'playing') {
        this.update(dt);
      }
      if (this.player) {
        this.renderer.render(this);
      }
      this._raf = requestAnimationFrame(tick);
    };
    this._raf = requestAnimationFrame(tick);
  }

  update(dt) {
    this.time += dt;
    const stats = this.getStats();

    if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - dt * 1.8);

    // 1. 플레이어 이동 & 재생
    this.updatePlayer(dt, stats);

    // 2. 카메라 추적 & 셰이크
    this.camera.x += (this.player.x - this.camera.x) * Math.min(1, dt * 10);
    this.camera.y += (this.player.y - this.camera.y) * Math.min(1, dt * 10);
    if (this.camera.shake > 0) {
      this.camera.shake = Math.max(0, this.camera.shake - dt * 28);
      this.camera.shakeX = (Math.random() - 0.5) * this.camera.shake;
      this.camera.shakeY = (Math.random() - 0.5) * this.camera.shake;
    } else {
      this.camera.shakeX = 0;
      this.camera.shakeY = 0;
    }

    // 3. 적 스폰 & 이벤트
    this.updateSpawner(dt);

    // 4. 공간 분할 그리드 구축
    this.grid.clear();
    for (let i = 0; i < this.enemies.length; i++) {
      this.grid.insert(this.enemies[i]);
    }

    // 5. 무기 자동 발사 & 업데이트
    this.updateWeapons(dt, stats);

    // 6. 투사체, 슬래시, 장판, 번개 업데이트
    this.updateProjectiles(dt);
    this.updateSlashes(dt);
    this.updateZones(dt);
    this.updateLightnings(dt);

    // 7. 적 AI, 밀어내기, 플레이어 충돌
    this.updateEnemies(dt, stats);

    // 8. 젬 & 픽업 수집
    this.updateGemsAndPickups(dt, stats);

    // 9. 파티클 & 텍스트
    this.updateParticles(dt);

    // 10. HUD 갱신 (약 12Hz)
    this._hudAccum += dt;
    if (this._hudAccum >= 0.08) {
      this._hudAccum = 0;
      this.cb.onHud?.(this.getHudSnapshot());
    }
  }

  updatePlayer(dt, stats) {
    const p = this.player;
    let mx = 0;
    let my = 0;

    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;

    if (mx === 0 && my === 0 && this.joystick.active) {
      mx = this.joystick.dx;
      my = this.joystick.dy;
    } else if (mx === 0 && my === 0 && this.pointerMove.active) {
      const dx = this.pointerMove.x - this.renderer.width / 2;
      const dy = this.pointerMove.y - this.renderer.height / 2;
      const d = Math.hypot(dx, dy);
      if (d > 14) {
        mx = dx / d;
        my = dy / d;
      }
    }

    const len = Math.hypot(mx, my);
    if (len > 0.01) {
      const nx = mx / Math.max(1, len);
      const ny = my / Math.max(1, len);
      p.x += nx * stats.moveSpeed * dt;
      p.y += ny * stats.moveSpeed * dt;
      p.facingX = nx;
      p.facingY = ny;
      p.moving = true;
    } else {
      p.moving = false;
    }

    // 체력 자연 재생
    if (p.hp < p.maxHp && stats.regen > 0) {
      p.hp = Math.min(p.maxHp, p.hp + stats.regen * dt);
    }

    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);
    if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    if (p.magnetBoostTimer > 0) p.magnetBoostTimer = Math.max(0, p.magnetBoostTimer - dt);
  }

  getCurrentWave() {
    for (const w of WAVE_SCHEDULE) {
      if (this.time >= w.start && this.time < w.end) return w;
    }
    return WAVE_SCHEDULE[WAVE_SCHEDULE.length - 1];
  }

  updateSpawner(dt) {
    const wave = this.getCurrentWave();
    const extraEndless = this.endless ? 1 + (this.time - 600) * 0.004 : 1;

    // 일반 적 스폰
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < wave.maxEnemies) {
      this.spawnTimer = 1 / (wave.spawnRate * extraEndless);
      const burst = this.time > 180 ? 2 : 1;
      for (let i = 0; i < burst; i++) {
        const typeId = wave.pool[Math.floor(Math.random() * wave.pool.length)];
        this.spawnEnemyAtRing(typeId, wave.hpScale * extraEndless);
      }
    }

    // 50초마다 박쥐/해골 스웜 이벤트!
    if (this.time >= this.nextSwarmTime) {
      this.nextSwarmTime += 65;
      const swarmType = this.time < 180 ? 'bat' : this.time < 360 ? 'skeleton' : 'werewolf';
      const count = Math.min(28, 12 + Math.floor(this.time / 40));
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count;
        this.spawnEnemyAtAngle(swarmType, ang, wave.hpScale * 0.85);
      }
      this.cb.onBanner?.(`⚠️ ${ENEMY_TYPES[swarmType].name} 무리가 사방에서 몰려옵니다!`, '#ff6b6b');
    }

    // 90초마다 미니보스(엘리트) 출현 — 보물상자 드롭!
    if (this.time >= this.nextMiniBossTime) {
      this.nextMiniBossTime += 90;
      const scale = 1 + (this.time / 90) * 0.55;
      this.spawnEnemyAtRing('miniboss', scale);
      sound.playBossWarn();
      this.cb.onBanner?.('👑 엘리트 [고대의 사신 기사] 출현! 처치 시 보물상자 드롭!', '#fbbf24');
    }

    // 10:00 (600초) 최종 보스 출현!
    if (!this.finalBossSpawned && this.time >= 600) {
      this.finalBossSpawned = true;
      this.spawnEnemyAtRing('finalboss', 1.0);
      sound.playBossWarn();
      this.camera.shake = 18;
      this.cb.onBanner?.('🩸 최종 보스 [적월의 군주 노스페라투] 강림!', '#ef4444');
    }

    // 촛불 기둥 (맵 오브젝트) 스폰 & 정리
    this.propSpawnTimer -= dt;
    if (this.propSpawnTimer <= 0 && this.props.length < 14) {
      this.propSpawnTimer = 5.5;
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.max(this.renderer.width, this.renderer.height) * 0.55 + 120 + Math.random() * 200;
      this.props.push({
        x: this.player.x + Math.cos(ang) * dist,
        y: this.player.y + Math.sin(ang) * dist,
        hp: 1,
        seed: Math.random() * 10
      });
    }
    for (let i = this.props.length - 1; i >= 0; i--) {
      if (Math.hypot(this.props[i].x - this.player.x, this.props[i].y - this.player.y) > 1500) {
        this.props.splice(i, 1);
      }
    }
  }

  spawnEnemyAtRing(typeId, hpScale = 1) {
    const ang = Math.random() * Math.PI * 2;
    this.spawnEnemyAtAngle(typeId, ang, hpScale);
  }

  spawnEnemyAtAngle(typeId, ang, hpScale = 1) {
    const def = ENEMY_TYPES[typeId];
    const dist = Math.hypot(this.renderer.width / 2, this.renderer.height / 2) + 75 + Math.random() * 60;
    const x = this.player.x + Math.cos(ang) * dist;
    const y = this.player.y + Math.sin(ang) * dist;
    const maxHp = Math.round(def.hp * hpScale);
    this.enemies.push({
      ...def,
      x,
      y,
      hp: maxHp,
      maxHp,
      vx: 0,
      vy: 0,
      facing: 1,
      hitFlash: 0,
      shootTimer: 2.2 + Math.random() * 1.5,
      seed: Math.random() * 100
    });
  }

  // ===== 무기 시스템 =====
  updateWeapons(dt, stats) {
    this.orbitals = [];
    for (const id of Object.keys(this.weaponStates)) {
      const ws = this.weaponStates[id];
      if (id === 'whip') this.updateWhip(ws, dt, stats);
      else if (id === 'wand') this.updateWand(ws, dt, stats);
      else if (id === 'bible') this.updateBible(ws, dt, stats);
      else if (id === 'garlic') this.updateGarlic(ws, dt, stats);
      else if (id === 'lightning') this.updateLightning(ws, dt, stats);
      else if (id === 'knife') this.updateKnife(ws, dt, stats);
      else if (id === 'fire') this.updateFire(ws, dt, stats);
      else if (id === 'water') this.updateWater(ws, dt, stats);
    }
  }

  updateWhip(ws, dt, stats) {
    ws.timer -= dt;
    if (ws.timer > 0) return;
    const evo = ws.evolved === 'bloody_tear';
    const lv = ws.level;
    const baseCd = evo ? 0.95 : Math.max(0.95, 1.35 - (lv >= 4 ? 0.18 : 0) - (lv >= 8 ? 0.12 : 0));
    ws.timer = baseCd * stats.cooldown;

    const dmg = (evo ? 48 : 16 + lv * 6) * stats.might;
    const w = (evo ? 175 : 120 + (lv >= 3 ? 20 : 0) + (lv >= 6 ? 22 : 0)) * stats.area;
    const h = (evo ? 46 : 32) * stats.area;
    const count = (evo ? 3 : lv >= 5 ? 3 : lv >= 2 ? 2 : 1) + stats.amount;

    sound.playWhip();
    const face = this.player.facingX >= 0 ? 1 : -1;

    for (let i = 0; i < count; i++) {
      const dir = i % 2 === 0 ? face : -face;
      const yOff = i >= 2 ? -24 * Math.ceil((i - 1) / 2) * (i % 2 === 0 ? 1 : -1) : 0;
      const sx = this.player.x;
      const sy = this.player.y + yOff;
      this.slashes.push({ x: sx, y: sy, dir, width: w, height: h, life: 0.18, maxLife: 0.18, evolved: evo });

      // 범위 내 적 & 촛불 타격
      const minX = dir > 0 ? sx : sx - w;
      const maxX = dir > 0 ? sx + w : sx;
      const nearby = this.grid.query(sx + (dir * w) / 2, sy, w * 0.65 + 40);
      let healed = false;
      for (const e of nearby) {
        if (e.x + e.radius >= minX && e.x - e.radius <= maxX && Math.abs(e.y - sy) <= h * 0.65 + e.radius) {
          const isCrit = evo ? Math.random() < 0.45 : Math.random() < stats.crit;
          this.damageEnemy(e, dmg, 'whip', isCrit, dir * (evo ? 170 : 125), 0);
          if (evo && !healed && this.player.hp < this.player.maxHp) {
            healed = true;
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2.5);
            this.spawnFloatingText(this.player.x, this.player.y - 24, '+3', '#4ade80', false);
          }
        }
      }
      this.hitPropsInRect(minX, maxX, sy - h * 0.6, sy + h * 0.6);
    }
  }

  updateWand(ws, dt, stats) {
    const evo = ws.evolved === 'holy_wand';
    const lv = ws.level;

    if (ws.burstQueue > 0) {
      ws.burstTimer -= dt;
      if (ws.burstTimer <= 0) {
        ws.burstTimer = evo ? 0.06 : 0.09;
        ws.burstQueue -= 1;
        this.fireWandBolt(ws, stats, evo, lv);
      }
      return;
    }

    ws.timer -= dt;
    if (ws.timer > 0) return;

    const baseCd = evo ? 0.14 : Math.max(0.55, 1.15 - (lv >= 3 ? 0.16 : 0) - (lv >= 7 ? 0.16 : 0));
    ws.timer = baseCd * stats.cooldown;

    if (evo) {
      this.fireWandBolt(ws, stats, true, lv);
    } else {
      const count = 1 + (lv >= 2 ? 1 : 0) + (lv >= 4 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 1 : 0) + stats.amount;
      ws.burstQueue = count;
      ws.burstTimer = 0;
    }
  }

  fireWandBolt(ws, stats, evo, lv) {
    const target = this.findNearestEnemy(this.player.x, this.player.y, 620);
    if (!target) return;
    const ang = Math.atan2(target.y - this.player.y, target.x - this.player.x);
    const spd = (evo ? 560 : 420) * stats.projSpeed;
    const dmg = (evo ? 28 : 13 + lv * 3.5) * stats.might;
    const pierce = evo ? 3 : 1 + (lv >= 5 ? 1 : 0) + (lv >= 8 ? 1 : 0);

    sound.playWand();
    this.projectiles.push({
      kind: 'wand',
      weaponId: 'wand',
      x: this.player.x,
      y: this.player.y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: (evo ? 8 : 6.5) * stats.area,
      damage: dmg,
      pierce,
      life: 1.6,
      evolved: evo,
      hitSet: new Set()
    });
  }

  updateBible(ws, dt, stats) {
    const evo = ws.evolved === 'unholy_vespers';
    const lv = ws.level;

    if (!evo) {
      if (ws.orbitActiveTimer > 0) {
        ws.orbitActiveTimer -= dt;
        if (ws.orbitActiveTimer <= 0) {
          ws.orbitCooldown = Math.max(1.2, 2.7 - lv * 0.12) * stats.cooldown;
        }
      } else {
        ws.orbitCooldown -= dt;
        if (ws.orbitCooldown <= 0) {
          const dur = (2.8 + (lv >= 4 ? 0.7 : 0) + (lv >= 7 ? 0.8 : 0)) * stats.duration;
          ws.orbitActiveTimer = dur;
        } else {
          return;
        }
      }
    }

    const rotSpeed = (evo ? 4.8 : 2.7 + (lv >= 3 ? 0.65 : 0) + (lv >= 6 ? 0.65 : 0)) * stats.projSpeed;
    ws.orbitAngle += rotSpeed * dt;

    const count = (evo ? 6 : 1 + (lv >= 2 ? 1 : 0) + (lv >= 5 ? 1 : 0) + (lv >= 8 ? 1 : 0)) + stats.amount;
    const orbitDist = (evo ? 120 : 88 + (lv >= 3 ? 12 : 0) + (lv >= 6 ? 12 : 0)) * stats.area;
    const orbRadius = (evo ? 17 : 13.5) * stats.area;
    const dmg = (evo ? 32 : 12 + lv * 3.8) * stats.might;

    ws._hitTick = (ws._hitTick || 0) - dt;
    const canHit = ws._hitTick <= 0;
    if (canHit) ws._hitTick = evo ? 0.14 : 0.22;

    for (let i = 0; i < count; i++) {
      const a = ws.orbitAngle + (Math.PI * 2 * i) / count;
      const ox = this.player.x + Math.cos(a) * orbitDist;
      const oy = this.player.y + Math.sin(a) * orbitDist;
      this.orbitals.push({ x: ox, y: oy, radius: orbRadius, angle: a, evolved: evo });

      if (canHit) {
        const nearby = this.grid.query(ox, oy, orbRadius + 28);
        for (const e of nearby) {
          if (Math.hypot(e.x - ox, e.y - oy) <= orbRadius + e.radius) {
            const dx = e.x - this.player.x;
            const dy = e.y - this.player.y;
            const d = Math.hypot(dx, dy) || 1;
            this.damageEnemy(e, dmg, 'bible', Math.random() < stats.crit, (dx / d) * 95, (dy / d) * 95);
          }
        }
        this.hitPropsInCircle(ox, oy, orbRadius + 14);
      }
    }
  }

  updateGarlic(ws, dt, stats) {
    const evo = ws.evolved === 'soul_eater';
    const lv = ws.level;
    const radius = (evo ? 132 : 64 + lv * 10) * stats.area;
    ws.currentRadius = radius;

    ws.timer -= dt;
    if (ws.timer > 0) return;

    const tickRate = evo ? 0.28 : Math.max(0.38, 0.72 - lv * 0.04);
    ws.timer = tickRate * stats.cooldown;

    const dmg = (evo ? 22 + Math.min(28, ws.soulBonus * 0.25) : 6 + lv * 2.8) * stats.might;
    const kb = evo ? 110 : 65 + lv * 6;

    const nearby = this.grid.query(this.player.x, this.player.y, radius + 30);
    for (const e of nearby) {
      const dx = e.x - this.player.x;
      const dy = e.y - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d <= radius + e.radius) {
        const killed = this.damageEnemy(e, dmg, 'garlic', false, (dx / (d || 1)) * kb, (dy / (d || 1)) * kb);
        if (evo && killed) {
          ws.soulBonus += 1;
          if (ws.soulBonus % 4 === 0 && this.player.hp < this.player.maxHp) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
          }
        }
      }
    }
    this.hitPropsInCircle(this.player.x, this.player.y, radius);
  }

  updateLightning(ws, dt, stats) {
    ws.timer -= dt;
    if (ws.timer > 0) return;
    const evo = ws.evolved === 'thunder_loop';
    const lv = ws.level;
    const baseCd = evo ? 1.35 : Math.max(1.4, 2.35 - (lv >= 3 ? 0.25 : 0) - (lv >= 5 ? 0.25 : 0));
    ws.timer = baseCd * stats.cooldown;

    const visible = this.enemies.filter(e =>
      Math.abs(e.x - this.player.x) < this.renderer.width * 0.55 &&
      Math.abs(e.y - this.player.y) < this.renderer.height * 0.55
    );
    if (visible.length === 0) {
      ws.timer = 0.25;
      return;
    }

    const strikes = (evo ? 6 : 1 + (lv >= 2 ? 1 : 0) + (lv >= 4 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 2 : 0)) + stats.amount;
    const radius = (evo ? 92 : 58 + lv * 5) * stats.area;
    const dmg = (evo ? 68 : 22 + lv * 10) * stats.might;

    sound.playLightning();
    this.camera.shake = Math.max(this.camera.shake, evo ? 8 : 5);

    for (let i = 0; i < strikes; i++) {
      const target = visible[Math.floor(Math.random() * visible.length)];
      if (!target) break;
      const tx = target.x;
      const ty = target.y;
      this.triggerLightningStrike(tx, ty, radius, dmg, evo, stats.crit);
      if (evo) {
        // 연쇄 2차 번개 폭발 (게임 시간 기준 예약)
        this.pendingStrikes.push({
          delay: 0.19,
          x: tx + (Math.random() - 0.5) * 45,
          y: ty + (Math.random() - 0.5) * 45,
          radius: radius * 1.15,
          dmg: dmg * 0.75,
          crit: stats.crit
        });
      }
    }
  }

  triggerLightningStrike(x, y, radius, dmg, evo, critChance) {
    this.lightnings.push({ x, y, radius, life: 0.26, maxLife: 0.26, evolved: evo });
    const nearby = this.grid.query(x, y, radius + 30);
    for (const e of nearby) {
      if (Math.hypot(e.x - x, e.y - y) <= radius + e.radius) {
        this.damageEnemy(e, dmg, 'lightning', Math.random() < critChance + 0.1, 0, 0);
      }
    }
    this.hitPropsInCircle(x, y, radius);
  }

  updateKnife(ws, dt, stats) {
    const evo = ws.evolved === 'thousand_edge';
    const lv = ws.level;

    if (ws.burstQueue > 0) {
      ws.burstTimer -= dt;
      if (ws.burstTimer <= 0) {
        ws.burstTimer = 0.055;
        ws.burstQueue -= 1;
        this.fireKnife(stats, evo, lv);
      }
      return;
    }

    ws.timer -= dt;
    if (ws.timer > 0) return;

    if (evo) {
      ws.timer = 0.075 * stats.cooldown;
      this.fireKnife(stats, true, lv);
    } else {
      ws.timer = Math.max(0.5, 1.0 - (lv >= 4 ? 0.18 : 0)) * stats.cooldown;
      const count = 1 + (lv >= 2 ? 1 : 0) + (lv >= 3 ? 1 : 0) + (lv >= 5 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 2 : 0) + stats.amount;
      ws.burstQueue = count;
      ws.burstTimer = 0;
    }
  }

  fireKnife(stats, evo, lv) {
    const baseAng = Math.atan2(this.player.facingY, this.player.facingX);
    const spread = (Math.random() - 0.5) * (evo ? 0.22 : 0.14);
    const ang = baseAng + spread;
    const spd = (evo ? 680 : 540) * stats.projSpeed;
    const dmg = (evo ? 26 : 12 + lv * 3.5) * stats.might;
    const pierce = evo ? 4 : 1 + (lv >= 4 ? 1 : 0) + (lv >= 7 ? 1 : 0);

    sound.playKnife();
    const perpX = -Math.sin(baseAng) * (Math.random() - 0.5) * 18;
    const perpY = Math.cos(baseAng) * (Math.random() - 0.5) * 18;

    this.projectiles.push({
      kind: 'knife',
      weaponId: 'knife',
      x: this.player.x + perpX,
      y: this.player.y + perpY,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      radius: (evo ? 8 : 6.5) * stats.area,
      damage: dmg,
      pierce,
      life: 1.2,
      evolved: evo,
      hitSet: new Set()
    });
  }

  updateFire(ws, dt, stats) {
    ws.timer -= dt;
    if (ws.timer > 0) return;
    const evo = ws.evolved === 'hellfire';
    const lv = ws.level;
    ws.timer = (evo ? 1.55 : Math.max(1.5, 2.35 - (lv >= 4 ? 0.3 : 0))) * stats.cooldown;

    const target = this.findNearestEnemy(this.player.x, this.player.y, 700);
    const baseAng = target
      ? Math.atan2(target.y - this.player.y, target.x - this.player.x)
      : Math.atan2(this.player.facingY, this.player.facingX);

    const count = (evo ? 4 : 2 + (lv >= 3 ? 1 : 0) + (lv >= 5 ? 1 : 0) + (lv >= 7 ? 1 : 0)) + stats.amount;
    const dmg = (evo ? 92 : 24 + lv * 9) * stats.might;
    const explodeRadius = (evo ? 95 : 54 + (lv >= 2 ? 12 : 0) + (lv >= 5 ? 14 : 0)) * stats.area;
    const spd = (evo ? 390 : 340) * stats.projSpeed;

    sound.playFire();
    for (let i = 0; i < count; i++) {
      const offset = count === 1 ? 0 : (i - (count - 1) / 2) * 0.19;
      const ang = baseAng + offset;
      this.projectiles.push({
        kind: 'fire',
        weaponId: 'fire',
        x: this.player.x,
        y: this.player.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        radius: (evo ? 18 : 11) * stats.area,
        damage: dmg,
        explodeRadius,
        pierce: evo ? 99 : (lv >= 6 ? 2 : 1),
        life: 2.2,
        evolved: evo,
        hitSet: new Set()
      });
    }
  }

  updateWater(ws, dt, stats) {
    ws.timer -= dt;
    if (ws.timer > 0) return;
    const evo = ws.evolved === 'la_borra';
    const lv = ws.level;
    ws.timer = (evo ? 2.1 : Math.max(2.1, 3.2 - lv * 0.1)) * stats.cooldown;

    const count = (evo ? 4 : 1 + (lv >= 2 ? 1 : 0) + (lv >= 4 ? 1 : 0) + (lv >= 6 ? 1 : 0) + (lv >= 8 ? 1 : 0)) + stats.amount;
    const radius = (evo ? 86 : 52 + lv * 6) * stats.area;
    const life = (evo ? 4.8 : 2.6 + (lv >= 3 ? 0.6 : 0) + (lv >= 5 ? 0.7 : 0) + (lv >= 8 ? 0.8 : 0)) * stats.duration;
    const dmg = (evo ? 28 : 10 + lv * 4) * stats.might;

    sound.playWater();
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 85 + Math.random() * 145;
      this.zones.push({
        x: this.player.x + Math.cos(ang) * dist,
        y: this.player.y + Math.sin(ang) * dist,
        radius,
        damage: dmg,
        life,
        maxLife: life,
        tick: 0,
        evolved: evo,
        seed: Math.random() * 10
      });
    }
  }

  // ===== 투사체 & 이펙트 업데이트 =====
  updateProjectiles(dt) {
    const stats = this.getStats();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      if (pr.life <= 0) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.kind === 'enemy_orb') {
        if (Math.hypot(pr.x - this.player.x, pr.y - this.player.y) <= pr.radius + this.player.radius - 2) {
          this.hurtPlayer(pr.damage, stats);
          this.projectiles.splice(i, 1);
        }
        continue;
      }

      // 촛불 파괴 체크
      this.hitPropsInCircle(pr.x, pr.y, pr.radius + 8);

      // 적 충돌
      const nearby = this.grid.query(pr.x, pr.y, pr.radius + 32);
      let removed = false;
      for (const e of nearby) {
        if (pr.hitSet.has(e)) continue;
        if (Math.hypot(e.x - pr.x, e.y - pr.y) <= pr.radius + e.radius) {
          pr.hitSet.add(e);
          const kbDirX = pr.vx / (Math.hypot(pr.vx, pr.vy) || 1);
          const kbDirY = pr.vy / (Math.hypot(pr.vx, pr.vy) || 1);
          const isCrit = Math.random() < stats.crit;

          if (pr.kind === 'fire') {
            this.spawnExplosion(pr.x, pr.y, pr.explodeRadius, pr.evolved ? '#ff0a54' : '#ff6b35');
            const blastTargets = this.grid.query(pr.x, pr.y, pr.explodeRadius + 24);
            for (const be of blastTargets) {
              if (Math.hypot(be.x - pr.x, be.y - pr.y) <= pr.explodeRadius + be.radius) {
                this.damageEnemy(be, pr.damage, 'fire', isCrit, kbDirX * 85, kbDirY * 85);
              }
            }
          } else {
            this.damageEnemy(e, pr.damage, pr.weaponId, isCrit, kbDirX * 65, kbDirY * 65);
          }

          pr.pierce -= 1;
          if (pr.pierce <= 0) {
            this.projectiles.splice(i, 1);
            removed = true;
            break;
          }
        }
      }
      if (removed) continue;
    }
  }

  updateSlashes(dt) {
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life -= dt;
      if (this.slashes[i].life <= 0) this.slashes.splice(i, 1);
    }
  }

  updateZones(dt) {
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.life -= dt;
      if (z.life <= 0) {
        this.zones.splice(i, 1);
        continue;
      }
      // 라 보라(진화)는 플레이어를 향해 천천히 따라오며 커짐!
      if (z.evolved) {
        const dx = this.player.x - z.x;
        const dy = this.player.y - z.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d > 38) {
          z.x += (dx / d) * 62 * dt;
          z.y += (dy / d) * 62 * dt;
        }
        z.radius = Math.min(145, z.radius + dt * 7);
      }
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = 0.32;
        const nearby = this.grid.query(z.x, z.y, z.radius + 26);
        for (const e of nearby) {
          if (Math.hypot(e.x - z.x, e.y - z.y) <= z.radius + e.radius) {
            this.damageEnemy(e, z.damage, 'water', false, 0, 0);
          }
        }
        this.hitPropsInCircle(z.x, z.y, z.radius);
      }
    }
  }

  updateLightnings(dt) {
    for (let i = this.pendingStrikes.length - 1; i >= 0; i--) {
      const ps = this.pendingStrikes[i];
      ps.delay -= dt;
      if (ps.delay <= 0) {
        this.pendingStrikes.splice(i, 1);
        this.triggerLightningStrike(ps.x, ps.y, ps.radius, ps.dmg, true, ps.crit);
      }
    }
    for (let i = this.lightnings.length - 1; i >= 0; i--) {
      this.lightnings[i].life -= dt;
      if (this.lightnings[i].life <= 0) this.lightnings.splice(i, 1);
    }
  }

  // ===== 적 업데이트 & 전투 =====
  updateEnemies(dt, stats) {
    const p = this.player;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;

      // 너무 멀리 떨어진 일반 적은 플레이어 반대편으로 재배치 (항상 긴장감 유지)
      if (!e.isElite && !e.isFinalBoss && dist > 1150) {
        const ang = Math.random() * Math.PI * 2;
        const spawnD = Math.hypot(this.renderer.width / 2, this.renderer.height / 2) + 80;
        e.x = p.x + Math.cos(ang) * spawnD;
        e.y = p.y + Math.sin(ang) * spawnD;
        continue;
      }

      const dirX = dx / dist;
      const dirY = dy / dist;
      e.facing = dirX >= 0 ? 1 : -1;

      // 적 간 소프트 밀어내기 (Horde 느낌)
      let sepX = 0;
      let sepY = 0;
      if (e.shape !== 'ghost') {
        const neighbors = this.grid.query(e.x, e.y, e.radius * 2.1);
        for (let j = 0; j < neighbors.length; j++) {
          const o = neighbors[j];
          if (o === e) continue;
          const ox = e.x - o.x;
          const oy = e.y - o.y;
          const od = Math.hypot(ox, oy);
          const minD = e.radius + o.radius;
          if (od > 0.01 && od < minD) {
            const push = (minD - od) / minD;
            sepX += (ox / od) * push * 95;
            sepY += (oy / od) * push * 95;
          }
        }
      }

      // 넉백 감쇠
      e.vx *= Math.pow(0.05, dt);
      e.vy *= Math.pow(0.05, dt);

      e.x += (dirX * e.speed + sepX + e.vx) * dt;
      e.y += (dirY * e.speed + sepY + e.vy) * dt;

      // 원거리 적 / 최종 보스 탄환 패턴
      if (e.ranged && dist < 520) {
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          if (e.isFinalBoss) {
            e.shootTimer = 2.4;
            const ringCount = 10;
            const baseA = Math.atan2(dy, dx);
            for (let k = 0; k < ringCount; k++) {
              const a = baseA + (Math.PI * 2 * k) / ringCount;
              this.projectiles.push({
                kind: 'enemy_orb',
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 210,
                vy: Math.sin(a) * 210,
                radius: 7,
                damage: 18,
                life: 3.0
              });
            }
          } else {
            e.shootTimer = 3.2;
            this.projectiles.push({
              kind: 'enemy_orb',
              x: e.x,
              y: e.y,
              vx: dirX * 195,
              vy: dirY * 195,
              radius: 5.5,
              damage: 12,
              life: 2.6
            });
          }
        }
      }

      // 플레이어 접촉 피격
      if (dist < e.radius + p.radius - 3) {
        this.hurtPlayer(e.damage, stats);
      }
    }
  }

  damageEnemy(e, rawDamage, weaponId, isCrit, kbX, kbY) {
    if (e.hp <= 0) return false;
    const dmg = Math.max(1, Math.round(rawDamage * (isCrit ? 1.85 : 1) * (0.92 + Math.random() * 0.16)));
    e.hp -= dmg;
    e.hitFlash = 0.09;

    const kbFactor = 1 - (e.knockbackRes || 0);
    if (kbX || kbY) {
      e.vx += kbX * kbFactor;
      e.vy += kbY * kbFactor;
    }

    if (weaponId) {
      this.weaponDamage[weaponId] = (this.weaponDamage[weaponId] || 0) + dmg;
    }

    sound.playHit(isCrit);
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - e.radius,
      String(dmg),
      isCrit ? '#fde047' : '#ffffff',
      isCrit
    );

    if (e.hp <= 0) {
      this.killEnemy(e);
      return true;
    }
    return false;
  }

  killEnemy(e) {
    const idx = this.enemies.indexOf(e);
    if (idx >= 0) this.enemies.splice(idx, 1);
    this.kills += 1;

    // 사망 파티클
    const count = e.isFinalBoss ? 36 : e.isElite ? 18 : 6;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * (e.isElite || e.isFinalBoss ? 190 : 95);
      this.particles.push({
        x: e.x,
        y: e.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: e.isElite || e.isFinalBoss ? 6 : 4,
        color: i % 2 === 0 ? e.color : '#ff4d6d',
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }

    // 경험치 젬 드롭 (최적화: 젬이 260개 넘으면 가까운 젬에 합산)
    this.spawnGem(e.x, e.y, e.xp);

    // 보물상자 드롭 (엘리트/보스)
    if (e.dropsChest) {
      this.pickups.push({ type: 'chest', x: e.x, y: e.y });
    } else if (Math.random() < 0.03) {
      this.pickups.push({ type: 'gold', x: e.x + 8, y: e.y, value: 8 });
    }

    // 최종 보스 처치 시 승리!
    if (e.isFinalBoss && !this.endless) {
      this.camera.shake = 22;
      this.screenFlash = 0.7;
      sound.playChest();
      this.finishRun(true);
    }
  }

  spawnGem(x, y, value) {
    if (this.gems.length > 260) {
      // 가장 가까운 기존 젬에 합치기
      let nearest = this.gems[0];
      let minD = Infinity;
      for (let i = 0; i < this.gems.length; i++) {
        const g = this.gems[i];
        if (g.magnetized) continue;
        const d = (g.x - x) * (g.x - x) + (g.y - y) * (g.y - y);
        if (d < minD) {
          minD = d;
          nearest = g;
        }
      }
      if (nearest) {
        nearest.value += value;
        return;
      }
    }
    this.gems.push({ x, y, value, magnetized: false });
  }

  hurtPlayer(rawDamage, stats) {
    const p = this.player;
    if (p.invuln > 0) return;
    const dmg = Math.max(1, Math.round(rawDamage - stats.armor));
    p.hp -= dmg;
    p.invuln = 0.42;
    p.hurtFlash = 0.22;
    this.camera.shake = Math.max(this.camera.shake, 9);
    sound.playPlayerHurt();
    this.spawnFloatingText(p.x, p.y - 22, `-${dmg}`, '#ff0a54', true);

    if (p.hp <= 0) {
      if (p.revivals > 0) {
        p.revivals -= 1;
        p.hp = Math.round(p.maxHp * 0.55);
        p.invuln = 2.4;
        this.screenFlash = 0.65;
        this.camera.shake = 16;
        sound.playRosary();
        // 부활 충격파로 주변 적 밀쳐내기
        for (const e of this.enemies) {
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < 320) {
            e.vx += (dx / d) * 320;
            e.vy += (dy / d) * 320;
          }
        }
        this.cb.onBanner?.('🪽 불사의 계약 발동! 부활했습니다!', '#fde047');
      } else {
        p.hp = 0;
        sound.playGameOver();
        this.finishRun(false);
      }
    }
  }

  hitPropsInCircle(cx, cy, r) {
    for (let i = this.props.length - 1; i >= 0; i--) {
      const prop = this.props[i];
      if (Math.hypot(prop.x - cx, prop.y - cy) <= r + 14) {
        this.breakProp(i);
      }
    }
  }

  hitPropsInRect(minX, maxX, minY, maxY) {
    for (let i = this.props.length - 1; i >= 0; i--) {
      const prop = this.props[i];
      if (prop.x >= minX - 12 && prop.x <= maxX + 12 && prop.y >= minY - 12 && prop.y <= maxY + 12) {
        this.breakProp(i);
      }
    }
  }

  breakProp(idx) {
    const prop = this.props[idx];
    this.props.splice(idx, 1);
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.push({
        x: prop.x,
        y: prop.y,
        vx: Math.cos(a) * 80,
        vy: Math.sin(a) * 80,
        size: 4,
        color: '#fb923c',
        life: 0.4,
        maxLife: 0.4
      });
    }
    const r = Math.random();
    if (r < 0.34) this.pickups.push({ type: 'meat', x: prop.x, y: prop.y });
    else if (r < 0.58) this.pickups.push({ type: 'gold', x: prop.x, y: prop.y, value: 20 });
    else if (r < 0.78) this.pickups.push({ type: 'magnet', x: prop.x, y: prop.y });
    else this.pickups.push({ type: 'rosary', x: prop.x, y: prop.y });
  }

  updateGemsAndPickups(dt, stats) {
    const p = this.player;
    const magnetRange = p.magnetBoostTimer > 0 ? 9999 : stats.magnet;

    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = p.x - g.x;
      const dy = p.y - g.y;
      const d = Math.hypot(dx, dy);

      if (d < magnetRange) g.magnetized = true;
      if (g.magnetized) {
        const pullSpd = p.magnetBoostTimer > 0 ? 680 : 480;
        g.x += (dx / (d || 1)) * pullSpd * dt;
        g.y += (dy / (d || 1)) * pullSpd * dt;
      }

      if (d < p.radius + 12) {
        this.gems.splice(i, 1);
        sound.playGem();
        this.gainXp(g.value * stats.greed);
      }
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const item = this.pickups[i];
      const d = Math.hypot(p.x - item.x, p.y - item.y);
      if (d < p.radius + 18) {
        this.pickups.splice(i, 1);
        if (item.type === 'chest') {
          this.openTreasureChest();
          return;
        } else if (item.type === 'meat') {
          sound.playPickup();
          const heal = Math.round(p.maxHp * 0.32 + 15);
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.spawnFloatingText(p.x, p.y - 24, `+${heal} HP`, '#4ade80', true);
        } else if (item.type === 'gold') {
          sound.playPickup();
          const amt = Math.round((item.value || 15) * stats.greed);
          this.runGold += amt;
          this.spawnFloatingText(p.x, p.y - 24, `+${amt}G`, '#fbbf24', false);
        } else if (item.type === 'magnet') {
          sound.playPickup();
          p.magnetBoostTimer = 1.6;
          this.cb.onBanner?.('🧲 성스러운 자석! 맵의 모든 보석을 끌어당깁니다!', '#38bdf8');
        } else if (item.type === 'rosary') {
          sound.playRosary();
          this.screenFlash = 0.75;
          this.camera.shake = 14;
          for (let k = this.enemies.length - 1; k >= 0; k--) {
            const e = this.enemies[k];
            if (!e.isFinalBoss && !e.isElite) {
              if (Math.hypot(e.x - p.x, e.y - p.y) < Math.max(this.renderer.width, this.renderer.height) * 0.72) {
                this.killEnemy(e);
              }
            }
          }
          this.cb.onBanner?.('✝️ 로자리오 발동! 화면의 적을 정화했습니다!', '#f8fafc');
        }
      }
    }
  }

  gainXp(amount) {
    const p = this.player;
    p.xp += amount;
    if (p.xp >= p.xpToNext) {
      p.xp -= p.xpToNext;
      p.level += 1;
      p.xpToNext = Math.round(10 + p.level * 8 + Math.pow(p.level, 1.45) * 2.1);

      // 레벨업 충격파 파티클
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        size: 56,
        color: '#ffd166',
        life: 0.4,
        maxLife: 0.4,
        ring: true
      });

      sound.playLevelUp();
      this.state = 'levelup';
      const choices = this.generateLevelUpChoices();
      this.cb.onLevelUp?.(p.level, choices);
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const t = this.floatingTexts[i];
      t.y -= 34 * dt;
      t.life -= dt;
      if (t.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  spawnExplosion(x, y, radius, color) {
    this.particles.push({ x, y, vx: 0, vy: 0, size: radius * 0.75, color, life: 0.25, maxLife: 0.25, ring: true });
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 110;
      this.particles.push({
        x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, size: 5, color: i % 2 === 0 ? '#fef08a' : color, life: 0.28, maxLife: 0.28
      });
    }
  }

  spawnFloatingText(x, y, text, color, crit) {
    if (this.floatingTexts.length > 75) this.floatingTexts.shift();
    this.floatingTexts.push({ x, y, text, color, crit, life: crit ? 0.65 : 0.48, maxLife: crit ? 0.65 : 0.48 });
  }

  findNearestEnemy(x, y, maxRange = 600) {
    let best = null;
    let bestD2 = maxRange * maxRange;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      const dx = e.x - x;
      const dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  finishRun(victory) {
    const bonusGold = Math.round(this.kills * 0.45 + this.time * 0.35 + (victory ? 300 : 0));
    this.runGold += bonusGold;
    this.save.gold += this.runGold;
    this.save.runs += 1;
    if (this.time > this.save.bestTime) this.save.bestTime = Math.floor(this.time);
    if (this.kills > this.save.bestKills) this.save.bestKills = this.kills;
    persistSave(this.save);

    const summary = {
      victory,
      time: this.time,
      kills: this.kills,
      level: this.player.level,
      goldEarned: this.runGold,
      totalGold: this.save.gold,
      weapons: Object.keys(this.weaponStates).map(id => {
        const ws = this.weaponStates[id];
        const evo = ws.evolved ? EVOLUTIONS[ws.evolved] : null;
        const w = WEAPONS[id];
        return {
          id,
          name: evo ? evo.name : w.name,
          icon: evo ? evo.icon : w.icon,
          level: evo ? 'MAX★' : `Lv.${ws.level}`,
          damage: Math.round(this.weaponDamage[id] || 0),
          dps: Math.round((this.weaponDamage[id] || 0) / Math.max(1, this.time))
        };
      }).sort((a, b) => b.damage - a.damage)
    };

    if (victory) {
      this.state = 'victory';
      this.cb.onVictory?.(summary);
    } else {
      this.state = 'gameover';
      this.cb.onGameOver?.(summary);
    }
  }

  buyMetaUpgrade(id) {
    const def = META_UPGRADES.find(m => m.id === id);
    if (!def) return false;
    const cur = this.save.meta[id] || 0;
    if (cur >= def.maxLevel) return false;
    const cost = this.getMetaCost(def, cur);
    if (this.save.gold < cost) return false;
    this.save.gold -= cost;
    this.save.meta[id] = cur + 1;
    persistSave(this.save);
    sound.playPickup();
    return true;
  }

  getMetaCost(def, level) {
    return Math.round(def.baseCost * Math.pow(1.65, level));
  }

  getHudSnapshot() {
    const p = this.player;
    const boss = this.enemies.find(e => e.isFinalBoss);
    return {
      time: this.time,
      kills: this.kills,
      gold: this.runGold,
      level: p.level,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      xpRatio: Math.min(1, p.xp / p.xpToNext),
      weapons: Object.keys(this.weaponStates).map(id => {
        const ws = this.weaponStates[id];
        const evo = ws.evolved ? EVOLUTIONS[ws.evolved] : null;
        return {
          icon: evo ? evo.icon : WEAPONS[id].icon,
          label: evo ? '★' : String(ws.level),
          evolved: !!evo,
          name: evo ? evo.name : WEAPONS[id].name
        };
      }),
      passives: Object.keys(this.passives).map(id => ({
        icon: PASSIVES[id].icon,
        label: String(this.passives[id]),
        name: PASSIVES[id].name
      })),
      boss: boss ? { name: boss.name, hp: boss.hp, maxHp: boss.maxHp } : null
    };
  }
}
