// ก้าวรวมใจ — หน้าคลังท่าออกกำลังกาย 32 ท่า (#/guides) + หน้าต่างสาธิตท่า 2 โหมด (คลิปแอนิเมชัน 3D ⇄ รูปภาพ + คำบรรยาย)
import { EXERCISE_GUIDES, GUIDE_CATEGORIES, GUIDE_LIST, getExerciseGuide } from './core/exercise-guides.js';
import { renderExerciseStepSvg, renderExerciseThumbSvg } from './exercise-illustrations.js';
import { ic, esc, speak, getLang } from './ui.js';

let ctx = null;
let selectedCat = 'all';
let modalEl = null;
let activePlayer = null;
let ex3dModPromise = null;
let modalState = null;

export function initExerciseGuides(c) {
  ctx = c;
}

export function closeExerciseGuide() {
  if (activePlayer) {
    try { activePlayer.dispose(); } catch { /* ignore */ }
    activePlayer = null;
  }
  if (modalEl) {
    modalEl.remove();
    modalEl = null;
  }
  modalState = null;
  if (typeof document !== 'undefined') {
    document.removeEventListener?.('keydown', onModalKey, true);
  }
}

function onModalKey(e) {
  if (e.key === 'Escape') {
    e.preventDefault();
    closeExerciseGuide();
  }
}

function buildSpeechText(guide) {
  const stepLines = guide.steps.map((s, i) => `ขั้นที่ ${i + 1} ${s.title} ${s.caption}`).join(' ');
  return `ท่า${guide.name} ${guide.summary} ${stepLines} การหายใจ ${guide.breath} ข้อควรระวัง ${guide.safety}`;
}

function set3dControlsAvail(avail) {
  if (!modalEl) return;
  const stage = modalEl.querySelector('[data-ex3d-stage]');
  const dialog = modalEl.querySelector('.exg-dialog');
  if (stage) stage.classList.toggle('no-3d', !avail);
  if (dialog) dialog.classList.toggle('no-3d', !avail);
  modalEl.querySelectorAll('[data-exg-view], [data-exg-rot], [data-exg-speed], [data-exg-act="playToggle"]').forEach((b) => {
    b.disabled = !avail;
    b.hidden = !avail;
  });
  modalEl.querySelectorAll('.exg-views, .exg-orbit-note, .exg-speeds').forEach((el) => {
    el.hidden = !avail;
  });
}

function mount3DForModal(guide, startStep = 0) {
  if (!modalEl) return;
  const stage = modalEl.querySelector('[data-ex3d-stage]');
  if (!stage) return;
  if (typeof window === 'undefined' || !window.WebGLRenderingContext) {
    set3dControlsAvail(false);
    return;
  }

  const currentGuideId = guide.id;
  const startProg = guide.steps[startStep] ? (guide.steps[startStep].tStart + guide.steps[startStep].tEnd) * 0.5 : 0;

  // ถ้ามี WebGL player อยู่แล้ว ให้ย้าย canvas มาติดกับ stage ใหม่แล้วสลับท่าทันที (ลื่น 0ms และไม่สร้าง context ซ้ำ)
  if (activePlayer) {
    set3dControlsAvail(true);
    activePlayer.attach(stage);
    activePlayer.setGuide(guide, { autoplay: modalState.playing, speed: modalState.speed, startProgress: startProg });
    return;
  }

  ex3dModPromise ??= import('./exercise-3d.js').catch(() => null);
  ex3dModPromise.then((mod) => {
    if (!mod || !modalEl || !modalState || modalState.guideId !== currentGuideId || modalState.mode !== 'clip') {
      set3dControlsAvail(false);
      return;
    }
    if (!stage.isConnected) return;
    activePlayer = mod.mountExercise3D(stage, guide, {
      autoplay: modalState.playing,
      speed: modalState.speed,
      startProgress: startProg,
      onTick: ({ progress, stepIndex, stepChanged, reps }) => {
        if (!modalEl || !modalState) return;
        const g = EXERCISE_GUIDES[modalState.guideId];
        if (!g) return;
        const bar = modalEl.querySelector('#exg-prog');
        if (bar) bar.style.width = `${Math.round(progress * 100)}%`;
        const repEl = modalEl.querySelector('#exg-rep');
        const en = getLang() === 'en';
        if (repEl) repEl.textContent = en ? `Rep ${reps} · ${modalState.speed}×` : `รอบที่ ${reps} · ${modalState.speed}×`;
        if (stepChanged || modalState.activeStep !== stepIndex) {
          modalState.activeStep = stepIndex;
          syncLiveStepUI(g, stepIndex);
        }
      },
    });
    if (!activePlayer) {
      set3dControlsAvail(false);
    } else {
      set3dControlsAvail(true);
    }
  });
}

function syncLiveStepUI(guide, idx) {
  if (!modalEl) return;
  const en = getLang() === 'en';
  const step = guide.steps[idx] || guide.steps[0];
  const badge = modalEl.querySelector('#exg-step-badge');
  const title = modalEl.querySelector('#exg-step-title');
  const breath = modalEl.querySelector('#exg-step-breath');
  const cap = modalEl.querySelector('#exg-step-cap');
  if (badge) badge.textContent = en ? `Step ${idx + 1}/${guide.steps.length}` : `ขั้นที่ ${idx + 1}/${guide.steps.length}`;
  if (title) title.textContent = step.title;
  if (breath) breath.textContent = step.breathCue;
  if (cap) cap.textContent = step.caption;
  if (!activePlayer) {
    const fb = modalEl.querySelector('.exg-fallback');
    if (fb) fb.innerHTML = renderExerciseStepSvg(guide, idx);
  }
  modalEl.querySelectorAll('[data-exg-step]').forEach((b) => {
    b.setAttribute('aria-pressed', String(Number(b.dataset.exgStep) === idx));
  });
}

function renderModalBody() {
  if (!modalEl || !modalState) return;
  const guide = EXERCISE_GUIDES[modalState.guideId];
  if (!guide) { closeExerciseGuide(); return; }

  const en = getLang() === 'en';
  const isClip = modalState.mode === 'clip';
  const stepIdx = Math.max(0, Math.min(guide.steps.length - 1, modalState.activeStep || 0));
  const curStep = guide.steps[stepIdx];
  const list = modalState.list || GUIDE_LIST.map((g) => g.id);
  const pos = list.indexOf(guide.id);
  const hasPrev = pos > 0;
  const hasNext = pos >= 0 && pos < list.length - 1;
  const tickId = modalState.tickMap?.[guide.id] || modalState.tickId || null;
  const isDone = tickId ? (ctx?.S?.()?.planDone?.ids || []).includes(tickId) : false;
  const doseText = modalState.doseMap?.[guide.id] || modalState.dose || guide.defaultDose;

  const clipHtml = `
    <div class="exg-stage-3d" data-ex3d-stage aria-label="${en ? `3D exercise animation for ${esc(guide.name)}` : `คลิปแอนิเมชัน 3 มิติสาธิตท่า${esc(guide.name)}`}">
      <div class="exg-stage-top">
        <span class="exg-rep-pill tnum" id="exg-rep">${en ? `Rep 1 · ${modalState.speed}×` : `รอบที่ 1 · ${modalState.speed}×`}</span>
        <div class="exg-views">
          <button type="button" class="exg-vbtn" data-exg-view="default" aria-pressed="${modalState.camPreset === 'default'}">${en ? 'Best View' : 'มุมแนะนำ'}</button>
          <button type="button" class="exg-vbtn" data-exg-view="front" aria-pressed="${modalState.camPreset === 'front'}">${en ? 'Front' : 'หน้า'}</button>
          <button type="button" class="exg-vbtn" data-exg-view="side" aria-pressed="${modalState.camPreset === 'side'}">${en ? 'Side' : 'ข้าง'}</button>
        </div>
      </div>
      <div class="exg-fallback">${renderExerciseStepSvg(guide, stepIdx)}</div>
      <button class="c3d-edge left" type="button" data-exg-rot="-1" aria-label="${en ? 'Rotate camera left' : 'หมุนมุมกล้องซ้าย'}">${ic('back', 18, 'currentColor', 2.6)}</button>
      <button class="c3d-edge right" type="button" data-exg-rot="1" aria-label="${en ? 'Rotate camera right' : 'หมุนมุมกล้องขวา'}">${ic('chev', 18, 'currentColor', 2.6)}</button>
      <div class="exg-orbit-note" aria-hidden="true">${en ? 'Drag to orbit 360°' : 'ลากหมุนดูท่า 360° ได้ทุกมุม'}</div>
    </div>

    <div class="exg-live-card" aria-live="polite">
      <div class="exg-live-head">
        <span class="exg-step-badge" id="exg-step-badge">${en ? `Step ${stepIdx + 1}/${guide.steps.length}` : `ขั้นที่ ${stepIdx + 1}/${guide.steps.length}`}</span>
        <b class="exg-live-title" id="exg-step-title">${esc(curStep.title)}</b>
        <span class="exg-breath-tag" id="exg-step-breath">${esc(curStep.breathCue)}</span>
      </div>
      <p class="exg-live-cap" id="exg-step-cap">${esc(curStep.caption)}</p>
      <div class="exg-bar" aria-hidden="true"><i id="exg-prog" style="width:${Math.round(((curStep.tStart + curStep.tEnd) * 50))}%"></i></div>
    </div>

    <div class="exg-controls">
      <button type="button" class="exg-play-btn" data-exg-act="playToggle">
        ${ic(modalState.playing ? 'pause' : 'play', 20, 'var(--on-accent)', 2.4)} ${modalState.playing ? (en ? 'Pause' : 'หยุดชั่วคราว') : (en ? 'Play' : 'เล่นต่อ')}
      </button>
      <div class="exg-speeds" role="group" aria-label="${en ? 'Playback speed' : 'ความเร็วคลิป'}">
        ${[0.5, 1, 1.25].map((sp) => `<button type="button" data-exg-speed="${sp}" aria-pressed="${modalState.speed === sp}">${sp === 0.5 ? (en ? 'Slow 0.5×' : 'ช้า 0.5×') : sp === 1 ? (en ? 'Normal 1×' : 'ปกติ 1×') : '1.25×'}</button>`).join('')}
      </div>
      <button type="button" class="exg-speak-btn" data-exg-act="speak" aria-label="${en ? 'Listen to exercise instructions' : 'ฟังเสียงอธิบายท่านี้'}">${ic('speaker', 20, 'currentColor', 2.3)} ${en ? 'Listen' : 'ฟังเสียง'}</button>
    </div>

    <div class="exg-step-tabs" role="group" aria-label="${en ? 'Select step' : 'เลือกดูทีละขั้น'}">
      ${guide.steps.map((s, i) => `<button type="button" data-exg-step="${i}" aria-pressed="${i === stepIdx}"><b>${en ? `Step ${i + 1}` : `ขั้น ${i + 1}`}</b><span>${esc(s.title)}</span></button>`).join('')}
    </div>`;

  const stepsHtml = `
    <div class="exg-summary-box">
      <div><b>${en ? 'Goal:' : 'เป้าหมายท่านี้:'}</b> ${esc(guide.summary)}</div>
      <div class="exg-muscles">${ic('sparkle', 16, 'var(--go)', 2.2)} <span>${en ? 'Muscles / focus:' : 'กล้ามเนื้อ/ส่วนที่ฝึก:'} <b>${esc(guide.muscles)}</b></span></div>
    </div>
    <div class="exg-steps-grid">
      ${guide.steps.map((s, i) => `<article class="exg-step-card">
        <div class="exg-step-pic">${renderExerciseStepSvg(guide, i)}</div>
        <div class="exg-step-body">
          <div class="exg-step-top">
            <span class="exg-step-num">${en ? `Step ${i + 1}` : `ขั้นที่ ${i + 1}`}</span>
            <span class="exg-breath-tag">${esc(s.breathCue)}</span>
          </div>
          <h4 class="exg-step-name">${esc(s.title)}</h4>
          <p class="exg-step-desc">${esc(s.caption)}</p>
          <button type="button" class="exg-jump-clip" data-exg-jump="${i}">${ic('play', 15, 'currentColor', 2.4)} ${en ? 'Watch 3D step' : 'ดูคลิป 3D ขั้นนี้'}</button>
        </div>
      </article>`).join('')}
    </div>
    <button type="button" class="btn ghost sm" data-exg-act="speak" style="width:100%">${ic('speaker', 20, 'currentColor', 2.3)} ${en ? 'Listen to all steps' : 'ฟังเสียงอธิบายครบทุกขั้นตอน'}</button>`;

  modalEl.innerHTML = `<div class="exg-dialog" role="dialog" aria-modal="true" aria-labelledby="exg-title">
    <div class="exg-head">
      <div style="min-width:0;flex:1">
        <div class="exg-kicker">
          <span class="exg-cat-tag">${esc(guide.categoryLabel)}</span>
          <span class="exg-dose-tag">${esc(doseText)}</span>
        </div>
        <h2 class="h exg-title" id="exg-title">${esc(guide.name)}</h2>
      </div>
      <button type="button" class="round plain exg-close" data-exg-act="close" aria-label="${en ? 'Close guide modal' : 'ปิดหน้าต่างสาธิต'}">${ic('x', 22, 'currentColor', 2.5)}</button>
    </div>

    <div class="exg-mode-switch" role="tablist" aria-label="${en ? 'Display mode' : 'เลือกรูปแบบการดูท่าออกกำลังกาย'}">
      <button type="button" role="tab" data-exg-mode="clip" aria-selected="${isClip}">${ic('play', 18, 'currentColor', 2.4)} ${en ? '3D Animation' : 'คลิปแอนิเมชัน 3D'}</button>
      <button type="button" role="tab" data-exg-mode="steps" aria-selected="${!isClip}">${ic('list', 18, 'currentColor', 2.4)} ${en ? 'Steps + Captions' : 'รูปภาพ + คำบรรยาย'}</button>
    </div>

    <div class="exg-scroll">
      ${isClip ? clipHtml : stepsHtml}

      <div class="exg-info-grid">
        <div class="exg-info-box breath">
          <div class="exg-ib-head">${ic('heart', 18, 'var(--skyd)', 2.3)} <b>${en ? 'Breathing Rhythm' : 'จังหวะลมหายใจ'}</b></div>
          <p>${esc(guide.breath)}</p>
        </div>
        <div class="exg-info-box safety">
          <div class="exg-ib-head">${ic('shield', 18, 'var(--sunt)', 2.3)} <b>${en ? 'Safety Notes' : 'ข้อควรระวังความปลอดภัย'}</b></div>
          <p>${esc(guide.safety)}</p>
        </div>
      </div>
    </div>

    <div class="exg-foot">
      <button type="button" class="exg-nav-btn" data-exg-act="prev" ${hasPrev ? '' : 'disabled'}>${ic('back', 18, 'currentColor', 2.5)} ${en ? 'Previous' : 'ท่าก่อนหน้า'}</button>
      ${tickId ? `<button type="button" class="exg-done-btn ${isDone ? 'is-done' : ''}" data-exg-act="toggleDone">${ic('check', 18, isDone ? 'var(--on-accent)' : 'var(--god)', 3)} ${isDone ? (en ? 'Done' : 'ทำท่านี้แล้ว') : (en ? 'Mark Done' : 'ติ๊กทำเสร็จ')}</button>` : `<span class="exg-pos tnum">${pos + 1}/${list.length}</span>`}
      <button type="button" class="exg-nav-btn" data-exg-act="next" ${hasNext ? '' : 'disabled'}>${en ? 'Next' : 'ท่าถัดไป'} ${ic('chev', 18, 'currentColor', 2.5)}</button>
    </div>
  </div>`;

  if (isClip) {
    mount3DForModal(guide, stepIdx);
  } else if (activePlayer) {
    try { activePlayer.dispose(); } catch { /* ignore */ }
    activePlayer = null;
  }
}

function onModalClick(e) {
  if (e.target === modalEl) { closeExerciseGuide(); return; }
  const modeBtn = e.target.closest('[data-exg-mode]');
  if (modeBtn && modalState) {
    modalState.mode = modeBtn.dataset.exgMode;
    renderModalBody();
    return;
  }
  const jumpBtn = e.target.closest('[data-exg-jump]');
  if (jumpBtn && modalState) {
    modalState.mode = 'clip';
    modalState.activeStep = Number(jumpBtn.dataset.exgJump) || 0;
    modalState.playing = true;
    renderModalBody();
    return;
  }
  const stepBtn = e.target.closest('[data-exg-step]');
  if (stepBtn && modalState) {
    const idx = Number(stepBtn.dataset.exgStep) || 0;
    modalState.activeStep = idx;
    const guide = EXERCISE_GUIDES[modalState.guideId];
    if (activePlayer) activePlayer.seekStep(idx);
    if (guide) syncLiveStepUI(guide, idx);
    return;
  }
  const speedBtn = e.target.closest('[data-exg-speed]');
  if (speedBtn && modalState) {
    modalState.speed = Number(speedBtn.dataset.exgSpeed) || 1;
    if (activePlayer) activePlayer.setSpeed(modalState.speed);
    modalEl.querySelectorAll('[data-exg-speed]').forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.exgSpeed) === modalState.speed));
    });
    return;
  }
  const viewBtn = e.target.closest('[data-exg-view]');
  if (viewBtn && modalState) {
    modalState.camPreset = viewBtn.dataset.exgView;
    if (activePlayer) activePlayer.setView(modalState.camPreset);
    modalEl.querySelectorAll('[data-exg-view]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.exgView === modalState.camPreset));
    });
    return;
  }
  const rotBtn = e.target.closest('[data-exg-rot]');
  if (rotBtn && activePlayer) {
    activePlayer.rotateBy(Number(rotBtn.dataset.exgRot) * (Math.PI / 4));
    return;
  }
  const actBtn = e.target.closest('[data-exg-act]');
  if (!actBtn || !modalState) return;
  const act = actBtn.dataset.exgAct;
  const guide = EXERCISE_GUIDES[modalState.guideId];
  if (act === 'close') { closeExerciseGuide(); return; }
  if (act === 'playToggle') {
    const en = getLang() === 'en';
    modalState.playing = !modalState.playing;
    if (activePlayer) activePlayer.setPlaying(modalState.playing);
    actBtn.innerHTML = `${ic(modalState.playing ? 'pause' : 'play', 20, 'var(--on-accent)', 2.4)} ${modalState.playing ? (en ? 'Pause' : 'หยุดชั่วคราว') : (en ? 'Play' : 'เล่นต่อ')}`;
    return;
  }
  if (act === 'speak' && guide) {
    speak(buildSpeechText(guide), ctx?.S?.()?.settings?.voice !== false);
    return;
  }
  if (act === 'toggleDone' && guide) {
    const tickId = modalState.tickMap?.[guide.id] || modalState.tickId;
    if (tickId && ctx?.onTick) {
      ctx.onTick(tickId);
      renderModalBody();
    }
    return;
  }
  if (act === 'prev' || act === 'next') {
    const list = modalState.list || GUIDE_LIST.map((g) => g.id);
    const pos = list.indexOf(modalState.guideId);
    const nextPos = act === 'next' ? pos + 1 : pos - 1;
    if (nextPos >= 0 && nextPos < list.length) {
      modalState.guideId = list[nextPos];
      modalState.activeStep = 0;
      modalState.camPreset = 'default';
      modalState.playing = true;
      renderModalBody();
    }
  }
}

export function openExerciseGuide(rawId, opts = {}) {
  const guide = getExerciseGuide(rawId);
  if (!guide || typeof document === 'undefined') return;
  closeExerciseGuide();

  modalState = {
    guideId: guide.id,
    mode: opts.mode === 'steps' ? 'steps' : 'clip',
    playing: true,
    speed: 1,
    activeStep: 0,
    camPreset: 'default',
    tickId: opts.tickId || null,
    dose: opts.dose || null,
    list: opts.list || GUIDE_LIST.map((g) => g.id),
    tickMap: opts.tickMap || null,
    doseMap: opts.doseMap || null,
  };

  modalEl = document.createElement('div');
  modalEl.className = 'exg-overlay';
  modalEl.addEventListener('click', onModalClick);
  document.addEventListener('keydown', onModalKey, true);
  const host = document.querySelector('.device') || document.body;
  host.appendChild(modalEl);
  renderModalBody();
}

// ---------- หน้าคลังท่าออกกำลังกายครบทั้ง 32 ท่า (#/guides) ----------
export function viewGuides() {
  const en = getLang() === 'en';
  const items = selectedCat === 'all' ? GUIDE_LIST : GUIDE_LIST.filter((g) => g.category === selectedCat);
  ctx?.setSpeech?.(en
    ? `Exercise library with ${GUIDE_LIST.length} exercises, 3D animations and step photos`
    : `คลังท่าออกกำลังกายครบ ${GUIDE_LIST.length} ท่า เลือกดูได้ทั้งคลิปแอนิเมชัน 3 มิติ และรูปภาพพร้อมคำบรรยาย`);

  const counts = Object.fromEntries(GUIDE_CATEGORIES.map((c) => [
    c.id,
    c.id === 'all' ? GUIDE_LIST.length : GUIDE_LIST.filter((g) => g.category === c.id).length,
  ]));

  return `<section class="view">
    <div class="top">
      <button class="round plain" data-go="plan" aria-label="${en ? 'Back to today plan' : 'ย้อนกลับไปหน้าท่าวันนี้'}">${ic('back', 24)}</button>
      <div style="flex:1;min-width:0">
        <h1 class="h title">${en ? `Exercise Library (${GUIDE_LIST.length})` : `คลังท่าออกกำลังกาย (${GUIDE_LIST.length} ท่า)`}</h1>
        <div class="sub" style="font-size:.94rem">${en ? '2 viewing modes: 3D animation clip and step-by-step photos' : 'ดูได้ครบ 2 แบบ: คลิปแอนิเมชัน 3D และรูปภาพพร้อมคำบรรยาย'}</div>
      </div>
      <button class="round" data-act="speak" aria-label="${en ? 'Listen to this page' : 'ฟังเสียงอ่านหน้านี้'}">${ic('speaker', 22)}</button>
    </div>

    <div class="guide-cats" role="tablist" aria-label="${en ? 'Filter by category' : 'กรองตามหมวดท่าออกกำลังกาย'}">
      ${GUIDE_CATEGORIES.map((c) => `<button type="button" role="tab" data-gcat="${c.id}" aria-selected="${selectedCat === c.id}">${esc(c.name)} <span class="tnum">(${counts[c.id]})</span></button>`).join('')}
    </div>

    <div class="guide-grid">
      ${items.map((g) => `<article class="guide-card">
        <button type="button" class="gc-thumb" data-guide-open="${g.id}" data-guide-mode="clip" aria-label="${en ? `Watch 3D clip for ${esc(g.name)}` : `ดูคลิปแอนิเมชัน 3 มิติท่า${esc(g.name)}`}">
          ${renderExerciseThumbSvg(g)}
          <span class="gc-play-badge">${ic('play', 14, 'var(--on-accent)', 2.5)} 3D</span>
        </button>
        <div class="gc-info">
          <div class="gc-meta"><span class="exg-cat-tag sm">${esc(g.categoryLabel)}</span><span class="gc-steps">${g.steps.length} ${en ? 'steps' : 'ขั้น'}</span></div>
          <h2 class="gc-name">${esc(g.name)}</h2>
          <p class="gc-desc">${esc(g.summary)}</p>
          <div class="gc-actions">
            <button type="button" class="gc-btn primary" data-guide-open="${g.id}" data-guide-mode="clip">${ic('play', 15, 'var(--on-accent)', 2.5)} ${en ? '3D Clip' : 'คลิป 3D'}</button>
            <button type="button" class="gc-btn" data-guide-open="${g.id}" data-guide-mode="steps">${ic('list', 15, 'currentColor', 2.3)} ${en ? 'Photos' : 'รูปภาพ'}</button>
          </div>
        </div>
      </article>`).join('')}
    </div>
  </section>`;
}

export function handleGuideClick(e) {
  const cat = e.target.closest('[data-gcat]');
  if (cat) {
    selectedCat = cat.dataset.gcat || 'all';
    ctx?.render?.();
    return true;
  }
  const openBtn = e.target.closest('[data-guide-open]');
  if (openBtn) {
    const id = openBtn.dataset.guideOpen;
    const mode = openBtn.dataset.guideMode || 'clip';
    const tickId = openBtn.dataset.guideTick || null;
    const dose = openBtn.dataset.guideDose || null;
    // รวบรวมรายการท่าบนหน้าเดียวกันเพื่อให้กด ท่าก่อนหน้า / ท่าถัดไป ต่อเนื่องได้ทันที
    const container = openBtn.closest('.view');
    const seen = new Set();
    const list = [];
    const tickMap = {};
    const doseMap = {};
    if (container && container.querySelectorAll) {
      container.querySelectorAll('[data-guide-open]').forEach((b) => {
        const gid = b.dataset.guideOpen;
        if (!gid || seen.has(gid)) return;
        seen.add(gid);
        list.push(gid);
        if (b.dataset.guideTick) tickMap[gid] = b.dataset.guideTick;
        if (b.dataset.guideDose) doseMap[gid] = b.dataset.guideDose;
      });
    }
    openExerciseGuide(id, { mode, tickId, dose, list: list.length ? list : undefined, tickMap, doseMap });
    return true;
  }
  return false;
}
