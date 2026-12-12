/* Taiko Web Engine — Hardware-Clock Rhythm Sync, Multi-Touch 4-Zone Drum, Keyboard & USB Gamepad */

(() => {
  const STORAGE_OFFSET = 'taiko_audio_offset_v1';
  const STORAGE_BEST_PREFIX = 'taiko_best_v1_';

  const JUDGE_GOOD = 0.055; // 良 (±55ms)
  const JUDGE_OK = 0.115;   // 可 (±115ms)
  const JUDGE_BAD = 0.155;  // 不可 window
  const DIFF_NAMES = {
    easy: '梅（簡單）',
    normal: '竹（普通）',
    hard: '松（困難）',
    oni: '鬼（魔鬼）'
  };

  // DOM
  const hudSongTitle = document.getElementById('hudSongTitle');
  const hudSongSub = document.getElementById('hudSongSub');
  const scoreVal = document.getElementById('scoreVal');
  const soulFill = document.getElementById('soulFill');
  const soulOrb = document.getElementById('soulOrb');
  const clearBadge = document.getElementById('clearBadge');
  const laneFrame = document.getElementById('laneFrame');
  const laneCanvas = document.getElementById('laneCanvas');
  const laneCtx = laneCanvas.getContext('2d');
  const drumCanvas = document.getElementById('drumCanvas');
  const drumCtx = drumCanvas.getContext('2d');
  const gamepadTag = document.getElementById('gamepadTag');

  const btnMusic = document.getElementById('btnMusic');
  const btnSfx = document.getElementById('btnSfx');
  const btnMenu = document.getElementById('btnMenu');

  const menuModal = document.getElementById('menuModal');
  const songListEl = document.getElementById('songList');
  const mp3Input = document.getElementById('mp3Input');
  const mp3Status = document.getElementById('mp3Status');
  const diffRow = document.getElementById('diffRow');
  const offsetSlider = document.getElementById('offsetSlider');
  const offsetVal = document.getElementById('offsetVal');
  const btnStartSong = document.getElementById('btnStartSong');

  const resultModal = document.getElementById('resultModal');
  const resRank = document.getElementById('resRank');
  const resBanner = document.getElementById('resBanner');
  const resSongInfo = document.getElementById('resSongInfo');
  const resScore = document.getElementById('resScore');
  const resGood = document.getElementById('resGood');
  const resOk = document.getElementById('resOk');
  const resMiss = document.getElementById('resMiss');
  const resCombo = document.getElementById('resCombo');
  const btnRetry = document.getElementById('btnRetry');
  const btnBackMenu = document.getElementById('btnBackMenu');

  const audio = new window.TaikoAudio();

  // Canvas Logical Sizes
  let laneW = 440;
  let laneH = 162;
  let drumW = 380;
  let drumH = 280;

  function resizeCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);

    const lr = laneCanvas.getBoundingClientRect();
    laneW = Math.max(260, Math.round(lr.width));
    laneH = Math.max(120, Math.round(lr.height));
    laneCanvas.width = Math.round(laneW * dpr);
    laneCanvas.height = Math.round(laneH * dpr);
    laneCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const dr = drumCanvas.getBoundingClientRect();
    drumW = Math.max(240, Math.round(dr.width));
    drumH = Math.max(170, Math.round(dr.height));
    drumCanvas.width = Math.round(drumW * dpr);
    drumCanvas.height = Math.round(drumH * dpr);
    drumCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Selection State
  let selectedSongId = window.TAIKO_SONGS[0].id;
  let selectedDiff = 'normal';
  let customTrack = null; // { id: 'custom', title, buffer }
  let offsetMs = Number(localStorage.getItem(STORAGE_OFFSET) || 0);

  offsetSlider.value = String(offsetMs);
  offsetVal.textContent = `${offsetMs > 0 ? '+' : ''}${offsetMs} ms`;

  // Active Gameplay State
  let state = 'menu'; // 'menu' | 'playing' | 'result'
  let notes = [];
  let goGoWindows = [];
  let songDuration = 0;
  let songBpm = 126;
  let songLeadIn = 2.0;
  let scrollSpeed = 300; // px per second
  let isGoGo = false;

  let score = 0;
  let combo = 0;
  let maxCombo = 0;
  let countGood = 0;
  let countOk = 0;
  let countMiss = 0;
  let soul = 0; // 0..100
  let totalJudgeableNotes = 1;
  let activeRollCount = 0;
  let rollDisplayTimer = 0;

  // Visual Feedback State
  let targetFlash = { color: '#fde047', life: 0 };
  let judgePopup = { text: '', color: '#fde047', life: 0 };
  let flyingNotes = [];
  let sparks = [];
  let drumFlashes = { donL: 0, donR: 0, kaL: 0, kaR: 0 };
  let drumBounce = 0;
  let clock = 0;

  // USB Gamepad Tracking
  let prevPadButtons = [];

  function syncAudioButtons() {
    btnMusic.classList.toggle('active', audio.musicEnabled);
    btnMusic.classList.toggle('muted', !audio.musicEnabled);
    btnSfx.classList.toggle('active', audio.sfxEnabled);
    btnSfx.classList.toggle('muted', !audio.sfxEnabled);
  }

  function getBestScore(songId, diff) {
    return Number(localStorage.getItem(`${STORAGE_BEST_PREFIX}${songId}_${diff}`) || 0);
  }

  function saveBestScore(songId, diff, val) {
    const prev = getBestScore(songId, diff);
    if (val > prev) {
      try { localStorage.setItem(`${STORAGE_BEST_PREFIX}${songId}_${diff}`, String(val)); } catch (_) {}
    }
  }

  function renderSongList() {
    songListEl.innerHTML = '';
    const all = [...window.TAIKO_SONGS];
    if (customTrack) {
      all.push({
        id: 'custom',
        title: `🎵 ${customTrack.title}`,
        desc: '自選本機音樂（自動鼓點譜面）',
        bpm: 'MP3'
      });
    }

    for (const s of all) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `song-item ${selectedSongId === s.id ? 'selected' : ''}`;
      const best = getBestScore(s.id, selectedDiff);
      const bestTag = best > 0 ? ` ・ 最高 ${best.toLocaleString()}` : '';
      btn.innerHTML = `
        <div>
          <div class="song-item-title">${s.title}</div>
          <div class="song-item-desc">${s.desc}${bestTag}</div>
        </div>
        <span class="song-bpm">${typeof s.bpm === 'number' ? `${s.bpm} BPM` : s.bpm}</span>
      `;
      btn.addEventListener('click', () => {
        selectedSongId = s.id;
        renderSongList();
      });
      songListEl.appendChild(btn);
    }
  }

  function updateHUD() {
    scoreVal.textContent = score.toLocaleString();
    const clampedSoul = Math.max(0, Math.min(100, soul));
    soulFill.style.width = `${clampedSoul.toFixed(1)}%`;
    const cleared = clampedSoul >= 80;
    soulFill.classList.toggle('cleared', cleared);
    soulOrb.classList.toggle('lit', cleared);
    clearBadge.classList.toggle('cleared', cleared);
    clearBadge.textContent = cleared ? 'CLEAR! 魂燃燒' : 'CLEAR 80%';
  }

  function startSelectedSong() {
    window.scrollTo(0, 0);
    audio.unlock();
    menuModal.classList.remove('visible');
    resultModal.classList.remove('visible');

    score = 0;
    combo = 0;
    maxCombo = 0;
    countGood = 0;
    countOk = 0;
    countMiss = 0;
    soul = 0;
    activeRollCount = 0;
    rollDisplayTimer = 0;
    flyingNotes = [];
    sparks = [];
    isGoGo = false;
    laneFrame.classList.remove('gogo');

    if (selectedSongId === 'custom' && customTrack) {
      const chart = audio.generateChartFromBuffer(customTrack.buffer, selectedDiff, 2.0);
      notes = chart.notes;
      goGoWindows = chart.goGoWindows;
      songDuration = chart.duration;
      songBpm = 135;
      songLeadIn = 2.0;
      hudSongTitle.textContent = customTrack.title;
      hudSongSub.textContent = `MP3 自選曲 ・ ${DIFF_NAMES[selectedDiff]}`;
      audio.startCustomBufferSong(customTrack.buffer, 2.0);
    } else {
      const song = window.TAIKO_SONGS.find((s) => s.id === selectedSongId) || window.TAIKO_SONGS[0];
      const chart = window.buildBuiltInChart(song, selectedDiff);
      notes = chart.notes;
      goGoWindows = chart.goGoWindows;
      songDuration = chart.duration;
      songBpm = song.bpm;
      songLeadIn = song.leadIn;
      hudSongTitle.textContent = song.title;
      hudSongSub.textContent = `${song.bpm} BPM ・ ${DIFF_NAMES[selectedDiff]}`;
      audio.startBuiltInSong(song);
    }

    totalJudgeableNotes = Math.max(1, notes.filter((n) => n.type !== 'roll').length);
    // Scroll speed scales nicely with lane width & BPM
    const speedFactor = selectedDiff === 'oni' ? 1.24 : selectedDiff === 'hard' ? 1.12 : selectedDiff === 'easy' ? 0.88 : 1.0;
    scrollSpeed = Math.max(220, (laneW - 76) * 0.62 * (songBpm / 130) * speedFactor);

    state = 'playing';
    updateHUD();
  }

  function finishSong() {
    state = 'result';
    audio.stopSong();
    laneFrame.classList.remove('gogo');
    saveBestScore(selectedSongId, selectedDiff, score);

    const cleared = soul >= 80;
    const acc = (countGood + countOk * 0.5) / totalJudgeableNotes;
    let rank = 'C';
    if (cleared && acc >= 0.93 && countMiss === 0) rank = 'S+';
    else if (cleared && acc >= 0.88) rank = 'S';
    else if (cleared && acc >= 0.76) rank = 'A';
    else if (cleared) rank = 'B';

    if (cleared) audio.playClearFanfare();

    resRank.textContent = rank;
    resBanner.textContent = cleared ? (countMiss === 0 ? '全連段制霸！！' : '演奏成功！') : '再接再厲！';
    resSongInfo.textContent = `${hudSongTitle.textContent} ・ ${DIFF_NAMES[selectedDiff]}`;
    resScore.textContent = score.toLocaleString();
    resGood.textContent = countGood;
    resOk.textContent = countOk;
    resMiss.textContent = countMiss;
    resCombo.textContent = maxCombo;

    resultModal.classList.add('visible');
    renderSongList();
  }

  function openMenu() {
    audio.stopSong();
    state = 'menu';
    laneFrame.classList.remove('gogo');
    resultModal.classList.remove('visible');
    renderSongList();
    menuModal.classList.add('visible');
  }

  /* ==================== Hit Registration & Judgment ==================== */

  function getEffectiveTime() {
    return audio.getSongTime() - offsetMs / 1000;
  }

  function spawnHitSparks(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 160;
      sparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.5 + Math.random() * 3.5,
        color: i % 2 === 0 ? '#ffffff' : color,
        life: 1
      });
    }
  }

  function spawnFlyingNote(type) {
    const targetX = getTargetX();
    const centerY = laneH * 0.56;
    flyingNotes.push({
      x: targetX,
      y: centerY,
      startX: targetX,
      startY: centerY,
      endX: laneW - 22,
      endY: 16,
      type,
      t: 0
    });
  }

  function rumbleGamepad() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected && p.vibrationActuator && typeof p.vibrationActuator.playEffect === 'function') {
        p.vibrationActuator.playEffect('dual-rumble', {
          startDelay: 0,
          duration: 30,
          weakMagnitude: 0.25,
          strongMagnitude: 0.18
        }).catch(() => {});
        break;
      }
    }
  }

  function triggerDrumHit(kind, side) {
    // kind: 'don' | 'ka', side: 'L' | 'R'
    drumBounce = 1;
    if (kind === 'don') {
      drumFlashes[side === 'L' ? 'donL' : 'donR'] = 1;
      audio.playDon(false);
    } else {
      drumFlashes[side === 'L' ? 'kaL' : 'kaR'] = 1;
      audio.playKa(false);
    }

    if (state !== 'playing') return;

    const now = getEffectiveTime();
    const targetX = getTargetX();
    const laneCenterY = laneH * 0.56;

    // 1. Check active Yellow Drumroll first!
    for (const n of notes) {
      if (n.type === 'roll' && now >= n.time - 0.04 && now <= n.endTime + 0.04) {
        n.hits++;
        activeRollCount = n.hits;
        rollDisplayTimer = 0.7;
        const pts = Math.round(160 * (isGoGo ? 1.2 : 1));
        score += pts;
        soul = Math.min(100, soul + 0.45);
        targetFlash = { color: '#fde047', life: 1 };
        spawnHitSparks(targetX, laneCenterY, '#fde047', 8);
        spawnFlyingNote(kind);
        rumbleGamepad();
        updateHUD();
        return;
      }
    }

    // 2. Find closest unjudged note within judgment window
    let bestNote = null;
    let bestAbs = Infinity;

    for (const n of notes) {
      if (n.judged || n.type === 'roll') continue;
      const diff = Math.abs(n.time - now);
      if (diff <= JUDGE_BAD && diff < bestAbs) {
        bestAbs = diff;
        bestNote = n;
      }
    }

    if (!bestNote) return;

    const isNoteDon = bestNote.type === 'don' || bestNote.type === 'bigDon';
    const isBig = bestNote.type === 'bigDon' || bestNote.type === 'bigKa';
    const colorMatches = (kind === 'don' && isNoteDon) || (kind === 'ka' && !isNoteDon);

    bestNote.judged = true;

    if (!colorMatches || bestAbs > JUDGE_OK) {
      // 不可
      countMiss++;
      combo = 0;
      soul = Math.max(0, soul - (110 / totalJudgeableNotes));
      judgePopup = { text: '不可', color: '#94a3b8', life: 1 };
      targetFlash = { color: '#64748b', life: 0.5 };
      updateHUD();
      return;
    }

    const isGood = bestAbs <= JUDGE_GOOD;
    if (isBig) {
      if (kind === 'don') audio.playDon(true);
      else audio.playKa(true);
    }

    combo++;
    if (combo > maxCombo) maxCombo = combo;

    const comboMult = 1 + Math.min(1.0, Math.floor(combo / 10) * 0.12);
    const goGoMult = isGoGo ? 1.2 : 1.0;
    const bigMult = isBig ? 2.0 : 1.0;
    const basePts = isGood ? 300 : 150;
    score += Math.round(basePts * comboMult * goGoMult * bigMult);

    const soulPerNote = 122 / totalJudgeableNotes;
    if (isGood) {
      countGood++;
      soul = Math.min(100, soul + soulPerNote);
      judgePopup = { text: '良', color: '#fde047', life: 1 };
      targetFlash = { color: '#fde047', life: 1 };
      spawnHitSparks(targetX, laneCenterY, isNoteDon ? '#fb7185' : '#38bdf8', isBig ? 18 : 12);
    } else {
      countOk++;
      soul = Math.min(100, soul + soulPerNote * 0.6);
      judgePopup = { text: '可', color: '#67e8f9', life: 1 };
      targetFlash = { color: '#67e8f9', life: 0.85 };
      spawnHitSparks(targetX, laneCenterY, '#bae6fd', 7);
    }

    spawnFlyingNote(bestNote.type);
    rumbleGamepad();
    updateHUD();
  }

  /* ==================== Update Loop ==================== */

  function pollGamepad() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let pad = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i].connected) { pad = pads[i]; break; }
    }
    gamepadTag.classList.toggle('hidden', !pad);
    if (!pad) return;

    const curr = pad.buttons.map((b) => b.pressed || b.value > 0.5);
    const justPressed = (idx) => curr[idx] && !prevPadButtons[idx];

    if (justPressed(0) || justPressed(13)) triggerDrumHit('don', 'L');
    if (justPressed(1) || justPressed(15)) triggerDrumHit('don', 'R');
    if (justPressed(2) || justPressed(4) || justPressed(14)) triggerDrumHit('ka', 'L');
    if (justPressed(3) || justPressed(5) || justPressed(12)) triggerDrumHit('ka', 'R');

    prevPadButtons = curr;
  }

  function update(dt) {
    clock += dt;
    pollGamepad();

    // Decay visual flashes
    if (targetFlash.life > 0) targetFlash.life = Math.max(0, targetFlash.life - dt * 4.5);
    if (judgePopup.life > 0) judgePopup.life = Math.max(0, judgePopup.life - dt * 2.3);
    if (rollDisplayTimer > 0) rollDisplayTimer = Math.max(0, rollDisplayTimer - dt);
    if (drumBounce > 0) drumBounce = Math.max(0, drumBounce - dt * 7);

    for (const k of ['donL', 'donR', 'kaL', 'kaR']) {
      if (drumFlashes[k] > 0) drumFlashes[k] = Math.max(0, drumFlashes[k] - dt * 5.5);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt * 2.4;
      if (s.life <= 0) sparks.splice(i, 1);
    }

    for (let i = flyingNotes.length - 1; i >= 0; i--) {
      const f = flyingNotes[i];
      f.t += dt * 2.6;
      if (f.t >= 1) {
        flyingNotes.splice(i, 1);
      } else {
        const u = f.t;
        f.x = f.startX + (f.endX - f.startX) * u;
        f.y = f.startY + (f.endY - f.startY) * u - Math.sin(u * Math.PI) * 58;
      }
    }

    if (state !== 'playing') return;

    const now = getEffectiveTime();

    // Go-Go Time check
    const inGoGo = goGoWindows.some((w) => now >= w.start && now <= w.end);
    if (inGoGo !== isGoGo) {
      isGoGo = inGoGo;
      laneFrame.classList.toggle('gogo', isGoGo);
    }

    // Mark missed notes that passed beyond OK window
    for (const n of notes) {
      if (n.judged || n.type === 'roll') continue;
      if (now - n.time > JUDGE_OK + 0.015) {
        n.judged = true;
        countMiss++;
        combo = 0;
        soul = Math.max(0, soul - (110 / totalJudgeableNotes));
        judgePopup = { text: '不可', color: '#94a3b8', life: 1 };
        updateHUD();
      }
    }

    // Check song finish
    if (audio.getSongTime() >= songDuration) {
      finishSong();
    }
  }

  /* ==================== Lane Renderer ==================== */

  function getTargetX() {
    return Math.min(82, laneW * 0.19);
  }

  function drawTaikoNote(ctx, x, y, type) {
    const isBig = type === 'bigDon' || type === 'bigKa';
    const isDon = type === 'don' || type === 'bigDon';
    const r = isBig ? 26 : 19;

    ctx.save();
    ctx.translate(x, y);

    // Outer glow
    ctx.shadowColor = isDon ? 'rgba(244, 63, 94, 0.7)' : 'rgba(56, 189, 248, 0.7)';
    ctx.shadowBlur = isBig ? 14 : 8;

    // White border
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(0, 0, r + 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;

    // Inner color
    const grad = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    if (isDon) {
      grad.addColorStop(0, '#ff8598');
      grad.addColorStop(0.55, '#f43f5e');
      grad.addColorStop(1, '#be123c');
    } else {
      grad.addColorStop(0, '#bae6fd');
      grad.addColorStop(0.55, '#0ea5e9');
      grad.addColorStop(1, '#0369a1');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Cute Taiko Note Face
    const ex = r * 0.32;
    const ey = -r * 0.04;
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(-ex, ey, Math.max(1.8, r * 0.12), 0, Math.PI * 2);
    ctx.arc(ex, ey, Math.max(1.8, r * 0.12), 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isBig) {
      ctx.arc(0, r * 0.1, r * 0.24, 0.08 * Math.PI, 0.92 * Math.PI);
    } else {
      ctx.arc(0, r * 0.12, r * 0.16, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();

    ctx.restore();
  }

  function drawCapsule(ctx, x, y, w, h, rad) {
    const r = Math.min(rad, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.arcTo(x + w, y, x + w, y + r, r);
    ctx.lineTo(x + w, y + h - r);
    ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
    ctx.lineTo(x + r, y + h);
    ctx.arcTo(x, y + h, x, y + h - r, r);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function renderLane() {
    const ctx = laneCtx;
    ctx.clearRect(0, 0, laneW, laneH);

    // Top Festive Banner Band (Combo / Go-Go status)
    const trackTop = 34;
    const trackH = laneH - trackTop - 10;
    const centerY = trackTop + trackH / 2;
    const targetX = getTargetX();

    // Background
    const bg = ctx.createLinearGradient(0, 0, 0, laneH);
    bg.addColorStop(0, isGoGo ? '#4d1424' : '#261022');
    bg.addColorStop(1, '#120711');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, laneW, laneH);

    // Track lane strip
    ctx.fillStyle = isGoGo ? 'rgba(251, 191, 36, 0.14)' : 'rgba(255, 255, 255, 0.055)';
    ctx.fillRect(0, trackTop, laneW, trackH);
    ctx.strokeStyle = isGoGo ? 'rgba(253, 224, 71, 0.7)' : 'rgba(251, 191, 36, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, trackTop);
    ctx.lineTo(laneW, trackTop);
    ctx.moveTo(0, trackTop + trackH);
    ctx.lineTo(laneW, trackTop + trackH);
    ctx.stroke();

    // Go-Go Time Header Banner
    if (isGoGo) {
      ctx.save();
      ctx.font = '900 13px -apple-system, sans-serif';
      ctx.fillStyle = `rgba(253, 224, 71, ${0.7 + Math.abs(Math.sin(clock * 10)) * 0.3})`;
      ctx.fillText('🔥 GO-GO TIME! 得分 ×1.2 🔥', 12, 22);
      ctx.restore();
    } else if (state === 'playing') {
      ctx.save();
      ctx.font = '700 11px -apple-system, sans-serif';
      ctx.fillStyle = 'rgba(255, 247, 237, 0.45)';
      ctx.fillText('節奏軌道', 12, 21);
      ctx.restore();
    }

    // Live Combo Counter top-right
    if (combo >= 2) {
      ctx.save();
      ctx.textAlign = 'right';
      ctx.font = `900 ${combo >= 20 ? 18 : 15}px -apple-system, sans-serif`;
      ctx.fillStyle = combo >= 20 ? '#fde047' : '#67e8f9';
      ctx.shadowColor = combo >= 20 ? 'rgba(250, 204, 21, 0.7)' : 'rgba(56, 189, 248, 0.5)';
      ctx.shadowBlur = 10;
      ctx.fillText(`${combo} COMBO!`, laneW - 12, 23);
      ctx.restore();
    }

    // Scrolling Measure Bar Lines
    const now = state === 'playing' ? getEffectiveTime() : 0;
    if (state === 'playing') {
      const barSec = (60 / songBpm) * 4;
      const firstBar = Math.max(0, Math.floor((now - songLeadIn - 0.5) / barSec));
      const lastBar = Math.ceil((now - songLeadIn + 4) / barSec);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1.5;
      for (let b = firstBar; b <= lastBar; b++) {
        const bt = songLeadIn + b * barSec;
        const bx = targetX + (bt - now) * scrollSpeed;
        if (bx >= 0 && bx <= laneW) {
          ctx.beginPath();
          ctx.moveTo(bx, trackTop);
          ctx.lineTo(bx, trackTop + trackH);
          ctx.stroke();
        }
      }
    }

    // Target Hit Circle
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(targetX, centerY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(targetX, centerY, 17, 0, Math.PI * 2);
    ctx.stroke();

    if (targetFlash.life > 0) {
      ctx.globalAlpha = targetFlash.life;
      ctx.strokeStyle = targetFlash.color;
      ctx.lineWidth = 5 * targetFlash.life;
      ctx.beginPath();
      ctx.arc(targetX, centerY, 24 + (1 - targetFlash.life) * 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Render Notes (back to front so earlier notes draw on top!)
    if (state === 'playing') {
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        if (n.judged) continue;

        if (n.type === 'roll') {
          const sx = targetX + (n.time - now) * scrollSpeed;
          const ex = targetX + (n.endTime - now) * scrollSpeed;
          if (ex < -30 || sx > laneW + 40) continue;

          // Yellow Drumroll Bar
          const r = 19;
          ctx.save();
          const barGrad = ctx.createLinearGradient(0, centerY - r, 0, centerY + r);
          barGrad.addColorStop(0, '#fef08a');
          barGrad.addColorStop(0.5, '#facc15');
          barGrad.addColorStop(1, '#ca8a04');

          ctx.fillStyle = '#fff7ed';
          drawCapsule(ctx, sx - r - 3, centerY - r - 3, Math.max(0, ex - sx) + (r + 3) * 2, (r + 3) * 2, r + 3);
          ctx.fill();

          ctx.fillStyle = barGrad;
          drawCapsule(ctx, sx - r, centerY - r, Math.max(0, ex - sx) + r * 2, r * 2, r);
          ctx.fill();

          // Label inside drumroll
          ctx.fillStyle = '#713f12';
          ctx.font = '900 12px -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('連打!!', (sx + ex) / 2, centerY);
          ctx.restore();
        } else {
          const x = targetX + (n.time - now) * scrollSpeed;
          if (x < -40 || x > laneW + 45) continue;
          drawTaikoNote(ctx, x, centerY, n.type);
        }
      }
    }

    // Flying Soul Notes
    for (const f of flyingNotes) {
      drawTaikoNote(ctx, f.x, f.y, f.type);
    }

    // Sparks
    for (const s of sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, s.life);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Judgment Text Popup (良 / 可 / 不可)
    if (judgePopup.life > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, judgePopup.life * 1.4);
      ctx.font = '900 22px -apple-system, "PingFang TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = judgePopup.color;
      ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
      ctx.shadowBlur = 8;
      ctx.fillText(judgePopup.text, targetX, trackTop - 2 + (1 - judgePopup.life) * -10);
      ctx.restore();
    }

    // Drumroll Hit Counter Badge
    if (rollDisplayTimer > 0 && activeRollCount > 0) {
      ctx.save();
      ctx.font = '900 24px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fde047';
      ctx.shadowColor = 'rgba(239, 68, 68, 0.9)';
      ctx.shadowBlur = 10;
      ctx.fillText(`連打 ${activeRollCount}!!`, laneW * 0.5, trackTop + 26);
      ctx.restore();
    }
  }

  /* ==================== Giant Interactive Multi-Touch Drum Renderer ==================== */

  function getDrumMetrics() {
    const cx = drumW / 2;
    const cy = drumH / 2;
    const maxR = Math.min(drumW * 0.46, drumH * 0.46);
    const skinR = maxR * 0.72;
    return { cx, cy, outerR: maxR, skinR };
  }

  function renderDrum() {
    const ctx = drumCtx;
    ctx.clearRect(0, 0, drumW, drumH);

    const { cx, cy, outerR, skinR } = getDrumMetrics();
    const scale = 1 - drumBounce * 0.035;

    // Outer KA Zone Backdrop (entire pad outside drumhead is clickable KA!)
    const padBg = ctx.createRadialGradient(cx, cy, skinR * 0.6, cx, cy, Math.max(drumW, drumH) * 0.68);
    padBg.addColorStop(0, 'rgba(14, 165, 233, 0.24)');
    padBg.addColorStop(1, 'rgba(15, 23, 42, 0.58)');
    ctx.fillStyle = padBg;
    ctx.fillRect(0, 0, drumW, drumH);

    // Subtle KA corner flash when tapping outside drum
    if (drumFlashes.kaL > 0) {
      ctx.fillStyle = `rgba(56, 189, 248, ${(drumFlashes.kaL * 0.34).toFixed(2)})`;
      ctx.fillRect(0, 0, cx, drumH);
    }
    if (drumFlashes.kaR > 0) {
      ctx.fillStyle = `rgba(56, 189, 248, ${(drumFlashes.kaR * 0.34).toFixed(2)})`;
      ctx.fillRect(cx, 0, drumW - cx, drumH);
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Outer Blue Rim (KA Ring)
    const rimGrad = ctx.createRadialGradient(0, 0, skinR, 0, 0, outerR);
    rimGrad.addColorStop(0, '#0284c7');
    rimGrad.addColorStop(0.75, '#0369a1');
    rimGrad.addColorStop(1, '#0c4a6e');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fill();

    // Rim Left / Right KA Hit Flash
    if (drumFlashes.kaL > 0) {
      ctx.fillStyle = `rgba(125, 211, 252, ${(drumFlashes.kaL * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, outerR, Math.PI * 0.5, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();
    }
    if (drumFlashes.kaR > 0) {
      ctx.fillStyle = `rgba(125, 211, 252, ${(drumFlashes.kaR * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, outerR, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // Golden festive rim trim
    ctx.strokeStyle = isGoGo ? '#fde047' : 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.stroke();

    // Inner White Drum Frame
    ctx.fillStyle = '#fff7ed';
    ctx.beginPath();
    ctx.arc(0, 0, skinR + 6, 0, Math.PI * 2);
    ctx.fill();

    // Inner DON Drumhead
    const skinGrad = ctx.createRadialGradient(-skinR * 0.25, -skinR * 0.25, skinR * 0.1, 0, 0, skinR);
    skinGrad.addColorStop(0, '#ff8598');
    skinGrad.addColorStop(0.55, '#f43f5e');
    skinGrad.addColorStop(1, '#be123c');
    ctx.fillStyle = skinGrad;
    ctx.beginPath();
    ctx.arc(0, 0, skinR, 0, Math.PI * 2);
    ctx.fill();

    // Left / Right DON Hit Flash
    if (drumFlashes.donL > 0) {
      ctx.fillStyle = `rgba(254, 240, 138, ${(drumFlashes.donL * 0.72).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, skinR, Math.PI * 0.5, Math.PI * 1.5);
      ctx.closePath();
      ctx.fill();
    }
    if (drumFlashes.donR > 0) {
      ctx.fillStyle = `rgba(254, 240, 138, ${(drumFlashes.donR * 0.72).toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, skinR, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();
    }

    // Center subtle L/R split line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -outerR);
    ctx.lineTo(0, outerR);
    ctx.stroke();

    // Cute Animated Drum Mascot Face in the center
    const ex = skinR * 0.34;
    const ey = -skinR * 0.08;
    ctx.fillStyle = '#1e1b4b';
    ctx.beginPath();
    ctx.arc(-ex, ey, skinR * 0.1, 0, Math.PI * 2);
    ctx.arc(ex, ey, skinR * 0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-ex - skinR * 0.03, ey - skinR * 0.03, skinR * 0.035, 0, Math.PI * 2);
    ctx.arc(ex - skinR * 0.03, ey - skinR * 0.03, skinR * 0.035, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-ex * 1.4, ey + skinR * 0.2, skinR * 0.12, skinR * 0.065, 0, 0, Math.PI * 2);
    ctx.ellipse(ex * 1.4, ey + skinR * 0.2, skinR * 0.12, skinR * 0.065, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = Math.max(3, skinR * 0.06);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (isGoGo || combo >= 10) {
      ctx.fillStyle = '#fde047';
      ctx.arc(0, ey + skinR * 0.18, skinR * 0.22, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.arc(0, ey + skinR * 0.16, skinR * 0.18, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    // Zone Labels
    ctx.font = '800 13px -apple-system, "PingFang TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.fillText('咚 DON', 0, skinR * 0.72);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.9)';
    ctx.fillText('咔 KA', -outerR * 0.86, 4);
    ctx.fillText('咔 KA', outerR * 0.86, 4);

    ctx.restore();
  }

  /* ==================== Multi-Touch & Keyboard Input ==================== */

  function handleDrumPoint(clientX, clientY) {
    const rect = drumCanvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const { cx, cy, skinR } = getDrumMetrics();

    const dist = Math.hypot(x - cx, y - cy);
    const side = x < cx ? 'L' : 'R';
    // Slightly generous inner DON hit radius for effortless thumb accuracy
    if (dist <= skinR + 8) {
      triggerDrumHit('don', side);
    } else {
      triggerDrumHit('ka', side);
    }
  }

  // Native multi-touch for iPhone/iPad: blocks Safari scroll/zoom/bounce completely with 0ms latency!
  drumCanvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    audio.unlock();
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      handleDrumPoint(t.clientX, t.clientY);
    }
  }, { passive: false });

  drumCanvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
  drumCanvas.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });

  // Desktop mouse / stylus (ignore touch here since touchstart already handled it cleanly)
  drumCanvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    e.preventDefault();
    audio.unlock();
    handleDrumPoint(e.clientX, e.clientY);
  });

  // Global iOS Safari anti-scroll / anti-zoom lock during gameplay
  document.addEventListener('touchmove', (e) => {
    if (state === 'playing' || !e.target.closest('.modal-card')) {
      e.preventDefault();
    }
  }, { passive: false });

  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });

  window.addEventListener('scroll', () => {
    if (window.scrollY !== 0 || window.scrollX !== 0) {
      window.scrollTo(0, 0);
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.code === 'Escape') {
      if (state === 'playing') openMenu();
      return;
    }
    if (state === 'menu' || state === 'result') {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        startSelectedSong();
      }
      return;
    }

    switch (e.code) {
      case 'KeyF':
      case 'ArrowDown':
        e.preventDefault();
        triggerDrumHit('don', 'L');
        break;
      case 'KeyJ':
      case 'ArrowRight':
        e.preventDefault();
        triggerDrumHit('don', 'R');
        break;
      case 'KeyD':
      case 'ArrowLeft':
        e.preventDefault();
        triggerDrumHit('ka', 'L');
        break;
      case 'KeyK':
      case 'ArrowUp':
        e.preventDefault();
        triggerDrumHit('ka', 'R');
        break;
    }
  });

  /* ==================== UI Event Wiring ==================== */

  btnMusic.addEventListener('click', () => {
    audio.toggleMusic();
    syncAudioButtons();
  });

  btnSfx.addEventListener('click', () => {
    audio.toggleSfx();
    syncAudioButtons();
  });

  btnMenu.addEventListener('click', openMenu);
  btnStartSong.addEventListener('click', startSelectedSong);
  btnRetry.addEventListener('click', startSelectedSong);
  btnBackMenu.addEventListener('click', openMenu);

  diffRow.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedDiff = btn.dataset.diff;
      diffRow.querySelectorAll('.diff-btn').forEach((b) => b.classList.toggle('active', b === btn));
      renderSongList();
    });
  });

  offsetSlider.addEventListener('input', () => {
    offsetMs = Number(offsetSlider.value);
    offsetVal.textContent = `${offsetMs > 0 ? '+' : ''}${offsetMs} ms`;
    try { localStorage.setItem(STORAGE_OFFSET, String(offsetMs)); } catch (_) {}
  });

  mp3Input.addEventListener('change', async () => {
    const file = mp3Input.files?.[0];
    if (!file) return;
    mp3Status.textContent = '⏳ 正在解析音樂與節拍中…';
    try {
      const buffer = await audio.decodeAudioFile(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      customTrack = { id: 'custom', title: cleanName, buffer };
      selectedSongId = 'custom';
      const mins = Math.floor(buffer.duration / 60);
      const secs = Math.floor(buffer.duration % 60).toString().padStart(2, '0');
      mp3Status.textContent = `✅ 已載入「${cleanName}」(${mins}:${secs})，按下方開始演奏！`;
      renderSongList();
    } catch (_) {
      mp3Status.textContent = '❌ 無法解析這個音訊檔，請改選 MP3 / M4A / WAV 格式';
    }
  });

  // Init
  resizeCanvases();
  syncAudioButtons();
  renderSongList();
  updateHUD();

  window.addEventListener('resize', resizeCanvases);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvases).observe(drumCanvas.parentElement);
    new ResizeObserver(resizeCanvases).observe(laneCanvas.parentElement);
  }

  let last = null;
  function loop(now) {
    requestAnimationFrame(loop);
    if (last === null) {
      last = now;
      return;
    }
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
    last = now;
    update(dt);
    renderLane();
    renderDrum();
  }

  requestAnimationFrame(loop);
})();
