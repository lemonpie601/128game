// 고성능 2D 캔버스 렌더러 — 고딕 다크 판타지 픽셀풍 프로시저럴 아트 + 주스 이펙트

import { EVOLUTIONS, WEAPONS } from './data.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.tilePattern = this.createFloorPattern();
    this.resize();
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  createFloorPattern() {
    const c = document.createElement('canvas');
    const size = 128;
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');

    // 어두운 고딕 성채 석재 바닥
    g.fillStyle = '#12131c';
    g.fillRect(0, 0, size, size);

    // 타일 블록 (4x4 = 32px)
    const t = 32;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        const shade = ((x * 7 + y * 13) % 5) * 2;
        g.fillStyle = `rgb(${21 + shade}, ${22 + shade}, ${33 + shade})`;
        g.fillRect(x * t + 1, y * t + 1, t - 2, t - 2);

        // 미세 하이라이트 & 균열
        g.fillStyle = 'rgba(255,255,255,0.025)';
        g.fillRect(x * t + 2, y * t + 2, t - 4, 2);
        g.fillStyle = 'rgba(0,0,0,0.28)';
        g.fillRect(x * t + 1, y * t + t - 3, t - 2, 2);

        if ((x + y * 3) % 5 === 0) {
          g.strokeStyle = 'rgba(10,10,16,0.55)';
          g.lineWidth = 1;
          g.beginPath();
          g.moveTo(x * t + 7, y * t + 9);
          g.lineTo(x * t + 16, y * t + 18);
          g.lineTo(x * t + 22, y * t + 15);
          g.stroke();
        }
      }
    }

    // 희미한 이끼/혈흔 디테일
    g.fillStyle = 'rgba(72, 149, 239, 0.03)';
    g.fillRect(14, 70, 12, 8);
    g.fillStyle = 'rgba(180, 30, 60, 0.035)';
    g.fillRect(86, 22, 14, 9);

    return c;
  }

  render(game) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const camX = game.camera.x + game.camera.shakeX;
    const camY = game.camera.y + game.camera.shakeY;

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    // 1. 무한 타일 배경
    const pattern = ctx.createPattern(this.tilePattern, 'repeat');
    ctx.save();
    ctx.translate(Math.floor(w / 2 - camX), Math.floor(h / 2 - camY));
    ctx.fillStyle = pattern;
    ctx.fillRect(camX - w / 2 - 128, camY - h / 2 - 128, w + 256, h + 256);

    // 2. 장판 (성수 / 라 보라)
    this.drawZones(ctx, game);

    // 3. 마늘 결계 오라
    this.drawGarlicAura(ctx, game);

    // 4. 촛불 기둥 (Props)
    this.drawProps(ctx, game, camX, camY, w, h);

    // 5. 경험치 보석 & 픽업 & 보물상자
    this.drawPickups(ctx, game, camX, camY, w, h);

    // 6. 적 그림자 + 적 본체 (Y 정렬 대신 타입/반경 배치로 빠르고 깔끔하게)
    this.drawEnemies(ctx, game, camX, camY, w, h);

    // 7. 플레이어
    this.drawPlayer(ctx, game);

    // 8. 무기 이펙트 (수호 성서, 휩, 투사체, 번개)
    this.drawOrbitals(ctx, game);
    this.drawSlashes(ctx, game);
    this.drawProjectiles(ctx, game, camX, camY, w, h);
    this.drawLightnings(ctx, game);

    // 9. 파티클 & 플로팅 데미지 숫자
    this.drawParticles(ctx, game);
    this.drawFloatingTexts(ctx, game);

    ctx.restore();

    // 10. 화면 효과 (저체력 붉은 비네트, 로자리오 플래시, 보스 경계, 화면 밖 보물/보스 화살표)
    this.drawScreenOverlays(ctx, game, w, h, camX, camY);

    ctx.restore();
  }

  drawZones(ctx, game) {
    for (const z of game.zones) {
      const alpha = Math.min(1, z.life / 0.5) * 0.55;
      const pulse = 1 + Math.sin(game.time * 8 + z.seed) * 0.06;
      const r = z.radius * pulse;

      const grad = ctx.createRadialGradient(z.x, z.y, r * 0.1, z.x, z.y, r);
      if (z.evolved) {
        grad.addColorStop(0, `rgba(0, 245, 212, ${alpha * 0.9})`);
        grad.addColorStop(0.6, `rgba(56, 189, 248, ${alpha * 0.6})`);
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        grad.addColorStop(0, `rgba(125, 211, 252, ${alpha * 0.85})`);
        grad.addColorStop(0.65, `rgba(37, 99, 235, ${alpha * 0.5})`);
        grad.addColorStop(1, 'rgba(37, 99, 235, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r, 0, Math.PI * 2);
      ctx.fill();

      // 거품 / 성스러운 불꽃 테두리
      ctx.strokeStyle = z.evolved
        ? `rgba(165, 243, 252, ${alpha})`
        : `rgba(96, 165, 250, ${alpha * 0.9})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(z.x, z.y, r * 0.88, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawGarlicAura(ctx, game) {
    const gState = game.weaponStates.garlic;
    if (!gState || gState.level <= 0) return;
    const p = game.player;
    const evo = !!gState.evolved;
    const radius = gState.currentRadius || 72;
    const pulse = 1 + Math.sin(game.time * 6) * 0.04;

    ctx.save();
    const grad = ctx.createRadialGradient(p.x, p.y, radius * 0.15, p.x, p.y, radius * pulse);
    if (evo) {
      grad.addColorStop(0, 'rgba(157, 78, 221, 0.04)');
      grad.addColorStop(0.75, 'rgba(157, 78, 221, 0.18)');
      grad.addColorStop(1, 'rgba(247, 37, 133, 0.36)');
    } else {
      grad.addColorStop(0, 'rgba(199, 249, 204, 0.02)');
      grad.addColorStop(0.75, 'rgba(199, 249, 204, 0.12)');
      grad.addColorStop(1, 'rgba(199, 249, 204, 0.28)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = evo ? 'rgba(247, 37, 133, 0.65)' : 'rgba(199, 249, 204, 0.45)';
    ctx.lineWidth = evo ? 2.5 : 1.5;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -game.time * 24;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawProps(ctx, game, camX, camY, w, h) {
    const pad = 80;
    for (const prop of game.props) {
      if (Math.abs(prop.x - camX) > w / 2 + pad || Math.abs(prop.y - camY) > h / 2 + pad) continue;
      // 바닥 그림자
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(prop.x, prop.y + 12, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 고딕 촛대 (Candelabra)
      ctx.fillStyle = '#78716c';
      ctx.fillRect(prop.x - 3, prop.y - 8, 6, 20);
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(prop.x - 10, prop.y - 4, 20, 3);
      ctx.fillRect(prop.x - 7, prop.y + 10, 14, 3);

      // 흔들리는 불꽃 + 글로우
      const flicker = Math.sin(game.time * 16 + prop.seed) * 2;
      const g = ctx.createRadialGradient(prop.x, prop.y - 12, 2, prop.x, prop.y - 12, 34);
      g.addColorStop(0, 'rgba(255, 190, 60, 0.45)');
      g.addColorStop(1, 'rgba(255, 100, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 12, 34, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 12, 5 + flicker * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(prop.x, prop.y - 12, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawPickups(ctx, game, camX, camY, w, h) {
    const pad = 60;
    // 경험치 젬
    for (const gem of game.gems) {
      if (Math.abs(gem.x - camX) > w / 2 + pad || Math.abs(gem.y - camY) > h / 2 + pad) continue;
      const bob = Math.sin(game.time * 5 + gem.x) * 1.6;
      const s = gem.value >= 25 ? 8 : gem.value >= 8 ? 6.5 : 5;
      const color = gem.value >= 25 ? '#fbbf24' : gem.value >= 10 ? '#f43f5e' : gem.value >= 5 ? '#34d399' : '#38bdf8';
      const inner = gem.value >= 25 ? '#fef08a' : gem.value >= 10 ? '#fda4af' : gem.value >= 5 ? '#a7f3d0' : '#bae6fd';

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(gem.x, gem.y - s + bob);
      ctx.lineTo(gem.x + s * 0.72, gem.y + bob);
      ctx.lineTo(gem.x, gem.y + s + bob);
      ctx.lineTo(gem.x - s * 0.72, gem.y + bob);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.moveTo(gem.x, gem.y - s * 0.5 + bob);
      ctx.lineTo(gem.x + s * 0.3, gem.y + bob);
      ctx.lineTo(gem.x, gem.y + s * 0.5 + bob);
      ctx.lineTo(gem.x - s * 0.3, gem.y + bob);
      ctx.closePath();
      ctx.fill();
    }

    // 특수 드롭 & 보물상자
    for (const item of game.pickups) {
      if (Math.abs(item.x - camX) > w / 2 + pad || Math.abs(item.y - camY) > h / 2 + pad) continue;
      const bob = Math.sin(game.time * 4.5 + item.x) * 3;

      if (item.type === 'chest') {
        // 황금 빛기둥
        const glow = ctx.createRadialGradient(item.x, item.y, 4, item.x, item.y, 38);
        glow.addColorStop(0, 'rgba(255, 215, 0, 0.7)');
        glow.addColorStop(1, 'rgba(255, 215, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(item.x, item.y, 38, 0, Math.PI * 2);
        ctx.fill();

        // 상자 본체
        ctx.fillStyle = '#92400e';
        ctx.fillRect(item.x - 14, item.y - 10 + bob, 28, 20);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(item.x - 15, item.y - 12 + bob, 30, 6);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.strokeRect(item.x - 14, item.y - 10 + bob, 28, 20);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(item.x - 3, item.y - 4 + bob, 6, 6);
      } else {
        const bg = item.type === 'meat' ? '#ef4444'
          : item.type === 'magnet' ? '#3b82f6'
          : item.type === 'rosary' ? '#f8fafc'
          : '#f59e0b';
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath();
        ctx.ellipse(item.x, item.y + 11, 10, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.arc(item.x, item.y + bob, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = '13px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const emoji = item.type === 'meat' ? '🍗' : item.type === 'magnet' ? '🧲' : item.type === 'rosary' ? '✝️' : '🪙';
        ctx.fillText(emoji, item.x, item.y + bob + 1);
      }
    }
  }

  drawEnemies(ctx, game, camX, camY, w, h) {
    const pad = 70;
    for (const e of game.enemies) {
      if (Math.abs(e.x - camX) > w / 2 + pad || Math.abs(e.y - camY) > h / 2 + pad) continue;

      const walk = Math.sin(game.time * 10 + e.seed) * 2.2;
      const r = e.radius;
      const flash = e.hitFlash > 0;

      // 그림자
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(e.x, e.y + r * 0.85, r * 0.85, r * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      // 엘리트 / 보스 오라
      if (e.isElite || e.isFinalBoss) {
        const auraR = r * (1.65 + Math.sin(game.time * 6) * 0.12);
        const grad = ctx.createRadialGradient(e.x, e.y, r * 0.4, e.x, e.y, auraR);
        grad.addColorStop(0, e.isFinalBoss ? 'rgba(220,38,38,0.55)' : 'rgba(245,158,11,0.5)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(e.x, e.y, auraR, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      ctx.translate(e.x, e.y + walk);
      if (e.facing < 0) ctx.scale(-1, 1);

      const bodyCol = flash ? '#ffffff' : e.color;

      if (e.shape === 'bat') {
        const flap = Math.sin(game.time * 22 + e.seed) * 7;
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.moveTo(0, -4);
        ctx.lineTo(-r * 1.4, -r * 0.5 + flap);
        ctx.lineTo(-r * 0.7, r * 0.4);
        ctx.lineTo(0, r * 0.2);
        ctx.lineTo(r * 0.7, r * 0.4);
        ctx.lineTo(r * 1.4, -r * 0.5 + flap);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (e.shape === 'ghost') {
        ctx.globalAlpha = flash ? 1 : 0.78;
        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.arc(0, -3, r * 0.85, Math.PI, 0);
        ctx.lineTo(r * 0.85, r * 0.8);
        ctx.lineTo(r * 0.3, r * 0.45);
        ctx.lineTo(0, r * 0.85);
        ctx.lineTo(-r * 0.3, r * 0.45);
        ctx.lineTo(-r * 0.85, r * 0.8);
        ctx.closePath();
        ctx.fill();
      } else if (e.shape === 'golem') {
        ctx.fillStyle = bodyCol;
        ctx.fillRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
        ctx.strokeStyle = flash ? '#fff' : '#f97316';
        ctx.lineWidth = 2;
        ctx.strokeRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7);
      } else if (e.shape === 'boss' || e.shape === 'finalboss') {
        // 망토 + 뿔 달린 군주
        ctx.fillStyle = flash ? '#ffffff' : (e.isFinalBoss ? '#450a0a' : '#78350f');
        ctx.beginPath();
        ctx.moveTo(-r * 0.9, -r * 0.5);
        ctx.lineTo(-r * 1.25, r * 0.95);
        ctx.lineTo(r * 1.25, r * 0.95);
        ctx.lineTo(r * 0.9, -r * 0.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.arc(0, -r * 0.1, r * 0.78, 0, Math.PI * 2);
        ctx.fill();

        // 왕관 / 뿔
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.65);
        ctx.lineTo(-r * 0.75, -r * 1.25);
        ctx.lineTo(-r * 0.2, -r * 0.8);
        ctx.lineTo(0, -r * 1.3);
        ctx.lineTo(r * 0.2, -r * 0.8);
        ctx.lineTo(r * 0.75, -r * 1.25);
        ctx.lineTo(r * 0.55, -r * 0.65);
        ctx.closePath();
        ctx.fill();
      } else {
        // 스켈레톤 / 좀비 / 늑대인간 / 뱀파이어
        ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
        ctx.fillRect(-r * 0.55, 0, r * 1.1, r * 0.82);

        ctx.fillStyle = bodyCol;
        ctx.beginPath();
        ctx.arc(0, -r * 0.2, r * 0.72, 0, Math.PI * 2);
        ctx.fill();

        if (e.shape === 'wolf') {
          // 귀
          ctx.beginPath();
          ctx.moveTo(-r * 0.5, -r * 0.6);
          ctx.lineTo(-r * 0.7, -r * 1.15);
          ctx.lineTo(-r * 0.1, -r * 0.78);
          ctx.moveTo(r * 0.5, -r * 0.6);
          ctx.lineTo(r * 0.7, -r * 1.15);
          ctx.lineTo(r * 0.1, -r * 0.78);
          ctx.fill();
        } else if (e.shape === 'vampire') {
          ctx.fillStyle = '#7f1d1d';
          ctx.fillRect(-r * 0.75, -r * 0.1, r * 1.5, r * 0.9);
        }
      }

      // 눈빛
      if (!flash) {
        ctx.fillStyle = e.eyeColor;
        ctx.fillRect(r * 0.1, -r * 0.32, Math.max(3, r * 0.22), Math.max(3, r * 0.2));
        ctx.fillRect(-r * 0.35, -r * 0.32, Math.max(3, r * 0.22), Math.max(3, r * 0.2));
      }

      ctx.restore();

      // 엘리트 체력바
      if (e.isElite && !e.isFinalBoss) {
        const bw = r * 2.2;
        ctx.fillStyle = 'rgba(0,0,0,0.7)';
        ctx.fillRect(e.x - bw / 2, e.y - r - 14, bw, 5);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(e.x - bw / 2, e.y - r - 14, bw * Math.max(0, e.hp / e.maxHp), 5);
      }
    }
  }

  drawPlayer(ctx, game) {
    const p = game.player;
    const bob = p.moving ? Math.abs(Math.sin(game.time * 13)) * -4 : Math.sin(game.time * 3) * 1;
    const hit = p.hurtFlash > 0;

    // 그림자
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 16, 15, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(p.x, p.y + bob);
    if (p.facingX < 0) ctx.scale(-1, 1);

    // 망토 휘날림
    const capeSway = p.moving ? Math.sin(game.time * 14) * 5 : Math.sin(game.time * 3) * 2;
    ctx.fillStyle = hit ? '#ffffff' : p.char.cape;
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.lineTo(-18 - capeSway * 0.4, 14);
    ctx.lineTo(4, 12);
    ctx.closePath();
    ctx.fill();

    // 몸통 갑옷/로브
    ctx.fillStyle = hit ? '#ffffff' : p.char.color;
    ctx.fillRect(-9, -4, 18, 17);
    ctx.fillStyle = hit ? '#ffffff' : p.char.accent;
    ctx.fillRect(-9, 3, 18, 3);

    // 머리
    ctx.fillStyle = hit ? '#ffffff' : '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -10, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // 머리카락/투구
    ctx.fillStyle = hit ? '#ffffff' : p.char.color;
    ctx.beginPath();
    ctx.arc(0, -12, 9.8, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();

    // 눈
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(2, -11, 2.5, 3);
    ctx.fillRect(6, -11, 2.5, 3);

    ctx.restore();

    // 발밑 체력바 (뱀서 스타일)
    const barW = 42;
    const barH = 5;
    const bx = p.x - barW / 2;
    const by = p.y + 23;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
    const hpRatio = Math.max(0, p.hp / p.maxHp);
    ctx.fillStyle = hpRatio > 0.4 ? '#ef4444' : '#ff0a54';
    ctx.fillRect(bx, by, barW * hpRatio, barH);
  }

  drawOrbitals(ctx, game) {
    for (const orb of game.orbitals) {
      ctx.save();
      ctx.translate(orb.x, orb.y);
      ctx.rotate(orb.angle * 2);

      // 광채
      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, orb.radius * 1.6);
      glow.addColorStop(0, orb.evolved ? 'rgba(247, 37, 133, 0.7)' : 'rgba(255, 209, 102, 0.65)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, orb.radius * 1.6, 0, Math.PI * 2);
      ctx.fill();

      // 성서 본체
      const s = orb.radius;
      ctx.fillStyle = orb.evolved ? '#9d0208' : '#b45309';
      ctx.fillRect(-s * 0.7, -s * 0.9, s * 1.4, s * 1.8);
      ctx.fillStyle = orb.evolved ? '#ffccd5' : '#fef3c7';
      ctx.fillRect(-s * 0.48, -s * 0.7, s * 0.96, s * 1.4);
      ctx.fillStyle = orb.evolved ? '#f72585' : '#f59e0b';
      ctx.fillRect(-2, -s * 0.45, 4, s * 0.9);
      ctx.fillRect(-s * 0.35, -2, s * 0.7, 4);

      ctx.restore();
    }
  }

  drawSlashes(ctx, game) {
    for (const s of game.slashes) {
      const progress = 1 - s.life / s.maxLife;
      const alpha = Math.max(0, 1 - progress);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(s.dir, 1);

      const grad = ctx.createLinearGradient(0, 0, s.width, 0);
      if (s.evolved) {
        grad.addColorStop(0, `rgba(255, 10, 84, 0)`);
        grad.addColorStop(0.5, `rgba(255, 10, 84, ${alpha})`);
        grad.addColorStop(1, `rgba(255, 220, 230, ${alpha})`);
      } else {
        grad.addColorStop(0, `rgba(255, 255, 255, 0)`);
        grad.addColorStop(0.5, `rgba(255, 90, 120, ${alpha})`);
        grad.addColorStop(1, `rgba(255, 255, 255, ${alpha})`);
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(s.width * 0.5, 0, s.width * 0.52, s.height * (0.4 + 0.5 * (1 - progress)), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.9})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.quadraticCurveTo(s.width * 0.55, -s.height * 0.55, s.width, 0);
      ctx.stroke();

      ctx.restore();
    }
  }

  drawProjectiles(ctx, game, camX, camY, w, h) {
    const pad = 60;
    for (const pr of game.projectiles) {
      if (Math.abs(pr.x - camX) > w / 2 + pad || Math.abs(pr.y - camY) > h / 2 + pad) continue;
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(Math.atan2(pr.vy, pr.vx));

      if (pr.kind === 'enemy_orb') {
        ctx.fillStyle = '#ff0a54';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'knife') {
        ctx.fillStyle = pr.evolved ? '#00f5d4' : '#e0fbfc';
        ctx.beginPath();
        ctx.moveTo(pr.radius * 1.8, 0);
        ctx.lineTo(-pr.radius, -pr.radius * 0.55);
        ctx.lineTo(-pr.radius * 0.5, 0);
        ctx.lineTo(-pr.radius, pr.radius * 0.55);
        ctx.closePath();
        ctx.fill();
      } else if (pr.kind === 'fire') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.radius * 1.7);
        g.addColorStop(0, '#fef08a');
        g.addColorStop(0.5, pr.evolved ? '#ff0054' : '#ff6b35');
        g.addColorStop(1, 'rgba(255, 60, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 1.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 마력 화살
        ctx.fillStyle = pr.evolved ? '#ffffff' : '#4cc9f0';
        ctx.shadowColor = '#4cc9f0';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.ellipse(0, 0, pr.radius * 1.5, pr.radius * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      ctx.restore();
    }
  }

  drawLightnings(ctx, game) {
    for (const l of game.lightnings) {
      const alpha = Math.max(0, l.life / l.maxLife);
      ctx.save();
      // 낙뢰 폭발 원
      const grad = ctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, l.radius);
      grad.addColorStop(0, `rgba(255,255,255,${alpha * 0.85})`);
      grad.addColorStop(0.5, l.evolved ? `rgba(0, 245, 212, ${alpha * 0.65})` : `rgba(255, 230, 109, ${alpha * 0.6})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.radius, 0, Math.PI * 2);
      ctx.fill();

      // 번개 줄기
      ctx.strokeStyle = l.evolved ? `rgba(0, 245, 212, ${alpha})` : `rgba(255, 240, 150, ${alpha})`;
      ctx.lineWidth = l.evolved ? 5 : 3.5;
      ctx.beginPath();
      ctx.moveTo(l.x + (Math.random() - 0.5) * 18, l.y - 420);
      for (let i = 1; i <= 6; i++) {
        ctx.lineTo(l.x + (Math.random() - 0.5) * 28, l.y - 420 + i * 70);
      }
      ctx.lineTo(l.x, l.y);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(ctx, game) {
    for (const pt of game.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      if (pt.ring) {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3 * alpha;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.8 - alpha * 0.8), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawFloatingTexts(ctx, game) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of game.floatingTexts) {
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.font = t.crit ? '900 18px "Pretendard", system-ui, sans-serif' : '700 13px "Pretendard", system-ui, sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  drawScreenOverlays(ctx, game, w, h, camX, camY) {
    // 저체력 붉은 비네트
    const hpRatio = game.player.hp / game.player.maxHp;
    if (hpRatio < 0.35) {
      const pulse = 0.28 + Math.sin(game.time * 7) * 0.1;
      const vGrad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
      vGrad.addColorStop(0, 'rgba(0,0,0,0)');
      vGrad.addColorStop(1, `rgba(220, 20, 60, ${pulse * (1 - hpRatio / 0.35)})`);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, w, h);
    }

    // 로자리오 / 레벨업 화면 플래시
    if (game.screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 250, 220, ${Math.min(0.65, game.screenFlash)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 화면 밖 보물상자 & 보스 방향 화살표 인디케이터
    const targets = [];
    for (const item of game.pickups) {
      if (item.type === 'chest') targets.push({ x: item.x, y: item.y, color: '#fbbf24', label: '🎁' });
    }
    for (const e of game.enemies) {
      if (e.isFinalBoss || e.isElite) {
        targets.push({ x: e.x, y: e.y, color: e.isFinalBoss ? '#ef4444' : '#f59e0b', label: '💀' });
      }
    }

    for (const t of targets) {
      const sx = t.x - camX + w / 2;
      const sy = t.y - camY + h / 2;
      if (sx > 24 && sx < w - 24 && sy > 24 && sy < h - 24) continue;
      const angle = Math.atan2(sy - h / 2, sx - w / 2);
      const margin = 44;
      const ix = Math.max(margin, Math.min(w - margin, w / 2 + Math.cos(angle) * (w / 2 - margin)));
      const iy = Math.max(margin + 36, Math.min(h - margin, h / 2 + Math.sin(angle) * (h / 2 - margin)));

      ctx.save();
      ctx.translate(ix, iy);
      ctx.fillStyle = 'rgba(15, 16, 26, 0.85)';
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.font = '14px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t.label, 0, 1);
      ctx.restore();
    }
  }
}
