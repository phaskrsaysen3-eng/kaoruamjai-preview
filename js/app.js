// ก้าวรวมใจ — ตัวแอปหลัก · vanilla JS ไม่มีขั้นตอนบิลด์ (อัปเกรดโหมดพักฟื้น v3.1 + งานอดิเรก + ฝึกสมอง + เกราะคะแนนก๊วน)
// เว็บแบ่งเป็น 3 ส่วนตามแบบ:
//   ส่วนที่ 1 ก้าว      (สุขภาพกาย)   ภารกิจเดิน ตรวจเดินจริง (และโหมด Talk Test ช่วงพักฟื้น) ประวัติ ตัวหนีบ · แบบประเมิน ท่าวันนี้ พัก/กลับมา
//   ส่วนที่ 2 ตัวละคร   (สุขภาพใจ)    ตัวละครโตได้ ค่าพลัง 6 ด้าน ท่าทาง เหรียญ ท้องฟ้าใจ 2Q เควสงานอดิเรก มินิเกมฝึกสมอง
//   ส่วนที่ 3 ก๊วน      (สุขภาพสังคม) ก๊วนเพื่อน (ไม่ถูกคนพักฟื้นถ่วงคะแนน) ลีกตำบล ชวนเพื่อน มุมลูกหลาน
import { load, save, reset, todayKey, dayKey, shiftKey, defaults, hasSaved, hasMineProfile, loadMineProfile, loadSampleProfile } from './store.js';
import { analyze, analyzeRecoveryWalk, synth, RULES, fmtMin } from './core/gait.js';
import { levelFromXp, xpIntoLevel, stageFromLevel, STAGES, XP_PER_MISSION, XP_PER_LEVEL, memberScore, teamScore, adjustDailyGoal, weeklyGoalFromChairStand } from './core/score.js';
import { signSession, verifySession } from './core/sign.js';
import { minutesByDay, streak, badges, POSES } from './core/progress.js';
import { addTraining } from './core/stats.js';
import { ic, ring, sprite, head, avatar, avatarIdFor, toast, confetti, speak, mmss, nf, esc, getLang } from './ui.js';
import {
  initHealth, resetHealthDrafts, viewCheck, viewPlan, viewReturn, viewTwoQ, charPanel, moodCard, absenceBanner,
  currentAssessment, effectiveTier, isRecoveryWalkMode, isSeatedOnlyMode,
  handleHealthClick, handleHealthInput, markActive, logFeeling, rollWeeks, demoEndWeek, startCheck, tickExercise,
} from './health.js';
import { initExtras, resetExtrasDrafts, hobbyPromoCard, viewHobby, brainPromoCard, viewBrain, handleExtrasClick } from './extras.js';
import { initExerciseGuides, viewGuides, handleGuideClick, closeExerciseGuide } from './exercise-guide-ui.js';
import { TIERS } from './core/assess.js';
import { addDays, recoveryStatus, startFreeze, FREEZE_REASONS } from './core/plan-progress.js';
import { initPwa } from './pwa.js';

let firstVisit = !hasSaved();
let S = load();
const app = document.getElementById('app');
const demo = document.getElementById('demo');
const srLive = document.getElementById('srLive');
let walk = null;
let tick = null;
let wakeLock = null;
let inviteLeft = 600;
let inviteTimer = null;
let serverOnline = false;
let serverInfo = null;
let speech = '';
let pendingCelebrate = null;
let posePreview = null;
let lastRoute = '';
let installEvt = null;
let selectedDayIdx = 6;
let welcomeStep = 0;
let char3dModPromise = null;
let active3d = null;
let savedHeroYaw = 0.22;
let char3dMountSeq = 0;

const SCALE = { 1: 0.74, 2: 0.84, 3: 0.92, 4: 1, 5: 1.06 };
const CELEB = [['happy', 'm-hop'], ['main', 'm-pop'], ['cute', 'm-squash'], ['run', 'm-run']];
const isEn = () => getLang() === 'en';
const FEEL = { fun: 'สนุกสดชื่น', neutral: 'สบายๆ', tired: 'ค่อนข้างเหนื่อย' };
const FEEL_EN = { fun: 'Refreshed', neutral: 'Steady', tired: 'Tired' };
const FEEL_SHORT = { fun: 'สนุก', neutral: 'เฉยๆ', tired: 'เหนื่อย' };
const FEEL_SHORT_EN = { fun: 'Great', neutral: 'Okay', tired: 'Tired' };
const WD = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const WD_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WD_FULL = ['วันอาทิตย์', 'วันจันทร์', 'วันอังคาร', 'วันพุธ', 'วันพฤหัสบดี', 'วันศุกร์', 'วันเสาร์'];
const WD_FULL_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const READY_LABEL = { go: ['พร้อมออกกำลังกายวันนี้', 'ok'], light: ['วันนี้ทำเบาๆ', 'warn'], rest: ['วันนี้พักก่อน', 'warn'], urgent: ['ต้องได้รับการดูแลทันที', 'bad'] };
const READY_LABEL_EN = { go: ['Ready for activity today', 'ok'], light: ['Take it light today', 'warn'], rest: ['Rest day today', 'warn'], urgent: ['Needs medical care now', 'bad'] };

const PARTS = {
  body: { no: 1, tab: 'step', icon: 'feet', name: 'ก้าว', nameEn: 'Steps', health: 'สุขภาพกาย', title: 'ตัวหนีบนับก้าว', desc: 'หนีบเอว นับก้าว ตรวจว่าเดินจริง ไม่ต้องพกมือถือ' },
  mind: { no: 2, tab: 'me', icon: 'sprout', name: 'ตัวละคร', nameEn: 'Buddy', health: 'สุขภาพใจ', title: 'ตัวละครโตได้', desc: 'เดินจริงแล้วตัวละครของตัวเองโตขึ้น เห็นความสำเร็จทุกวัน' },
  social: { no: 3, tab: 'team', icon: 'team', name: 'ก๊วน', nameEn: 'Club', health: 'สุขภาพสังคม', title: 'ก๊วนเพื่อน', desc: 'ชวนเพื่อนวัยเดียวกันมาเดินด้วยกัน แข่งกับก๊วนอื่นในตำบล' },
};
const ROUTE_PART = {
  welcome: 'body', step: 'body', walk: 'body', done: 'body', device: 'body', history: 'body', settings: 'body', check: 'body', plan: 'body', guides: 'body', return: 'body',
  me: 'mind', twoq: 'mind', hobby: 'mind', brain: 'mind',
  team: 'social', league: 'social', invite: 'social', family: 'social',
};
const TITLES = {
  welcome: 'เริ่มต้น', step: 'ก้าว', walk: 'กำลังเดิน', done: 'ผลการเดิน', device: 'ตัวหนีบนับก้าว', history: 'ประวัติการเดิน',
  me: 'ตัวละคร', team: 'ก๊วน', league: 'ลีกตำบล', invite: 'ชวนเพื่อน', family: 'มุมลูกหลาน', settings: 'ตั้งค่า',
  check: 'แบบประเมิน', plan: 'ท่าวันนี้', guides: 'คลังท่าออกกำลังกาย 32 ท่า', return: 'กลับมาออกกำลังกาย', twoq: 'คุยเรื่องใจ', hobby: 'เควสงานอดิเรก', brain: 'มินิเกมฝึกสมอง',
};
const TITLES_EN = {
  welcome: 'Welcome', step: 'Steps', walk: 'Walking', done: 'Walk Summary', device: 'Step Clip', history: 'Walk History',
  me: 'Buddy', team: 'Club', league: 'District League', invite: 'Invite Friends', family: 'Family View', settings: 'Settings',
  check: 'Assessment', plan: "Today's Plan", guides: '32-Exercise Library', return: 'Safe Return', twoq: 'Mood Check-in', hobby: 'Hobby Quests', brain: 'Brain Games',
};
const STAGE_EN = { 'นักเดินหน้าใหม่': 'Rookie Walker', 'ก้าวคล่อง': 'Nimble Strider', 'นักเดินประจำ': 'Steady Walker', 'ขาแข็งแรง': 'Strong Legs', 'ตำนานแห่งก๊วน': 'Club Legend' };
const POSE_EN = { main: 'Ready', greet: 'Wave', happy: 'Celebrate', cute: 'Cheerful', think: 'Curious', read: 'Reading', work: 'Active', run: 'Brisk Walk', sleep: 'Resting', sad: 'Tired', angry: 'Focused' };
const BADGE_EN = {
  first: ['First Step', 'First verified real walk'],
  week5: ['Weekly Regular', 'Walk 5 days in 7 days'],
  long: ['Long Stride', 'Walk continuously for 20 min'],
  buddy: ['Walking Buddy', 'Walk together 3 times'],
  joy: ['Joyful Heart', 'Feel refreshed 5 times'],
  stage3: ['Steady Walker', 'Reach Level 6'],
  legend: ['Club Legend', 'Reach Level 15'],
};

const APP_HEAD_I18N = {
  th: { skip: 'ข้ามไปที่แอป', brand: 'ก้าวรวมใจ', nav_home: '← กลับหน้าแรก', nav_app: 'แอป', nav_credits: 'เครดิต', head_note: 'ต้นแบบ · ข้อมูลตัวอย่าง' },
  en: { skip: 'Skip to app', brand: 'Kaoruamjai', nav_home: '← Home', nav_app: 'App', nav_credits: 'Credits', head_note: 'Prototype · Sample Data' },
};

let syncingPrefs = false;
function syncHeaderControls() {
  const en = isEn();
  const dict = APP_HEAD_I18N[en ? 'en' : 'th'];
  document.querySelectorAll?.('[data-app-i18n]')?.forEach((el) => {
    const k = el.dataset.appI18n;
    if (dict[k]) el.textContent = dict[k];
  });
  const p = (typeof window !== 'undefined' && window.__kjPrefs?.get?.()) || { theme: 'dark', size: S.settings.size, lang: en ? 'en' : 'th' };
  const themeBtn = document.getElementById('appThemeBtn');
  const themeLbl = document.getElementById('appThemeLbl');
  const langBtn = document.getElementById('appLangBtn');
  const sizeBtn = document.getElementById('appSizeBtn');
  const sizeLbl = document.getElementById('appSizeLbl');
  if (themeBtn) {
    themeBtn.setAttribute('aria-checked', String(p.theme === 'dark'));
    themeBtn.setAttribute('aria-label', en ? 'Toggle dark and light theme' : 'สลับโหมดมืดและโหมดสว่าง');
  }
  if (themeLbl) themeLbl.textContent = p.theme === 'dark' ? (en ? 'Dark' : 'มืด') : (en ? 'Light' : 'สว่าง');
  if (langBtn) {
    langBtn.textContent = en ? 'ไทย' : 'EN';
    langBtn.setAttribute('aria-label', en ? 'Switch to Thai' : 'สลับเป็นภาษาอังกฤษ');
  }
  const szMap = en ? { m: 'A', l: 'A+', xl: 'A++' } : { m: 'ก', l: 'ก+', xl: 'ก++' };
  if (sizeLbl) sizeLbl.textContent = szMap[p.size] || szMap.m;
  if (sizeBtn) sizeBtn.setAttribute('aria-label', en ? 'Change text size' : 'ปรับขนาดตัวอักษร');
}

function applySettings() {
  const r = document.documentElement;
  if (typeof window !== 'undefined' && window.__kjPrefs) {
    syncingPrefs = true;
    try {
      const cur = window.__kjPrefs.get();
      if (cur.size !== S.settings.size) window.__kjPrefs.setSize(S.settings.size);
      if (cur.motion !== !!S.settings.motion) window.__kjPrefs.setMotion(!!S.settings.motion);
    } finally {
      syncingPrefs = false;
    }
  } else {
    if (S.settings.size === 'l' || S.settings.size === 'xl') r.dataset.size = S.settings.size;
    else delete r.dataset.size;
    if (!S.settings.motion) r.dataset.motion = 'reduced';
    else delete r.dataset.motion;
  }
  syncHeaderControls();
}
function commit() { save(S); }

/* ---------------------------------------------------------------- ข้อมูลที่คำนวณ */
const weekKeys = () => Array.from({ length: 7 }, (_, i) => dayKey(6 - i));
const perDay = () => minutesByDay(S.log, weekKeys());
const tMin = () => perDay()[6].minutes;
const me = () => S.team.members.find((m) => m.me);

function syncMe() {
  const p = perDay();
  const m = me();
  if (!m) return;
  m.minutes = p.reduce((t, d) => t + d.minutes, 0);
  m.today = p[6].minutes > 0;
  m.frozen = !!(S.progress.freeze || S.progress.waitingClearance);
}
function level() { return levelFromXp(S.user.xp); }
function stage() { return stageFromLevel(level()); }

function allTeams() {
  const mine = { id: S.team.id, name: S.team.name, members: S.team.members, mine: true };
  return [mine, ...S.otherTeams]
    .map((t) => ({ ...t, score: teamScore(t.members) }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
}

function goalSource() {
  const a = currentAssessment();
  if (a) { const t = effectiveTier(); return { from: 'tier', tier: t, daily: TIERS[t].daily, weekly: TIERS[t].weekly }; }
  const weekly = weeklyGoalFromChairStand(S.user.chairReps);
  return { from: 'chair', tier: null, daily: weekly >= 70 ? 15 : 10, weekly };
}
function ensureGoals() {
  const g = goalSource();
  if (S.user.weeklyGoal !== g.weekly) { S.user.weeklyGoal = g.weekly; S.user.dailyGoal = g.daily; }
  const m = me();
  if (m) {
    m.goal = S.user.weeklyGoal;
    m.frozen = !!(S.progress.freeze || S.progress.waitingClearance);
  }
}
function dayLabel(key) {
  const en = isEn();
  if (key === todayKey()) return en ? 'Today' : 'วันนี้';
  if (key === dayKey(1)) return en ? 'Yesterday' : 'เมื่อวาน';
  const [y, m, d] = key.split('-').map(Number);
  const w = new Date(y, m - 1, d).getDay();
  return en ? `${WD_EN[w]} ${d}` : `วัน${WD[w]} ${d}`;
}
function fullDayLabel(key) {
  const en = isEn();
  const [y, m, d] = key.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const mTxt = dt.toLocaleDateString(en ? 'en-US' : 'th-TH', { month: 'short' });
  const base = en ? `${WD_FULL_EN[dt.getDay()]}, ${mTxt} ${d}` : `${WD_FULL[dt.getDay()]}ที่ ${d} ${mTxt}`;
  if (key === todayKey()) return `${en ? 'Today' : 'วันนี้'} · ${base}`;
  if (key === dayKey(1)) return `${en ? 'Yesterday' : 'เมื่อวาน'} · ${base}`;
  return base;
}
const ago = (t) => {
  const en = isEn();
  if (!t) return en ? 'Never synced' : 'ยังไม่เคยส่ง';
  const m = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (en) return m < 1 ? 'Just now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.floor(m / 60)}h ago` : `${Math.floor(m / 1440)}d ago`;
  return m < 1 ? 'เมื่อสักครู่' : m < 60 ? `${m} นาทีที่แล้ว` : m < 1440 ? `${Math.floor(m / 60)} ชั่วโมงที่แล้ว` : `${Math.floor(m / 1440)} วันที่แล้ว`;
};
const isSample = () => S.mode !== 'mine';
const readinessToday = () => (S.readiness?.date === todayKey() ? S.readiness.result : null);

/* ---------------------------------------------------------------- ชิ้นส่วนที่ใช้ร่วม */
function nav(on) {
  const en = isEn(), p = perDay(), lv = level(), st = stage();
  const rank = allTeams().findIndex((t) => t.mine) + 1;
  const stName = en ? (STAGE_EN[st.name] || st.name) : st.name;
  const sub = en
    ? { body: `Today ${p[6].minutes}/${S.user.dailyGoal} min`, mind: `Lv.${lv} · ${stName}`, social: `Rank #${rank} · ${S.team.members.length} members` }
    : { body: `วันนี้ ${p[6].minutes}/${S.user.dailyGoal} นาที`, mind: `เลเวล ${lv} · ${stName}`, social: `อันดับ ${rank} · ${S.team.members.length} คน` };
  return `<nav class="nav" aria-label="${en ? '3-Part Wellness Navigation' : 'ระบบ 3 ส่วน'}"><div class="nav-tabs">${Object.entries(PARTS).map(([k, item]) => `
    <button class="tab" data-part="${k}" data-go="${item.tab}" ${on === k ? 'aria-current="page"' : ''}>
      <span class="tab-ic">${ic(item.icon, 26)}</span>
      <span class="tab-txt"><b>${en ? item.nameEn : item.name}</b><small class="tab-sub">${sub[k]}</small></span>
    </button>`).join('')}</div></nav>`;
}

const sizeLabel = () => (isEn() ? { m: 'A', l: 'A+', xl: 'A++' } : { m: 'ก', l: 'ก+', xl: 'ก++' })[S.settings.size] || (isEn() ? 'A' : 'ก');
const tools = () => {
  const en = isEn();
  return `<div class="row tools-bar" style="gap:8px">
  <button class="tool-pill" data-act="cycleSize" aria-label="${en ? `Change text size, current ${sizeLabel()}` : `เปลี่ยนขนาดตัวอักษร ตอนนี้ขนาด ${sizeLabel()}`}"><span class="tool-font">${sizeLabel()}</span><span class="tool-lbl">${en ? 'Text size' : 'ขนาดอักษร'}</span></button>
  <button class="tool-pill speak-btn" data-act="speak" aria-label="${en ? 'Listen to this page' : 'ฟังเสียงอ่านหน้านี้'}">${ic('speaker', 20)}<span class="tool-lbl">${en ? 'Listen' : 'ฟังเสียง'}</span></button>
  <button class="round plain" data-go="settings" aria-label="${en ? 'Settings' : 'ตั้งค่า'}">${ic('gear', 22)}</button>
</div>`;
};
const back = (to) => `<button class="round plain back-btn" data-go="${to}" aria-label="${isEn() ? 'Back' : 'ย้อนกลับ'}">${ic('back', 24)}</button>`;
const sampleBar = () => {
  const en = isEn();
  if (isSample()) {
    const hasMine = hasMineProfile();
    return `<div class="mode-bar is-sample" role="note">
      <div class="mb-info"><span class="mb-badge">${en ? 'Sample Mode' : 'โหมดตัวอย่าง'}</span><span class="mb-txt">${en ? "Viewing Auntie Daeng's sample data" : 'กำลังดูข้อมูลสาธิตของป้าแดง'}</span></div>
      <button class="mb-btn" data-act="${hasMine ? 'switchMine' : 'startMine'}">${hasMine ? (en ? 'Switch to Mine' : 'สลับกลับของฉัน') : (en ? 'Start My Profile' : 'เริ่มใช้ของฉัน')}</button>
    </div>`;
  }
  return `<div class="mode-bar is-mine" role="note">
    <div class="mb-info"><span class="mb-badge">${en ? 'My Profile' : 'โหมดใช้งานจริง'}</span><span class="mb-txt">${esc(S.user.name)} · ${en ? 'Saved on this device only' : 'เก็บเฉพาะในเครื่องนี้'}</span></div>
    <button class="mb-btn" data-act="useSample">${en ? 'View Sample (Daeng)' : 'ดูตัวอย่าง (ป้าแดง)'}</button>
  </div>`;
};

function liveWalkPower(elSec, steps, together = false) {
  const a = currentAssessment();
  const lv = level();
  const st = a?.stats || {};
  const strLv = st.STR?.level ?? 5;
  const staLv = st.STA?.level ?? 5;
  const agiLv = st.AGI?.level ?? 5;
  const balLv = st.BAL?.level ?? 5;
  const goalSec = Math.max(1, S.user.dailyGoal) * 60;
  const pct = Math.min(100, Math.round((elSec / goalSec) * 100));

  const staBase = staLv * 24 + lv * 8;
  const staGain = Math.round(steps * 0.09 + elSec * 0.12);
  const pwrBase = (strLv + staLv + agiLv + balLv) * 18 + lv * 10;
  const pwrGain = Math.round(steps * 0.14 + elSec * 0.2 + (together ? 40 : 0));

  return {
    sta: staBase + staGain,
    staGain,
    staPct: Math.min(100, Math.round(28 + pct * 0.72)),
    pwr: pwrBase + pwrGain,
    pwrGain,
    pwrPct: Math.min(100, Math.round(35 + pct * 0.55 + (together ? 10 : 0))),
  };
}

const is3dOn = () => S.settings.char3d !== false;

function heroCard(pose, motion, lv, st, into, bubble = '', poke = false) {
  const en = isEn();
  const h = 230 * SCALE[st.stage];
  const use3d = is3dOn();
  const stName = en ? (STAGE_EN[st.name] || st.name) : st.name;
  return `<div class="hero ${use3d ? 'hero-3d' : ''} st${st.stage}" id="hero">
    <div class="sunb"></div><div class="cloud"></div><div class="cloud b"></div><div class="hill"></div><div class="hill b"></div>
    <div class="hero-top">
      <div class="hud">
        <div class="hud-left">
          <span class="pill">${ic('star', 18, 'var(--color-gold)')} ${en ? `Lv.${lv}` : `เลเวล ${lv}`}</span>
          <span class="pill" style="color:var(--god)">${ic('sprout', 16, 'currentColor', 2.4)} ${stName}</span>
        </div>
        <div class="hud-right">
          ${use3d ? `<button class="c3d-pill" type="button" data-c3d="spin" aria-pressed="false" aria-label="${en ? 'Toggle 360-degree auto-spin' : 'หมุนดูรอบตัว 360 องศาอัตโนมัติ'}">${ic('refresh', 16, 'currentColor', 2.4)} 360°</button>` : ''}
          <button class="c3d-pill mode-btn" type="button" data-act="toggle3d" aria-pressed="${use3d}" aria-label="${use3d ? (en ? 'Switch to 2D buddy' : 'สลับเป็นตัวละคร 2 มิติ') : (en ? 'Switch to 3D buddy' : 'สลับเป็นตัวละคร 3 มิติ')}">${use3d ? '2D' : '3D'}</button>
        </div>
      </div>
      ${bubble ? `<div class="bubble">${esc(bubble)}</div>` : ''}
    </div>
    ${use3d ? `<div class="c3d-stage" data-char3d="showcase" data-c3d-pose="${esc(pose)}" data-stage="${st.stage}" data-poke="${poke ? '1' : '0'}" aria-label="${en ? '3D Buddy, drag to orbit 360 degrees' : 'ตัวละคร 3 มิติ ลากเพื่อหมุนดูรอบตัว 360 องศา'}">
      <div class="c3d-fallback">
        <div class="ped"></div>
        ${poke ? `<button class="char ${motion}" data-act="poke" aria-label="${en ? 'Tap buddy to say hi' : 'แตะตัวละครเพื่อทักทาย'}">${sprite(pose, h)}</button>` : `<div class="char ${motion}">${sprite(pose, h)}</div>`}
      </div>
    </div>
    <button class="c3d-edge left" type="button" data-c3d="left" aria-label="${en ? 'Rotate buddy left' : 'หมุนตัวละครไปทางซ้าย'}">${ic('back', 18, 'currentColor', 2.6)}</button>
    <button class="c3d-edge right" type="button" data-c3d="right" aria-label="${en ? 'Rotate buddy right' : 'หมุนตัวละครไปทางขวา'}">${ic('chev', 18, 'currentColor', 2.6)}</button>
    <div class="c3d-hint" aria-hidden="true">${en ? 'Drag or tap ◀ ▶ to orbit 360°' : 'ลากหรือกด ◀ ▶ หมุนดู 360°'}</div>`
    : `<div class="ped"></div>
    ${poke ? `<button class="char ${motion}" data-act="poke" aria-label="${en ? 'Tap buddy to say hi' : 'แตะตัวละครเพื่อทักทาย'}">${sprite(pose, h)}</button>` : `<div class="char ${motion}">${sprite(pose, h)}</div>`}`}
    <div class="xp">
      <span class="xp-lbl">${en ? 'XP' : 'แต้มสะสม'}</span>
      <div class="bar" style="flex:1"><i style="width:${into}%;background:linear-gradient(90deg,var(--leaf),var(--sun))"></i></div>
      <span class="tnum" style="white-space:nowrap;font-weight:700;color:var(--god)">${en ? `${XP_PER_LEVEL - into} to next` : `อีก ${XP_PER_LEVEL - into} แต้ม`}</span>
    </div>
  </div>`;
}

function face(f, size = 44) {
  const pair = {
    fun: ['var(--color-gold)', 'var(--color-gold-ink)'],
    neutral: ['var(--color-silver)', 'var(--color-silver-ink)'],
    tired: ['var(--color-bronze)', 'var(--color-bronze-ink)'],
  }[f] || ['var(--color-gold)', 'var(--color-gold-ink)'];
  const mouth = { fun: 'M13 26 Q22 35 31 26', neutral: 'M14 28 L30 28', tired: 'M14 31 Q22 24 30 31' }[f];
  return `<svg width="${size}" height="${size}" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="${pair[0]}"/><circle cx="15.5" cy="18" r="2.6" fill="${pair[1]}"/><circle cx="28.5" cy="18" r="2.6" fill="${pair[1]}"/><path d="${mouth}" stroke="${pair[1]}" stroke-width="2.6" fill="none" stroke-linecap="round"/></svg>`;
}

const DAILY_TIPS = [
  { tag: 'ก่อนออกเดิน', title: 'หมุนข้อเท้าและยืดน่อง 2 นาทีก่อนก้าวแรก', body: 'ช่วยกระตุ้นเลือดไหลเวียน ลดโอกาสตะคริวและข้อเท้าพลิก โดยเฉพาะช่วงตื่นนอนตอนเช้าค่ะ' },
  { tag: 'วัดความหนัก', title: 'ใช้ Talk Test คุยเป็นประโยคได้ไม่หอบ', body: 'ความเร็วเดินที่พอดีสำหรับผู้สูงอายุ คือเดินไปคุยกับเพื่อนเป็นประโยคได้ แต่ร้องเพลงไม่ไหวค่ะ' },
  { tag: 'ดื่มน้ำพอดี', title: 'จิบน้ำครึ่งแก้วก่อนเดิน และหลังเดินเสร็จ', body: 'ผู้สูงอายุมักไม่ค่อยรู้สึกกระหายน้ำ การจิบน้ำเป็นระยะช่วยให้ความดันคงที่และไม่หน้ามืดค่ะ' },
  { tag: 'รับแดดอ่อน', title: 'เดินรับแสงแดดอ่อนช่วง 07:00–08:30 น.', body: 'แดดอ่อนตอนเช้า 15 นาทีช่วยสร้างวิตามินดีบำรุงกระดูก และช่วยให้นอนหลับตอนกลางคืนง่ายขึ้นค่ะ' },
  { tag: 'รองเท้าปลอดภัย', title: 'เลือกรองเท้าหุ้มส้น พื้นนุ่มดอกยางไม่ลื่น', body: 'หลีกเลี่ยงรองเท้าแตะหูคีบเวลาเดินออกกำลังกาย เพื่อลดแรงกระแทกเข่าและป้องกันการสะดุดหกล้มค่ะ' },
  { tag: 'ฟังร่างกาย', title: 'ถ้าเวียนหัว เจ็บอก หรือใจสั่น ให้หยุดพักทันที', body: 'นั่งพักในที่ร่ม จิบน้ำช้าๆ และหากอาการไม่ดีขึ้นภายใน 10 นาที ควรรีบแจ้งคนใกล้ชิดหรือโทร 1669 ค่ะ' },
];
let tipIdx = new Date().getDate() % DAILY_TIPS.length;
let breathOverlay = null;
let breathTimer = null;

function waterToday() {
  const ql = S.quickLog || {};
  if (ql.waterDate === todayKey() && typeof ql.water === 'number') return Math.max(0, Math.min(8, ql.water));
  return isSample() ? 4 : 0;
}

function closeBreathModal() {
  clearInterval(breathTimer);
  breathTimer = null;
  if (breathOverlay) { breathOverlay.remove(); breathOverlay = null; }
}

function openBreathModal() {
  if (typeof document === 'undefined') return;
  closeBreathModal();
  const en = isEn();
  const host = document.querySelector('.device') || document.body;
  const el = document.createElement('div');
  el.className = 'exg-overlay breath-overlay';
  const PHASES = en
    ? [
      { key: 'in', label: 'Breathe in slowly through your nose', sec: 4 },
      { key: 'hold', label: 'Hold gently', sec: 4 },
      { key: 'out', label: 'Exhale slowly through your mouth', sec: 4 },
    ]
    : [
      { key: 'in', label: 'หายใจเข้าลึกๆ ทางจมูก', sec: 4 },
      { key: 'hold', label: 'กลั้นลมหายใจเบาๆ', sec: 4 },
      { key: 'out', label: 'ค่อยๆ ผ่อนลมหายใจออกทางปาก', sec: 4 },
    ];
  let phaseIdx = 0;
  let secLeft = 4;
  let round = 1;
  const totalRounds = 3;

  el.innerHTML = `<div class="exg-dialog breath-dialog" role="dialog" aria-modal="true" aria-labelledby="br-title">
    <div class="exg-head">
      <div>
        <div class="exg-kicker"><span class="exg-cat-tag">${en ? '4-4-4 Breathing' : 'ฝึกหายใจ 4-4-4'}</span><span class="exg-dose-tag tnum" id="br-round">${en ? `Cycle 1/${totalRounds}` : `รอบที่ 1/${totalRounds}`}</span></div>
        <h2 class="h exg-title" id="br-title">${en ? '1-Minute Calm Breathing' : 'หายใจผ่อนคลาย 1 นาที'}</h2>
      </div>
      <button type="button" class="round plain exg-close" data-br-close aria-label="${en ? 'Close breathing modal' : 'ปิดหน้าต่างฝึกหายใจ'}">${ic('x', 22, 'currentColor', 2.5)}</button>
    </div>
    <div class="breath-body">
      <div class="breath-orb is-in" id="br-orb">
        <span class="breath-sec tnum" id="br-sec">4</span>
        <span class="breath-unit">${en ? 'sec' : 'วินาที'}</span>
      </div>
      <b class="breath-cue" id="br-cue">${PHASES[0].label}</b>
      <p class="sub" style="margin:0;text-align:center;font-size:.95rem">${en ? 'Sit upright, relax your shoulders, and breathe smoothly with the circle.' : 'นั่งหลังตรง ผ่อนคลายไหล่ หายใจช้าๆ ตามจังหวะวงกลมได้เลยค่ะ'}</p>
      <button type="button" class="btn ghost sm" data-br-close style="margin-top:8px">${en ? 'Done, Close' : 'เสร็จแล้ว ปิดหน้าต่าง'}</button>
    </div>
  </div>`;

  el.addEventListener('click', (ev) => {
    if (ev.target === el || ev.target.closest('[data-br-close]')) closeBreathModal();
  });
  host.appendChild(el);
  breathOverlay = el;

  const syncBreath = () => {
    const ph = PHASES[phaseIdx];
    const orb = el.querySelector('#br-orb');
    const secEl = el.querySelector('#br-sec');
    const cueEl = el.querySelector('#br-cue');
    const rdEl = el.querySelector('#br-round');
    if (orb) orb.className = `breath-orb is-${ph.key}`;
    if (secEl) secEl.textContent = String(secLeft);
    if (cueEl) cueEl.textContent = ph.label;
    if (rdEl) rdEl.textContent = en ? `Cycle ${round}/${totalRounds}` : `รอบที่ ${round}/${totalRounds}`;
  };

  breathTimer = setInterval(() => {
    secLeft -= 1;
    if (secLeft <= 0) {
      phaseIdx += 1;
      if (phaseIdx >= PHASES.length) {
        phaseIdx = 0;
        round += 1;
        if (round > totalRounds) {
          closeBreathModal();
          toast(en ? 'Completed 3 breathing cycles! Feel calmer now.' : 'ฝึกหายใจครบ 3 รอบแล้ว รู้สึกผ่อนคลายขึ้นนะคะ');
          return;
        }
      }
      secLeft = PHASES[phaseIdx].sec;
    }
    syncBreath();
  }, 1000);
}

function dailyToolsCard() {
  const en = isEn();
  const w = waterToday();
  const tip = DAILY_TIPS[tipIdx % DAILY_TIPS.length];
  return `
    <div class="card daily-tools-card">
      <div class="dt-water">
        <div class="dt-head">
          <div>
            <h2 class="sec-title" style="margin:0">${en ? 'Daily Water Intake' : 'ดื่มน้ำประจำวัน'}</h2>
            <p class="sub" style="margin:2px 0 0;font-size:.92rem">${w >= 8 ? (en ? '8 glasses reached! Well hydrated.' : 'ครบ 8 แก้วแล้ว สดชื่นแข็งแรงค่ะ!') : (en ? `Tap a glass to log · ${8 - w} left` : `แตะเติมน้ำได้ทีละแก้ว · เหลืออีก ${8 - w} แก้ว`)}</p>
          </div>
          <span class="dt-count tnum"><b>${w}</b>/8 ${en ? 'cups' : 'แก้ว'}</span>
        </div>
        <div class="water-cups" role="group" aria-label="${en ? 'Glasses of water today' : 'จำนวนแก้วน้ำที่ดื่มวันนี้'}">
          ${Array.from({ length: 8 }, (_, i) => {
            const n = i + 1;
            const filled = n <= w;
            return `<button type="button" class="wcup ${filled ? 'on' : ''}" data-water-set="${n === w ? n - 1 : n}" aria-pressed="${filled}" aria-label="${en ? `${n} glasses of water` : `ดื่มน้ำ ${n} แก้ว`}"><span class="wcup-fill"></span><span class="wcup-num tnum">${n}</span></button>`;
          }).join('')}
        </div>
        <div class="dt-water-actions">
          <button type="button" class="dt-btn primary" data-act="waterAdd">${en ? '+1 Glass' : '+1 แก้วน้ำ'}</button>
          <button type="button" class="dt-btn" data-act="breathGuide">${ic('heart', 17, 'var(--skyd)', 2.3)} ${en ? '1-Min Calm Breathing' : 'ฝึกหายใจผ่อนคลาย 1 นาที'}</button>
        </div>
      </div>

      <div class="dt-tip">
        <div class="dt-tip-top">
          <span class="dt-tip-tag">${ic('sparkle', 14, 'var(--sunt)', 2.3)} ${en ? 'Daily Tip' : `เกร็ดวันนี้ · ${esc(tip.tag)}`}</span>
          <div class="dt-tip-btns">
            <button type="button" class="dt-mini-btn" data-act="speakTip" aria-label="${en ? 'Listen to daily tip' : 'ฟังเสียงอ่านเกร็ดสุขภาพ'}">${ic('speaker', 15, 'currentColor', 2.3)} ${en ? 'Listen' : 'ฟัง'}</button>
            <button type="button" class="dt-mini-btn" data-act="nextTip" aria-label="${en ? 'Next tip' : 'ดูเกร็ดสุขภาพถัดไป'}">${ic('refresh', 14, 'currentColor', 2.4)} ${en ? 'Next Tip' : 'เกร็ดถัดไป'}</button>
          </div>
        </div>
        <b class="dt-tip-title">${esc(tip.title)}</b>
        <p class="dt-tip-body">${esc(tip.body)}</p>
      </div>
    </div>`;
}

function sessRow(s) {
  const en = isEn();
  const title = s.counted
    ? `${s.relaxed ? (en ? 'Recovery walk' : 'เดินฟื้นตัว') : (en ? 'Continuous walk' : 'เดินต่อเนื่อง')} ${s.minutes} ${en ? 'min' : 'นาที'}`
    : s.reason === 'shake' ? (en ? 'Hand shaking detected' : 'ตรวจพบการเขย่าด้วยมือ') : `${en ? 'Walk too short' : 'เดินสั้นเกินเกณฑ์'} (${fmtMin(s.durationSec)})`;
  const tag = s.counted ? `<span class="tag t-ok">${ic('check', 14, 'currentColor', 3)} ${en ? 'Counted' : 'นับแล้ว'}</span>` : `<span class="tag t-no">${ic('x', 14, 'currentColor', 3)} ${en ? 'Not counted' : 'ไม่นับ'}</span>`;
  return `<div class="sess ${s.counted ? 'is-ok' : 'is-no'}">
    <span class="si ${s.counted ? 'ok' : 'no'}">${ic(s.counted ? 'shield' : 'x', 22, 'currentColor', 2.4)}</span>
    <div class="m">
      <div class="sess-top"><b>${title}</b>${s.counted ? `<span class="sess-steps tnum">${nf(s.steps)} ${en ? 'steps' : 'ก้าว'}</span>` : ''}</div>
      <div class="sess-meta">
        <span>${dayLabel(s.day)} ${esc(s.time)}${en ? '' : ' น.'}</span>
        ${s.relaxed ? '<span class="meta-pill social">Talk Test</span>' : ''}
        ${s.together ? `<span class="meta-pill social">${ic('team', 14, 'currentColor', 2.4)} ${en ? 'Walked together' : 'เดินด้วยกัน'}</span>` : ''}
        ${s.feeling ? `<span class="meta-pill mood">${en ? FEEL_SHORT_EN[s.feeling] : `รู้สึก${FEEL_SHORT[s.feeling]}`}</span>` : ''}
        ${s.sample ? `<span>${en ? 'Sample' : 'ตัวอย่าง'}</span>` : s.sim ? `<span>${en ? 'Sim' : 'จำลอง'}</span>` : ''}
      </div>
    </div>
    ${tag}
  </div>`;
}

function weekChart(p, goal) {
  const en = isEn();
  const idx = Math.max(0, Math.min(6, selectedDayIdx));
  const max = Math.max(goal * 1.45, ...p.map((d) => d.minutes), 1), H = 122, px = (m) => (m / max) * H;
  const sel = p[idx];
  const dayLogs = S.log.filter((s) => s.day === sel.day), counted = dayLogs.filter((s) => s.counted), rejected = dayLogs.filter((s) => !s.counted);
  const steps = counted.reduce((t, s) => t + s.steps, 0), met = sel.minutes >= goal;
  const daysMet = p.filter((d) => d.minutes >= goal).length;
  let detail;
  if (sel.minutes > 0) {
    detail = `<div class="day-inspector ok"><div class="di-head"><div><span class="di-date">${fullDayLabel(sel.day)}</span>
      <h4 class="di-title">${en ? `Verified walk <b>${sel.minutes} min</b>` : `เดินจริงรวม <b>${sel.minutes} นาที</b>`} · <span class="tnum">${nf(steps)}</span> ${en ? 'steps' : 'ก้าว'}</h4></div>
      <span class="tag ${met ? 't-ok' : 's'}">${met ? `${ic('check', 14, 'currentColor', 3)} ${en ? 'Goal met' : 'ครบเป้า'}` : (en ? `${goal - sel.minutes} min left` : `ขาดอีก ${goal - sel.minutes} นาที`)}</span></div>
      <div class="di-pills">${counted.some((s) => s.together) ? `<span class="di-pill">${ic('team', 15, 'currentColor', 2.4)} ${en ? 'Walked with club' : 'เดินกับเพื่อนในก๊วน'}</span>` : ''}
      ${counted.find((s) => s.feeling) ? `<span class="di-pill">${en ? 'Mood: ' : 'ความรู้สึก: '}${en ? FEEL_EN[counted.find((s) => s.feeling).feeling] : FEEL[counted.find((s) => s.feeling).feeling]}</span>` : ''}</div></div>`;
  } else if (rejected.length) {
    detail = `<div class="day-inspector warn"><div class="di-head"><div><span class="di-date">${fullDayLabel(sel.day)}</span>
      <h4 class="di-title">${en ? 'No counted minutes' : 'ไม่มีนาทีที่นับ'} · ${rejected[0].reason === 'shake' ? (en ? 'Hand shaking detected' : 'ตรวจพบการเขย่าด้วยมือ') : (en ? 'Shorter than threshold' : 'เดินสั้นกว่าเกณฑ์')}</h4></div>
      <span class="tag t-no">${en ? 'Not counted' : 'ไม่นับ'}</span></div><div class="di-sub">${en ? 'Cadence did not match real walking, keeping club scores fair.' : 'จังหวะไม่ใช่การเดินจริง จึงไม่นำมาคิดคะแนน เพื่อความยุติธรรมกับทุกก๊วน'}</div></div>`;
  } else {
    detail = `<div class="day-inspector empty"><div class="di-head"><div><span class="di-date">${fullDayLabel(sel.day)}</span>
      <h4 class="di-title">${idx === 6 ? (en ? 'No walks logged yet today' : 'วันนี้ยังไม่ได้เดิน') : (en ? 'Rest day · No walks' : 'วันพัก · ไม่มีการเดิน')}</h4></div></div></div>`;
  }
  return `<div class="chart-wrap">
    <div class="chart" aria-hidden="true">
      <div class="goal" style="bottom:${px(goal).toFixed(1)}px"><span>${en ? `Goal ${goal}m` : `เป้า ${goal} นาที`}</span></div>
      ${p.map((d, i) => {
        const today = i === 6, isMet = d.minutes >= goal;
        const wIdx = new Date(d.day + 'T12:00').getDay();
        const name = today ? (en ? 'Today' : 'วันนี้') : (en ? WD_EN[wIdx] : WD[wIdx]);
        return `<div class="c ${i === idx ? 'selected' : ''} ${isMet ? 'met' : ''}" data-day-idx="${i}">
          <span class="v tnum">${d.minutes || '-'}</span>
          <span class="b-slot"><span class="b ${d.minutes ? (isMet ? 'met-bar' : 'part-bar') : 'z'} ${today && d.minutes < goal ? 't' : ''}" style="height:${Math.max(8, px(d.minutes)).toFixed(1)}px"></span></span>
          <span class="d-txt ${today ? 't' : ''}">${name}</span></div>`;
      }).join('')}
    </div>
    <p class="sr">${en ? '7-day walking minutes: ' : 'นาทีที่เดินจริง 7 วัน: '}${p.map((d, i) => `${i === 6 ? (en ? 'Today' : 'วันนี้') : (en ? WD_EN : WD)[new Date(d.day + 'T12:00').getDay()]} ${d.minutes} ${en ? 'min' : 'นาที'}`).join(', ')}</p>
    <div class="chart-legend"><span><i class="lg-dot met"></i> ${en ? `Goal met (${daysMet}d)` : `ครบเป้า ${daysMet} วัน`}</span><span><i class="lg-dot part"></i> ${en ? 'Partial' : 'เดินบางส่วน'}</span><span><i class="lg-line"></i> ${en ? `Goal ${goal} min/day` : `เป้า ${goal} นาที/วัน`}</span></div>
    <div class="row" style="justify-content:space-between;gap:10px;margin-top:4px">
      <span class="sub" style="font-size:.95rem">${en ? 'Inspect day' : 'ดูทีละวัน'}</span>
      <div class="day-nav"><button data-day-step="-1" aria-label="${en ? 'Previous day' : 'วันก่อนหน้า'}" ${idx === 0 ? 'disabled' : ''}>${ic('back', 22)}</button><button data-day-step="1" aria-label="${en ? 'Next day' : 'วันถัดไป'}" ${idx === 6 ? 'disabled' : ''}>${ic('chev', 22)}</button></div>
    </div>
    ${detail}
  </div>`;
}

function planCard() {
  const en = isEn();
  const a = currentAssessment();
  if (!a) {
    return `<button class="card health-card todo" data-h="start"><span class="hc-ic">${ic('flag', 28)}</span>
      <span class="hc-t"><b>${en ? 'Take Health Assessment First' : 'ทำแบบประเมินก่อนเริ่ม'}</b><span class="sub">${en ? 'Safety screening + 15–20 min physical check for your safe mission level' : 'คัดกรองความปลอดภัย + ทดสอบร่างกาย 15–20 นาที แล้วได้ภารกิจที่เหมาะกับตัวเอง'}</span></span>${ic('chev', 24, 'var(--sub)')}</button>`;
  }
  const t = effectiveTier(), done = S.planDone.ids.length, xp = S.planXpDate === todayKey();
  const r = readinessToday(), rs = recoveryStatus(S.progress);
  const state = rs === 'WAITING_CLEARANCE' ? (en ? 'Awaiting doctor check · Seated Tier 0 only' : 'รอถามแพทย์ · เปิดเฉพาะท่านั่งเบาๆ (ระดับ 0)')
    : rs === 'FROZEN' ? (en ? 'Recovering · Streak paused · Seated gentle moves' : 'กำลังพักฟื้น · สแตกไม่ลด · ท่านั่งเบาๆ')
      : rs === 'RECOVERING' ? (en ? `Recovery mode (Stage ${S.progress.recovery?.stageCap || 'A'}) · Gradual ramp-up` : `โหมดฟื้นตัว (ขั้น ${S.progress.recovery?.stageCap || 'A'}) · ค่อยๆ ปรับตัว`)
        : r ? `${(en ? READY_LABEL_EN : READY_LABEL)[r.status][0]} · ${xp ? (en ? 'All moves done' : 'ทำครบทุกท่าแล้ว') : done ? (en ? `${done} done` : `ทำแล้ว ${done} ท่า`) : (en ? 'Warmup + Strength + Balance' : 'อบอุ่น + กล้ามเนื้อ + ทรงตัว')}`
          : (en ? 'Answer quick 1-min readiness check first' : 'ตอบคำถามความพร้อม 1 นาที ก่อนเริ่มท่าวันนี้');
  return `<button class="card health-card" data-go="plan"><span class="hc-ic">${ic('sprout', 28)}</span>
    <span class="hc-t"><b>${en ? "Today's Exercise Plan" : 'ท่าออกกำลังกายวันนี้'}</b><span class="sub">${en ? `Tier ${t}` : `ระดับ ${t} ${TIERS[t].name}`} · ${state}</span></span>${ic('chev', 24, 'var(--sub)')}</button>`;
}

/* ================================================================ หน้าเริ่มต้น (ครั้งแรก) */
const V = {};
V.welcome = () => {
  const en = isEn();
  speech = welcomeStep
    ? (en ? 'Enter your name and tap Next to start your assessment' : 'ใส่ชื่อของท่าน แล้วกดถัดไปเพื่อทำแบบประเมิน')
    : (en ? 'Welcome to Kaoruamjai. Try Auntie Daeng sample mode or start your own profile.' : 'ยินดีต้อนรับสู่ก้าวรวมใจ เลือกดูตัวอย่างของป้าแดง หรือเริ่มใช้ของท่านเอง');
  if (welcomeStep === 1) {
    return `<section class="view welcome">
      <div class="w-art">${sprite('greet', 200)}</div>
      <h1 class="h">${en ? 'What is your nickname?' : 'ท่านชื่ออะไรคะ'}</h1>
      <p>${en ? 'Shown on your screen and club only. No surname needed.' : 'ใช้แสดงบนหน้าจอและในก๊วนเท่านั้น ไม่ต้องใส่นามสกุล'}</p>
      <label class="sr" for="w-name">${en ? 'Nickname' : 'ชื่อเล่นหรือชื่อที่อยากให้เรียก'}</label>
      <input id="w-name" type="text" maxlength="20" autocomplete="nickname" placeholder="${en ? 'e.g. Grandma Boon' : 'เช่น ยายบุญ'}">
      <button class="btn go" data-act="mineGo">${ic('arrow', 26, 'var(--on-accent)')} ${en ? 'Next: Health Assessment' : 'ถัดไป: ทำแบบประเมิน'}</button>
      <button class="btn ghost sm" data-act="welcomeBack">${en ? 'Back' : 'ย้อนกลับ'}</button>
    </section>`;
  }
  return `<section class="view welcome">
    <div class="w-art">${sprite('greet', 200)}</div>
    <h1 class="h">${en ? 'Welcome to Kaoruamjai' : 'ยินดีต้อนรับสู่ก้าวรวมใจ'}</h1>
    <p>${en ? 'Real walks, growing 3D buddy, and neighborhood walking clubs' : 'เดินจริง ตัวละครโต ชวนเพื่อนเดินเป็นก๊วน'}</p>
    <button class="btn go" data-act="startMine">${ic('feet', 28, 'var(--on-accent)')} ${en ? 'Start My Profile' : 'เริ่มใช้ของฉัน'}</button>
    <button class="btn ghost" data-act="useSample">${en ? 'Try Sample Mode (Auntie Daeng)' : 'ดูตัวอย่าง (ป้าแดง)'}</button>
    <a class="btn ghost sm" href="./">${ic('home', 22)} ${en ? 'Back to Home Page' : 'ย้อนกลับไปหน้าแรก'}</a>
    <p style="font-size:.95rem">${en ? 'Stored locally on this device only · Not a medical device' : 'ข้อมูลเก็บในเครื่องนี้เท่านั้น · ไม่ใช่เครื่องมือแพทย์'}</p>
  </section>`;
};

/* ================================================================ ส่วนที่ 1 · ก้าว (สุขภาพกาย) */
V.step = () => {
  const en = isEn();
  const p = perDay(), goal = Math.max(1, S.user.dailyGoal), mins = p[6].minutes, week = p.reduce((t, d) => t + d.minutes, 0);
  const str = streak(p), done = S.today.done, lv = level(), st = stage();
  const hour = new Date().getHours();
  const hi = en
    ? (hour < 11 ? 'Good morning' : hour < 16 ? 'Good afternoon' : 'Good evening')
    : (hour < 11 ? 'สวัสดีตอนเช้า' : hour < 16 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนเย็น');
  const dateLbl = new Date().toLocaleDateString(en ? 'en-US' : 'th-TH', { weekday: 'long', day: 'numeric', month: 'short' });
  const recent = S.log.slice(-3).reverse();
  const keys = new Set(weekKeys());
  const todaySteps = S.log.filter((s) => s.day === todayKey() && s.counted).reduce((t, s) => t + s.steps, 0);
  const weekSteps = S.log.filter((s) => keys.has(s.day) && s.counted).reduce((t, s) => t + s.steps, 0);
  const pctToday = Math.min(100, Math.round((mins / goal) * 100)), pctWeek = Math.min(100, Math.round((week / Math.max(1, S.user.weeklyGoal)) * 100));
  const g = goalSource(), r = readinessToday(), a = currentAssessment();
  const rs = recoveryStatus(S.progress), seated = isSeatedOnlyMode(), recWalk = isRecoveryWalkMode();
  const stName = en ? (STAGE_EN[st.name] || st.name) : st.name;

  speech = rs === 'FROZEN' || rs === 'WAITING_CLEARANCE'
    ? (en ? `${hi} ${S.user.name}. You are in recovery mode. Your streak and club score are safe.` : `${hi} ${S.user.name} ตอนนี้ท่านอยู่ในโหมดพักฟื้น สแตกไม่ลด และไม่ถ่วงคะแนนก๊วน พักให้เต็มที่นะคะ`)
    : (en ? `${hi} ${S.user.name}. Today's goal is ${goal} minutes. ${done ? 'Goal completed!' : `${mins} minutes walked so far.`}` : `${hi} ${S.user.name} ภารกิจวันนี้ เดิน${recWalk ? 'ฟื้นตัวเบาๆ' : 'ต่อเนื่อง'} ${goal} นาที ${done ? 'ทำครบแล้ว เก่งมาก' : `เดินแล้ว ${mins} นาที`}`);

  const rLabels = en ? READY_LABEL_EN : READY_LABEL;
  const statusTag = rs === 'WAITING_CLEARANCE'
    ? `<span class="ph-tag warn">${en ? 'Awaiting doctor · Seated Tier 0' : 'รอถามแพทย์ · ระดับ 0 ท่านั่ง'}</span>`
    : rs === 'FROZEN'
      ? `<span class="ph-tag info">${en ? 'Recovery pause · Streak safe' : 'กำลังพักฟื้น · สแตกไม่ลด'}</span>`
      : rs === 'RECOVERING'
        ? `<span class="ph-tag ok">${en ? `Recovery · Stage ${S.progress.recovery?.stageCap || 'A'}` : `โหมดฟื้นตัว · ขั้น ${S.progress.recovery?.stageCap || 'A'}`}</span>`
        : a ? `<span class="ph-tag ${r ? rLabels[r.status][1] : ''}">${r ? rLabels[r.status][0] : (en ? 'Readiness check pending' : 'ยังไม่เช็กความพร้อมวันนี้')}</span>` : '';

  return `<section class="view">
    ${sampleBar()}
    <div class="profile-header card">
      <div class="ph-left">
        <div class="ph-avatar">${avatar(S.user.name, 58, S.user.name, isSample() || S.user.name === 'ป้าแดง')}<span class="ph-lv">Lv.${lv}</span></div>
        <div class="ph-info">
          <div class="ph-date">${dateLbl} · ${hi}</div>
          <div class="ph-name-row"><h1 class="h title">${esc(S.user.name)}</h1><span class="ph-stage">${stName}</span></div>
          <div class="ph-tags">
            ${g.from === 'tier' ? `<span class="ph-tag ok">${en ? `Tier ${g.tier}` : `ระดับ ${g.tier} · ${TIERS[g.tier].name}`}</span>` : `<span class="ph-tag">${en ? 'Not assessed' : 'ยังไม่ได้ประเมิน'}</span>`}
            ${statusTag}
          </div>
        </div>
      </div>
      ${tools()}
    </div>

    ${absenceBanner()}

    ${rs === 'FROZEN' || rs === 'WAITING_CLEARANCE' ? `<div class="card stack-v" style="background:linear-gradient(135deg,var(--skys),var(--card));border:1.5px solid var(--sky)">
      <div class="row" style="gap:10px">${ic('heart', 24, 'var(--skyd)')}<b class="h" style="color:var(--skyd)">${rs === 'WAITING_CLEARANCE' ? (en ? 'Awaiting doctor clearance · Seated Tier 0' : 'รอถามแพทย์/เจ้าหน้าที่ · เปิดเฉพาะท่านั่ง (ระดับ 0)') : (en ? 'In recovery pause · Streak protected' : `กำลังพักฟื้นเพราะ${esc(FREEZE_REASONS[S.progress.freeze?.reason]?.label || 'พักฟื้น')}`)}</b></div>
      <p class="sub" style="margin:0">${en ? `Rest well. Your ${S.progress.stack}-week streak is preserved and will not affect your club score.` : `พักร่างกายให้เต็มที่นะคะ สแตกความต่อเนื่อง (${S.progress.stack} สัปดาห์) ถูกเก็บรักษาไว้ไม่ลดลง และไม่ทำให้คะแนนของก๊วนลดลงค่ะ`}</p>
      <div class="grid2">
        <button class="btn go sm" data-go="return">${rs === 'WAITING_CLEARANCE' ? (en ? 'Cleared, Resume' : 'ถามแพทย์แล้ว กลับมาเริ่ม') : (en ? 'Recovered, Resume' : 'หายดีแล้ว กลับมา')}</button>
        <button class="btn ghost sm" data-go="hobby">${en ? 'Seated Hobbies' : 'งานอดิเรกนั่งนิ่ง'}</button>
      </div>
    </div>` : ''}

    <div class="card mission-hero ${done ? 'is-done' : ''}">
      <div class="mh-top">
        <span class="mh-kicker">${ic('pulse', 18, 'var(--go)', 2.4)} ${seated ? (en ? "Today's Seated Plan" : 'ภารกิจท่านั่งวันนี้') : recWalk ? (en ? 'Recovery Walk Mission' : 'ภารกิจเดินฟื้นตัววันนี้') : (en ? "Today's Mission" : 'ภารกิจวันนี้')}</span>
        ${str ? `<span class="streak-pill">${ic('fire', 17, 'var(--sunt)', 2.3)} ${en ? `<b>${str}-day</b> streak` : `เดินติดกัน <b>${str} วัน</b>`}</span>` : ''}
      </div>
      <div class="mh-body">
        <div class="mh-ring-wrap">${ring(mins / goal, 138, 13, 'var(--leaf)', `<span class="ring-kicker">${done ? (en ? 'Done' : 'สำเร็จ') : seated ? (en ? 'Seated' : 'ท่านั่ง') : (en ? 'Walked' : 'เดินแล้ว')}</span><span class="h tnum ring-big">${Math.min(mins, 999)}</span><span class="ring-unit">${en ? `of ${goal} min` : `จาก ${goal} นาที`}</span>`)}</div>
        <div class="mh-content">
          <div class="mh-title-row"><h2 class="h mh-title">${seated ? (en ? `Gentle Seated ${goal} min` : `ท่านั่งเบาๆ ${goal} นาที`) : recWalk ? (en ? `Recovery Walk ${goal} min` : `เดินฟื้นตัว ${goal} นาที`) : (en ? `Steady Walk ${goal} min` : `เดินต่อเนื่อง ${goal} นาที`)}</h2><span class="mh-pct tnum">${pctToday}%</span></div>
          <p class="mh-status ${done ? 'done' : ''}">${seated ? (en ? 'Follow gentle seated exercises at your own pace.' : 'ทำท่าบริหารท่านั่งเบาๆ ตามกำลัง หรือพักผ่อนให้เต็มที่ค่ะ') : done ? (en ? 'Mission complete! See you tomorrow.' : 'ทำภารกิจวันนี้ครบแล้ว พรุ่งนี้มาเดินกันใหม่') : mins > 0 ? (en ? `${Math.max(0, goal - mins)} min remaining` : `เหลืออีก ${Math.max(0, goal - mins)} นาที`) : (en ? `Yesterday: ${p[5].minutes} min` : `เมื่อวานเดินได้ ${p[5].minutes} นาที`)}</p>
          <div class="mh-badges"><span class="mh-badge">${ic('star', 16, 'var(--sunt)')} ${en ? `Goal +${XP_PER_MISSION} XP` : `ครบภารกิจ +${XP_PER_MISSION} แต้ม`}</span><span class="mh-badge">${ic('info', 16, 'var(--go)')} ${recWalk ? 'Talk Test' : g.from === 'tier' ? (en ? 'Personalized goal' : 'เป้าจากผลประเมิน') : (en ? 'Starter goal' : 'เป้าตั้งต้น (ยังไม่ประเมิน)')}</span></div>
        </div>
      </div>
      <div class="vitals-grid">
        <div class="vital-box vb-steps"><span class="vb-ic">${ic('feet', 22, 'var(--go)')}</span><div class="vb-txt"><span class="vb-lbl">${todaySteps ? (en ? 'Steps today' : 'ก้าววันนี้') : (en ? 'Steps this week' : 'ก้าวสัปดาห์นี้')}</span><b class="vb-val tnum">${nf(todaySteps || weekSteps)} <small>${en ? 'steps' : 'ก้าว'}</small></b></div></div>
        <button class="vital-box vb-sleep" data-act="qSleep" type="button"><span class="vb-ic">${ic('clock', 22, 'var(--skyd)')}</span><div class="vb-txt"><span class="vb-lbl">${en ? 'Sleep' : 'การนอน'}</span><b class="vb-val tnum">${S.quickLog?.sleep != null ? `${S.quickLog.sleep} <small>${en ? 'hr' : 'ชม.'}</small>` : (en ? 'Tap to log' : 'แตะบันทึก')}</b></div></button>
        <button class="vital-box vb-hr" data-act="qBp" type="button"><span class="vb-ic">${ic('heart', 22, 'var(--rosed)')}</span><div class="vb-txt"><span class="vb-lbl">${en ? 'Pulse' : 'ชีพจร'}</span><b class="vb-val tnum">${S.quickLog?.hr != null ? `${S.quickLog.hr} <small>${en ? 'bpm' : 'ครั้ง/นาที'}</small>` : (en ? 'Tap to log' : 'แตะบันทึก')}</b></div></button>
      </div>
    </div>

    <div class="card quick-log-card">
      <div class="ql-head">
        <div>
          <h2 class="sec-title" style="margin:0">${en ? 'Quick Health Log' : 'โหมดระบบบันทึกสุขภาพ'}</h2>
          <p class="sub" style="margin:4px 0 0;font-size:.95rem">${en ? 'Tap to log daily wellness · Saved on this device only' : 'แตะเลือกเพื่อบันทึกข้อมูลประจำวันได้ง่าย เก็บเฉพาะในเครื่องนี้'}</p>
        </div>
        ${S.quickLog?.updatedAt === todayKey() ? `<span class="ql-done">${en ? 'Logged today' : 'บันทึกวันนี้แล้ว'}</span>` : ''}
      </div>
      <div class="ql-grid">
        <button class="ql-btn ql-mood" data-act="qMood" type="button">
          <span class="ql-ic">${ic('smile', 24, 'var(--go)')}</span>
          <span class="ql-txt"><b>${en ? 'Mood' : 'อารมณ์'}</b><small>${esc(S.quickLog?.mood || (en ? 'Tap to select' : 'แตะเลือก'))}</small></span>
        </button>
        <button class="ql-btn ql-weight" data-act="qWeight" type="button">
          <span class="ql-ic">${ic('scale', 24, 'var(--sunt)')}</span>
          <span class="ql-txt"><b>${en ? 'Weight' : 'น้ำหนัก'}</b><small>${S.quickLog?.weight != null ? `${S.quickLog.weight.toFixed(1)} ${en ? 'kg' : 'กก.'}` : (en ? 'Tap to log' : 'แตะบันทึก')}</small></span>
        </button>
        <button class="ql-btn ql-bp" data-act="qBp" type="button">
          <span class="ql-ic">${ic('pulse', 24, 'var(--rosed)')}</span>
          <span class="ql-txt"><b>${en ? 'BP · Pulse' : 'ความดัน · ชีพจร'}</b><small>${S.quickLog?.bp ? `${esc(S.quickLog.bp)} · ${S.quickLog.hr || '—'}` : (en ? 'Tap to log' : 'แตะบันทึก')}</small></span>
        </button>
        <button class="ql-btn ql-meal" data-act="qMeal" type="button">
          <span class="ql-ic">${ic('sprout', 24, 'var(--skyd)')}</span>
          <span class="ql-txt"><b>${en ? 'Meals · Water' : 'อาหาร · น้ำดื่ม'}</b><small>${esc(S.quickLog?.meal || (en ? 'Tap to select' : 'แตะเลือก'))}</small></span>
        </button>
      </div>
    </div>

    ${seated ? `<div class="grid2">
      <button class="btn go sm" data-go="plan">${ic('sprout', 24, 'var(--on-accent)')} ${en ? 'Seated Exercises' : 'ท่าบริหารท่านั่ง'}</button>
      <button class="btn blue sm" data-go="hobby">${ic('sparkle', 24, 'var(--color-teal-ink)')} ${en ? 'Seated Hobbies' : 'งานอดิเรกนั่งนิ่ง'}</button>
    </div>` : `<button class="btn go cta-walk" data-act="start">
      <span class="cta-ic">${ic('feet', 32, 'var(--on-accent)')}</span>
      <span class="cta-txt"><b>${done ? (en ? 'Walk More' : 'เดินเพิ่ม') : recWalk ? (en ? 'Start Recovery Walk' : 'เริ่มเดินฟื้นตัวเบาๆ') : (en ? 'Start Daily Walk' : 'เริ่มเดินทำภารกิจ')}</b><small>${recWalk ? (en ? 'Walk gently using the Talk Test' : 'เดินช้าได้ ใช้การพูดวัดความเหนื่อย (ไม่ต้องเร่ง 1.5 ก้าว/วิ)') : (en ? 'Walk continuously 3+ min to count' : 'เดินติดกันอย่างน้อย 3 นาทีจึงนับ')}</small></span>
      <span class="cta-arrow">${ic('arrow', 26, 'var(--on-accent)')}</span>
    </button>`}

    ${planCard()}
    ${dailyToolsCard()}
    <button class="card guides-banner" type="button" data-go="guides">
      <span class="gb-ic">${ic('play', 22, 'var(--on-accent)', 2.5)}</span>
      <span class="gb-txt"><b>${en ? '32-Exercise Library' : 'คลังท่าออกกำลังกาย 32 ท่า'}</b><span>${en ? '3D animated demos and step-by-step illustrated guides' : 'ดูคลิปแอนิเมชัน 3D ทำตาม และรูปภาพพร้อมคำบรรยายครบทุกท่า'}</span></span>
      ${ic('chev', 22, 'var(--god)')}
    </button>

    <div class="card section-card">
      <div class="sec-header"><h2 class="sec-title">${en ? 'Last 7 Days' : 'การเดิน 7 วันล่าสุด'}</h2>
        <div class="wk-summary"><span class="wk-num tnum">${en ? 'Total' : 'รวม'} <b>${week}</b>/${S.user.weeklyGoal} ${en ? 'min' : 'นาที'}</span><div class="bar sm" style="width:120px"><i style="width:${pctWeek}%"></i></div></div></div>
      ${weekChart(p, goal)}
    </div>

    <div class="card section-card">
      <div class="sec-header" style="margin-bottom:8px"><h2 class="sec-title">${en ? 'Recent Walks' : 'การเดินล่าสุด'}</h2><button class="link-btn" data-go="history">${en ? 'View all' : 'ดูทั้งหมด'} (${S.log.length}) ${ic('chev', 18)}</button></div>
      <div class="sess-list">${recent.map(sessRow).join('') || `<div class="sub" style="padding:14px 0">${en ? 'No walks yet' : 'ยังไม่มีการเดิน'}</div>`}</div>
    </div>
    <div class="sample">${isSample() ? (en ? 'Sample demonstration data · ' : 'ข้อมูลตัวอย่างสำหรับสาธิต · ') : ''}${en ? 'Kaoruamjai is not a medical device' : 'ก้าวรวมใจไม่ใช่เครื่องมือแพทย์'}</div>
  </section>`;
};

V.walk = () => {
  if (!walk) { location.hash = '#/step'; return ''; }
  const en = isEn();
  const goal = Math.max(1, S.user.dailyGoal) * 60, el = walkElapsed(), reached = el >= goal;
  const recWalk = !!walk.relaxed;
  const steps = walkSteps(el, recWalk);
  const lp = liveWalkPower(el, steps, !!walk.together);
  const lv = level(), st = stage();
  const use3d = is3dOn();
  speech = en
    ? `Walking ${Math.floor(el / 60)} min, ${nf(steps)} steps, buddy power ${nf(lp.pwr)}`
    : `กำลังเดิน ${Math.floor(el / 60)} นาที ${nf(steps)} ก้าว พลังตัวละคร ${nf(lp.pwr)} ความอึด ${nf(lp.sta)} ${recWalk ? 'โหมดเดินฟื้นตัว ไม่ต้องรีบ' : 'โหมดจำลอง'}`;
  return `<section class="view walk" style="gap:14px">
    <div class="top"><span class="pill pill-live"><i class="dot"></i> ${walk.paused ? (en ? 'Paused' : 'พักอยู่') : recWalk ? (en ? 'Recovery · Talk Test' : 'โหมดพักฟื้น · ผ่อนปรน Talk Test') : (en ? 'Sim Mode · Time-based steps' : 'โหมดจำลอง · ก้าวสร้างจากเวลา')}</span>
      <span class="row" style="gap:6px;font-size:.95rem">${ic('clip', 20, 'currentColor', 2)} ${S.settings.speed > 1 ? (en ? `Speed ×${S.settings.speed}` : `เร่งเวลา ×${S.settings.speed}`) : (en ? 'Real time' : 'เวลาจริง')}</span></div>
    <div style="text-align:center;margin-top:2px"><div class="timer" id="w-time">${mmss(el)}</div><div style="opacity:.92;font-size:1.05rem">${en ? `Min : Sec · Goal ${S.user.dailyGoal} min` : `นาที : วินาที · เป้าวันนี้ ${S.user.dailyGoal} นาที`}</div></div>
    <div class="wbar" aria-hidden="true"><i id="w-bar" style="width:${Math.min(100, (el / goal) * 100)}%"></i></div>
    <div class="walk-stage-3d" id="walk-stage">
      <div class="ws-top">
        <span class="ws-tag">${use3d ? `${ic('refresh', 15, 'currentColor', 2.4)} ${en ? '3D · Drag to orbit' : '3D · ลากหมุนดูได้'}` : (en ? '2D Mode' : 'โหมด 2D')}</span>
        <div class="ws-actions">
          <button class="ws-mode-btn" type="button" data-act="toggle3d" aria-pressed="${use3d}" aria-label="${use3d ? (en ? 'Switch to 2D buddy' : 'สลับเป็นตัวละคร 2 มิติ') : (en ? 'Switch to 3D buddy' : 'สลับเป็นตัวละคร 3 มิติ')}">${use3d ? (en ? 'Switch 2D' : 'สลับ 2D') : (en ? 'Switch 3D' : 'สลับ 3D')}</button>
          <span class="ws-lv tnum" aria-label="Lv.${lv}">Lv.${lv}</span>
        </div>
      </div>
      ${use3d ? `<div class="c3d-stage" data-char3d="walk" data-c3d-pose="walk" data-stage="${st.stage}" aria-label="${en ? '3D walking buddy' : 'ตัวละคร 3 มิติกำลังเดิน'}">
        <div class="c3d-fallback">
          <div style="position:absolute;left:40px;right:40px;bottom:18px;height:56px;border-radius:50%;background:color-mix(in oklch, var(--on-accent) 16%, transparent)"></div>
          <div class="char ${walk.paused ? 'm-breathe' : 'm-run'}" style="bottom:30px">${sprite(walk.paused ? 'greet' : 'run', 195)}</div>
        </div>
      </div>
      <button class="c3d-edge left" type="button" data-c3d="left" aria-label="${en ? 'Rotate view left' : 'หมุนมุมมองซ้าย'}">${ic('back', 18, 'currentColor', 2.6)}</button>
      <button class="c3d-edge right" type="button" data-c3d="right" aria-label="${en ? 'Rotate view right' : 'หมุนมุมมองขวา'}">${ic('chev', 18, 'currentColor', 2.6)}</button>`
      : `<div style="position:absolute;inset:0;pointer-events:none">
        <div style="position:absolute;left:56px;right:56px;bottom:84px;height:44px;border-radius:50%;background:color-mix(in oklch, var(--on-accent) 16%, transparent)"></div>
        <div class="char ${walk.paused ? 'm-breathe' : 'm-run'}" style="bottom:96px">${sprite(walk.paused ? 'greet' : 'run', 185)}</div>
      </div>`}
      <div class="walk-stat-card left" aria-live="polite">
        <div class="wsc-head">
          <div class="wsc-num-wrap"><b class="wsc-num tnum" id="w-sta-val">${nf(lp.sta)}</b><span class="wsc-gain tnum" id="w-sta-gain">+${nf(lp.staGain)}</span></div>
          <span class="wsc-ic">${ic('pulse', 18, 'var(--go)', 2.5)}</span>
        </div>
        <div class="wsc-lbl">${en ? 'Stamina (STA)' : 'ความอึด (STA)'}</div>
        <div class="wsc-bar" aria-hidden="true"><i id="w-sta-bar" style="width:${lp.staPct}%"></i></div>
      </div>
      <div class="walk-stat-card right" aria-live="polite">
        <div class="wsc-head">
          <div class="wsc-num-wrap"><b class="wsc-num tnum" id="w-pwr-val">${nf(lp.pwr)}</b><span class="wsc-gain tnum" id="w-pwr-gain">+${nf(lp.pwrGain)}</span></div>
          <span class="wsc-ic teal">${ic('shield', 18, 'var(--skyd)', 2.4)}</span>
        </div>
        <div class="wsc-lbl">${en ? 'Buddy Power' : 'พลังตัวละคร'}</div>
        <div class="wsc-bar teal" aria-hidden="true"><i id="w-pwr-bar" style="width:${lp.pwrPct}%"></i></div>
      </div>
    </div>
    <div class="grid2"><div class="glass"><div class="h tnum" id="w-steps" style="font-size:2.1rem;line-height:1.1">${nf(steps)}</div><div>${en ? 'Steps (sim)' : 'ก้าว (จำลอง)'}</div></div>
      <div class="glass"><div class="h tnum" id="w-cadence" style="font-size:2.1rem;line-height:1.1">${walk.paused ? '0' : recWalk ? '1.15' : '1.8'}</div><div>${recWalk ? (en ? 'Gentle pace' : 'เดินช้าสบายๆ') : (en ? 'Steps / sec' : 'ก้าวต่อวินาที')}</div></div></div>
    <div class="chip">${ic('shield', 26, 'var(--go)')}<span id="w-state">${reached ? (en ? '<b>Goal reached!</b> · Tap Finish Walk anytime' : '<b>ครบภารกิจแล้ว</b> · กดจบการเดินได้เลย') : recWalk ? (en ? '<b>Talk Test:</b> Speak full sentences without gasping' : '<b>Talk Test:</b> เดินแล้วพูดเป็นประโยคได้แต่ร้องเพลงไม่ได้ (ไม่ต้องเร่งความเร็ว)') : (en ? '<b>Verified on finish</b> · Cadence, consistency & clip signature' : '<b>ระบบจะตรวจเดินจริงตอนจบ</b> · จังหวะ ความสม่ำเสมอ และลายเซ็น')}</span></div>
    ${recWalk ? `<button class="chip" data-act="toggleTalk" style="text-align:left">${ic('smile', 28, walk.talkOk ? 'var(--go)' : 'var(--sunt)')}<span>${walk.talkOk ? (en ? '<b>Speaking comfortably</b> (tap if breathless)' : '<b>ตอนนี้พูดเป็นประโยคได้สบายๆ</b> (แตะเพื่อสลับถ้ารู้สึกหอบ)') : (en ? '<b>Feeling breathless</b> · Slow down or rest' : '<b>รู้สึกหอบ พูดไม่เป็นประโยค</b> · ควรชะลอหรือพักก่อนนะคะ')}</span></button>` : ''}
    <button class="chip" data-act="together" style="text-align:left">${avatar('ลุงชัย', 38, 'ลุงชัย')}<span>${walk.together ? (en ? '<b>Sim: Walking with Uncle Chai</b> · +40 power bonus' : '<b>จำลอง: เดินอยู่กับลุงชัย</b> · ได้โบนัสพลัง +40') : (en ? 'Tap to simulate: nearby club buddy clip' : 'แตะเพื่อจำลอง: ตัวหนีบของเพื่อนอยู่ใกล้กัน')}</span></button>
    <div class="grid2" style="grid-template-columns:1fr 1.6fr;margin-top:auto">
      <button class="btn walk-pause-btn" data-act="pause">${ic(walk.paused ? 'feet' : 'pause', 24, 'currentColor')} ${walk.paused ? (en ? 'Resume' : 'เดินต่อ') : (en ? 'Pause' : 'พัก')}</button>
      <button class="btn walk-finish-btn" data-act="finish">${en ? 'Finish Walk' : 'จบการเดิน'}</button>
    </div>
  </section>`;
};

V.done = () => {
  const r = S.lastResult;
  if (!r) { location.hash = '#/step'; return ''; }
  const en = isEn();
  const lv = level(), st = stage(), into = xpIntoLevel(S.user.xp);
  const all = [...r.checks, r.signature];
  const rows = all.map((c) => `<div class="check"><span class="${c.ok ? 'ok' : 'no'}">${ic(c.ok ? 'check' : 'x', 15, 'currentColor', 3)}</span><span><b>${esc(c.label)}</b> <span class="sub">(${esc(c.rule)})</span></span></div>`).join('');
  const stName = en ? (STAGE_EN[st.name] || st.name) : st.name;
  if (r.counted) {
    const [pose, motion] = pendingCelebrate || CELEB[0];
    const left = Math.max(0, S.user.dailyGoal - tMin());
    speech = en
      ? `${r.xpGain ? 'Mission complete!' : 'Walk saved'} ${Math.round(r.durationSec / 60)} min, ${nf(r.steps)} steps`
      : `${r.xpGain ? 'ภารกิจสำเร็จ' : 'บันทึกการเดินแล้ว'} เดิน ${Math.round(r.durationSec / 60)} นาที ${nf(r.steps)} ก้าว ${r.xpGain ? `ได้ ${r.xpGain} แต้ม` : ''} วันนี้รู้สึกอย่างไร`;
    return `<section class="view" id="done">
      <div class="card" style="text-align:center;background:linear-gradient(135deg,var(--leafs),var(--card))">
        <span class="tag t-ok" style="margin-bottom:6px">${ic('check', 14, 'currentColor', 3)} ${r.relaxed ? (en ? 'Recovery Walk Verified' : 'ผ่านเกณฑ์เดินฟื้นตัว (Talk Test)') : (en ? 'Real Walk Verified' : 'ผ่านเกณฑ์เดินจริง')}${r.sim ? (en ? ' (Sim)' : ' (จำลอง)') : ''}</span>
        <h1 class="h" style="font-size:1.95rem;margin:0;color:var(--god)">${r.xpGain ? (en ? 'Daily Mission Complete!' : 'ภารกิจวันนี้สำเร็จ') : (en ? 'Walk Logged!' : 'บันทึกการเดินแล้ว')}</h1>
        <div class="sub" style="font-size:1.05rem;margin-top:4px">${en ? 'Total' : 'เดินรวม'} ${fmtMin(r.durationSec)} · <b>${nf(r.steps)} ${en ? 'steps' : 'ก้าว'}</b>${r.together ? (en ? ' · With Uncle Chai' : ' · เดินกับลุงชัย') : ''}</div>
      </div>
      ${r.talkWarn ? `<div class="note warn">${en ? 'You felt breathless during this session. Next time slow down and rest more often.' : 'รอบนี้รู้สึกหอบจนพูดไม่เป็นประโยค ครั้งหน้าลองเดินให้ช้าลงอีกนิดและพักบ่อยขึ้นนะคะ'}</div>` : ''}
      ${heroCard(pose, motion, lv, st, into, r.levelUp ? (r.stageUp ? (en ? `Evolved to "${stName}"` : `โตขึ้นเป็น "${st.name}"`) : (en ? `Level Up! Lv.${lv}` : `เลเวลอัป เลเวล ${lv}`)) : (r.xpGain ? `+${r.xpGain} XP` : S.today.done ? (en ? 'Bonus walk!' : 'เดินเพิ่ม เก่งมาก') : (en ? `${left} min to goal` : `อีก ${left} นาทีครบภารกิจ`)))}
      <div class="card"><div class="row" style="gap:8px;margin-bottom:6px">${ic('shield', 24, 'var(--go)')}<b class="h" style="font-size:1.15rem">${en ? `${all.length} Verification Checks` : `ผลตรวจ ${all.length} ข้อ`}</b></div>${rows}</div>
      <div class="card"><div class="h" style="font-size:1.15rem;margin-bottom:4px">${en ? 'How did you feel?' : 'หลังเดินรู้สึกอย่างไร'}</div>
        <div class="sub" style="font-size:.95rem;margin-bottom:10px">${en ? 'If tired twice in a row, your daily target adjusts down gently (min 5 min).' : 'ถ้าเหนื่อย 2 ครั้งติด ระบบจะลดเวลาภารกิจให้เอง (ไม่ต่ำกว่า 5 นาที)'}</div>
        <div class="grid3">${['fun', 'neutral', 'tired'].map((f) => `<button class="feel" data-feel="${f}" aria-pressed="${r.feeling === f}">${face(f)}<b>${(en ? FEEL_SHORT_EN : FEEL_SHORT)[f]}</b></button>`).join('')}</div></div>
      <button class="btn go" data-act="share">${ic('team', 26, 'var(--on-accent)')} ${en ? 'Share with Club' : 'ให้เพื่อนในก๊วนเห็น'}</button>
      <div class="grid2"><button class="btn ghost sm" data-go="me">${ic('sprout', 22, 'var(--sunt)')} ${en ? 'View Buddy' : 'ดูตัวละคร'}</button><button class="btn ghost sm" data-go="step">${en ? 'Back to Steps' : 'กลับหน้าแรก'}</button></div>
    </section>`;
  }
  const kind = r.gaitOk ? 'data' : r.reason === 'short' ? 'short' : 'shake';
  const msg = {
    short: [en ? 'Not counted yet: walk was too short' : 'ครั้งนี้ยังไม่นับ เวลาเดินยังน้อยกว่าเกณฑ์', r.relaxed ? (en ? 'Walk at least 1 minute in recovery mode' : 'เดินต่ออีกนิด อย่างน้อย 1 นาทีในโหมดฟื้นตัว') : (en ? 'Walk continuously at least 3 minutes' : 'เดินต่ออีกนิด ต้องเดินติดกันอย่างน้อย 3 นาที'), en ? 'Almost there!' : 'อีกนิดเดียว สู้ๆ', 'think', 'm-breathe'],
    shake: [en ? 'Not counted: motion looked like shaking' : 'ครั้งนี้ไม่นับ เพราะสัญญาณไม่ใช่การเดิน', en ? 'Rhythm matched hand shaking, not walking steps' : 'จังหวะคล้ายการเขย่าด้วยมือ ไม่ใช่การก้าวเดิน', en ? 'Shaking does not count' : 'เขย่ามือไม่นับนะ', 'angry', 'm-shake'],
    data: [en ? 'Not counted: verification failed' : 'ครั้งนี้ไม่นับ เพราะข้อมูลไม่ผ่านการตรวจ', en ? 'Duplicate or overlapping session timestamp' : 'ข้อมูลไม่ผ่านการตรวจ เช่น ส่งซ้ำ หรือเวลาทับกับครั้งก่อน', en ? 'Check failed' : 'ข้อมูลไม่ผ่านการตรวจ', 'think', 'm-breathe'],
  }[kind];
  speech = msg[0];
  return `<section class="view">
    <div class="card" style="text-align:center;background:var(--roses);border-color:var(--rose)">
      <span class="tag t-no" style="margin-bottom:6px">${ic('x', 14, 'currentColor', 3)} ${en ? 'Not Counted' : 'ไม่ผ่านเกณฑ์'}${r.sim ? (en ? ' (Sim)' : ' (จำลอง)') : ''}</span>
      <h1 class="h" style="font-size:1.75rem;margin:0;color:var(--rosed)">${en ? 'Not Counted This Time' : 'ครั้งนี้ยังไม่นับ'}</h1>
      <div class="sub" style="margin-top:4px;color:var(--rosed)">${msg[1]}</div>
    </div>
    <div class="hero st${stage().stage}"><div class="sunb"></div><div class="hill"></div><div class="hill b"></div>
      <div class="hero-top"><div class="bubble">${msg[2]}</div></div><div class="ped"></div><div class="char ${msg[4]}">${sprite(msg[3], 220)}</div></div>
    <div class="card"><b class="h" style="font-size:1.15rem">${en ? 'Check Results' : 'ผลตรวจ'}</b>${rows}</div>
    <div class="note" style="background:var(--suns);color:var(--sunt)">${en ? 'Only real continuous walking counts, keeping clubs fair.' : 'ระบบนับเฉพาะการเดินจริง เพื่อให้ยุติธรรมกับทุกก๊วน'}</div>
    <button class="btn go" data-act="start">${ic('feet', 28, 'var(--on-accent)')} ${en ? 'Try Walking Again' : 'ลองเดินอีกครั้ง'}</button>
    <button class="btn ghost sm" data-go="step">${en ? 'Back to Steps' : 'กลับหน้าแรก'}</button>
  </section>`;
};

V.history = () => {
  const en = isEn();
  const p = perDay(), keys = new Set(weekKeys());
  const wk = S.log.filter((s) => keys.has(s.day)), counted = wk.filter((s) => s.counted);
  const mins = counted.reduce((t, s) => t + s.minutes, 0), steps = counted.reduce((t, s) => t + s.steps, 0), rejected = wk.length - counted.length;
  speech = en
    ? `7-day walk history: ${counted.length} verified walks, ${mins} minutes, ${nf(steps)} steps`
    : `ประวัติการเดิน 7 วัน นับ ${counted.length} ครั้ง รวม ${mins} นาที ${nf(steps)} ก้าว ไม่นับ ${rejected} ครั้ง`;
  const stat = (v, t) => `<div class="card" style="text-align:center;padding:14px 8px"><div class="h tnum" style="font-size:1.65rem;line-height:1.15;color:var(--god)">${v}</div><div style="font-weight:700;font-size:.95rem;margin-top:2px">${t}</div></div>`;
  return `<section class="view">
    ${sampleBar()}
    <div class="top">${back('step')}<div style="flex:1;min-width:0"><h1 class="h title">${en ? 'Walk History' : 'ประวัติการเดิน'}</h1></div>${tools()}</div>
    <div class="grid3">${stat(counted.length, en ? 'Verified' : 'ครั้งที่นับ')}${stat(mins, en ? 'Minutes' : 'นาที')}${stat(nf(steps), en ? 'Steps' : 'ก้าว')}</div>
    <div class="card section-card"><div class="sec-header"><h2 class="sec-title">${en ? 'Last 7 Days' : '7 วันล่าสุด'}</h2></div>${weekChart(p, S.user.dailyGoal)}</div>
    ${rejected ? `<div class="note row" style="background:var(--roses);color:var(--rosed);border:1px solid var(--rose)">${ic('shield', 24, 'var(--rosed)')}<span>${en ? `<b>${rejected} sessions</b> not counted in the past 7 days` : `ไม่นับ <b>${rejected} ครั้ง</b> ใน 7 วัน เพราะเขย่ามือหรือเดินสั้นกว่าเกณฑ์`}</span></div>` : ''}
    <div class="card section-card"><div class="sec-header" style="margin-bottom:6px"><h2 class="sec-title">${en ? `All ${S.log.length} Sessions` : `ทั้งหมด ${S.log.length} รายการ`}</h2></div>
      <div class="sess-list">${S.log.slice().reverse().map(sessRow).join('') || `<div class="sub">${en ? 'No walks logged yet' : 'ยังไม่มีการเดิน'}</div>`}</div></div>
    <div class="sample">${en ? 'Stores steps, duration & mood only · No GPS tracking' : 'เก็บเฉพาะจำนวนก้าว เวลา และความรู้สึก · ไม่เก็บพิกัด GPS'}</div>
  </section>`;
};

V.device = () => V.step();

/* ================================================================ ส่วนที่ 2 · ตัวละคร (สุขภาพใจ) */
V.me = () => {
  const en = isEn();
  const lv = level(), st = stage(), into = xpIntoLevel(S.user.xp), p = perDay();
  const wk = p.reduce((t, d) => t + d.minutes, 0), recentFeel = S.feelings.slice(-7);
  const fun = S.feelings.slice(-5).filter((f) => f === 'fun').length;
  const unlocked = POSES.filter((x) => x.level <= lv);
  const b = badges({ log: S.log, perDay: p, togetherCount: S.togetherCount, feelings: S.feelings, level: lv, stage: st.stage });
  const pv = posePreview && POSES.find((x) => x.id === posePreview);
  const frozen = !!(S.progress.freeze || S.progress.waitingClearance);
  const pose = pv ? pv.id : frozen ? 'sleep' : S.today.done ? 'happy' : 'main', motion = pv ? pv.motion : 'm-breathe';
  const stName = en ? (STAGE_EN[st.name] || st.name) : st.name;
  speech = en
    ? `${S.user.name}'s buddy, level ${lv} ${stName}, ${unlocked.length} poses unlocked`
    : `ตัวละครของ${S.user.name} เลเวล ${lv} ขั้น ${st.name} ปลดล็อก ${unlocked.length} ท่า ได้เหรียญ ${b.filter((x) => x.got).length} เหรียญ`;
  const stat = (icon, a, c2, w, c) => `<div class="pillar-row"><div class="row" style="justify-content:space-between;font-size:.98rem;gap:8px"><span class="row" style="gap:8px">${ic(icon, 20, c)}<b>${a}</b></span><span class="sub" style="font-weight:700">${c2}</span></div><div class="bar" style="margin-top:6px"><i style="width:${Math.min(100, w)}%;background:${c}"></i></div></div>`;
  return `<section class="view">
    ${sampleBar()}
    <div class="top"><div class="col" style="gap:2px;min-width:0"><h1 class="h title">${en ? `${esc(S.user.name)}'s Buddy` : `ตัวละครของ${esc(S.user.name)}`}</h1></div>${tools()}</div>
    ${heroCard(pose, motion, lv, st, into, pv ? (en ? (POSE_EN[pv.id] || pv.name) : `ท่า${pv.name}`) : frozen ? (en ? 'Rest well & recover soon!' : 'พักผ่อนให้หายไวๆ นะ') : (en ? 'Tap me!' : 'แตะที่ตัวฉันสิ'), true)}
    ${charPanel()}
    ${moodCard()}
    ${hobbyPromoCard()}
    ${brainPromoCard()}
    <div class="card col" style="gap:14px">
      <div class="sec-header" style="margin-bottom:0"><h2 class="sec-title">${en ? 'This Week' : 'สัปดาห์นี้'}</h2></div>
      ${stat('feet', en ? 'Walking' : 'เดิน', `${wk}/${S.user.weeklyGoal} ${en ? 'min' : 'นาที'}`, (wk / Math.max(1, S.user.weeklyGoal)) * 100, 'var(--leaf)')}
      ${stat('smile', en ? 'Felt Refreshed' : 'รู้สึกสนุก', en ? `${fun}/5 recent walks` : `${fun}/5 ครั้งล่าสุด`, fun * 20, 'var(--sun)')}
      ${stat('team', en ? 'Walked Together' : 'เดินกับเพื่อน', `${S.togetherCount} ${en ? 'times' : 'ครั้ง'}`, S.togetherCount * 25, 'var(--sky)')}
    </div>
    ${!isSeatedOnlyMode() ? `<button class="btn go" data-act="start">${ic('feet', 28, 'var(--on-accent)')} ${en ? 'Walk to Grow Your Buddy' : 'ไปเดินให้ตัวละครโต'}</button>` : ''}
    ${recentFeel.length ? `<div class="card section-card"><div class="sec-header"><h2 class="sec-title">${en ? 'Post-Walk Feelings' : 'ความรู้สึกหลังเดิน'}</h2><span class="sub" style="font-size:.95rem">${en ? `Last ${recentFeel.length}` : `${recentFeel.length} ครั้งล่าสุด`}</span></div>
      <div class="moods">${recentFeel.map((f) => `<div class="mood-item">${face(f, 40)}<b>${(en ? FEEL_SHORT_EN : FEEL_SHORT)[f]}</b></div>`).join('')}</div></div>` : ''}
    <div class="card section-card">
      <div class="sec-header"><h2 class="sec-title">${en ? '5 Growth Stages' : 'เส้นทางการเติบโต 5 ขั้น'}</h2><span class="tag" style="background:var(--suns);color:var(--sunt)">${en ? `Stage ${st.stage}/5` : `ขั้น ${st.stage}/5`}</span></div>
      <div class="stages-track">${STAGES.map((s) => {
        const lock = s.stage > st.stage, cur = s.stage === st.stage;
        const shortTh = ({ 'นักเดินหน้าใหม่': 'หน้าใหม่', 'นักเดินประจำ': 'ประจำ', 'ตำนานแห่งก๊วน': 'ตำนาน' })[s.name] || s.name;
        const nm = en ? (STAGE_EN[s.name] || s.name) : shortTh;
        return `<div class="stage-node ${cur ? 'current' : ''} ${lock ? 'locked' : ''}"><div class="sn-art">${sprite(s.stage === 5 ? 'main' : 'greet', 78 * SCALE[s.stage], lock ? 'filter:grayscale(1) opacity(.38)' : '')}</div>
          <div class="sn-name">${nm}</div><div class="sn-lv">Lv.${s.fromLevel}</div></div>`;
      }).join('')}</div>
    </div>
    <div class="card section-card">
      <div class="sec-header"><h2 class="sec-title">${en ? 'Buddy Poses' : 'ท่าทางของตัวละคร'}</h2><span class="sub" style="font-size:.95rem">${en ? 'Unlocked' : 'ปลดล็อก'} ${unlocked.length}/${POSES.length}</span></div>
      <div class="poses">${POSES.map((x) => {
        const lock = x.level > lv;
        const pName = en ? (POSE_EN[x.id] || x.name) : x.name;
        return `<button class="pose ${lock ? 'lock' : ''}" data-pose="${x.id}" aria-pressed="${posePreview === x.id}" ${lock ? `aria-label="${pName} Lv.${x.level}"` : ''}><span class="pi">${sprite(x.id, 62)}</span>${lock ? `<span class="row" style="gap:3px">${ic('lock', 14, 'currentColor', 2.4)}Lv.${x.level}</span>` : `<span>${pName}</span>`}</button>`;
      }).join('')}</div>
    </div>
    <div class="card section-card">
      <div class="sec-header"><h2 class="sec-title">${en ? 'Achievement Badges' : 'เหรียญความสำเร็จ'}</h2><span class="sub" style="font-size:.95rem">${b.filter((x) => x.got).length}/${b.length}</span></div>
      <div class="badges">${b.map((x) => {
        const be = BADGE_EN[x.id];
        const bName = en && be ? be[0] : x.name;
        const bHow = en && be ? be[1] : x.how;
        return `<div class="bdg ${x.got ? 'got' : 'lock'}"><span class="ico">${ic(x.got ? x.icon : 'lock', 24, 'currentColor', 2.2)}</span><div><b>${bName}</b><span>${x.got ? (en ? 'Earned' : 'ได้แล้ว') : `${bHow}${x.prog ? ` · ${x.prog}` : ''}`}</span></div></div>`;
      }).join('')}</div>
    </div>
  </section>`;
};

/* ================================================================ ส่วนที่ 3 · ก๊วน (สุขภาพสังคม + เกราะคะแนนคนพักฟื้น) */
V.team = () => {
  const en = isEn();
  const teams = allTeams(), rank = teams.findIndex((t) => t.mine) + 1, mine = teams.find((t) => t.mine);
  const hasScore = mine.score !== null;
  const otherWithScore = teams.filter((t) => !t.mine && t.score !== null);
  const gap = !hasScore || !otherWithScore.length ? 0 : (rank === 1 ? mine.score - otherWithScore[0].score : teams[0].score - mine.score);
  const notYet = S.team.members.filter((m) => !m.today && !m.me && !m.frozen);
  const walked = S.team.members.filter((m) => m.today && !m.frozen);
  const frozenCount = S.team.members.filter((m) => m.frozen).length;
  const mt = S.team.meetup;
  speech = hasScore
    ? (en ? `${S.team.name}, ${S.team.members.length} members, score ${Math.round(mine.score)}, rank ${rank}` : `${S.team.name} ${S.team.members.length} คน คะแนน ${Math.round(mine.score)} อันดับ ${rank} ของตำบล วันนี้เดินแล้ว ${walked.length} คน`)
    : (en ? `${S.team.name} is resting` : `${S.team.name} สมาชิกทุกคนกำลังพักผ่อน`);

  return `<section class="view">
    ${sampleBar()}
    <div class="top"><div class="col" style="gap:2px;min-width:0"><h1 class="h title">${esc(S.team.name)}</h1><div class="sub">${S.team.members.length} ${en ? 'members' : 'คน'}${hasScore ? (en ? ` · Rank #${rank}` : ` · อันดับ ${rank} ของตำบล`) : (en ? ' · Resting' : ' · กำลังพักผ่อน')} · ${en ? `${walked.length} walked today` : `วันนี้เดินแล้ว ${walked.length} คน`}${frozenCount ? (en ? ` · ${frozenCount} recovering` : ` · พักฟื้น ${frozenCount} คน`) : ''}</div></div>${tools()}</div>
    <div class="scene"><div class="path"></div><div class="sun-orb"></div>
      <div class="row">${S.team.members.slice(0, 6).map((m) => {
        const avId = avatarIdFor(m.name, m.me);
        const stCls = m.frozen ? 'is-frozen' : m.today ? 'is-walked' : '';
        return `<div class="member"><span class="member-av ${stCls}"><img src="assets/avatars/${avId}.png" alt="${esc(m.name)}" width="72" height="72"></span>${m.frozen ? `<span class="badge" style="background:var(--sky)">${ic('heart', 13, 'var(--color-teal-ink)', 3)}</span>` : m.today ? `<span class="badge">${ic('check', 13, 'var(--on-accent)', 3.4)}</span>` : ''}<div class="nm">${esc(m.name)}</div><div class="nm-sub" style="${m.frozen ? 'color:var(--skyd)' : ''}">${m.frozen ? (en ? 'Resting' : 'พักฟื้น') : m.today ? (en ? 'Walked' : 'เดินแล้ว') : (en ? 'Waiting' : 'รอเดิน')}</div></div>`;
      }).join('')}</div></div>
    <button class="card row" data-go="league" style="width:100%;text-align:left;gap:16px;background:linear-gradient(135deg,var(--skys),var(--card));border:1.5px solid var(--sky)">
      ${ring(hasScore ? mine.score / 100 : 0, 96, 10, 'blue', `<span class="h tnum" style="font-size:${hasScore ? '1.55rem' : '1rem'};color:var(--skyd)">${hasScore ? Math.round(mine.score) : (en ? 'Rest' : 'พักผ่อน')}</span><span class="sub" style="font-size:.9rem">${hasScore ? (en ? 'pts' : 'คะแนน') : (en ? 'Club' : 'ทั้งก๊วน')}</span>`)}
      <span style="flex:1;line-height:1.45;min-width:0"><b class="h" style="font-size:1.2rem;font-weight:700">${hasScore ? (en ? `District Rank #${rank}` : `อันดับ ${rank} ของตำบล`) : (en ? 'Club Resting' : 'ก๊วนกำลังพักผ่อน')}</b><br>
        <span class="sub">${hasScore && otherWithScore.length ? (en ? `Last 7 days · ${rank === 1 ? `Leading ${esc(otherWithScore[0].name)} by ${Math.round(gap)}` : `${Math.round(gap)} pts behind #1`}` : `7 วันล่าสุด · ${rank === 1 ? `นำ${esc(otherWithScore[0].name)} ${Math.round(gap)} คะแนน` : `ตามอันดับ 1 อยู่ ${Math.round(gap)} คะแนน`}`) : (en ? 'Recovering members are excluded so club scores stay fair' : 'สมาชิกที่พักฟื้นถูกยกเว้นจากตัวหาร ไม่ทำให้คะแนนก๊วนตก')}</span></span>
      <span class="db-link" style="color:var(--skyd)">${ic('chev', 22)}</span>
    </button>
    ${frozenCount ? `<div class="note row" style="background:var(--skys);color:var(--skyd);border:1px solid var(--sky)">${ic('shield', 22, 'var(--skyd)')}<span>${en ? `Recovering members (${frozenCount}) are excluded from the score denominator and can still cheer friends on.` : `สมาชิกที่พักฟื้น (${frozenCount} คน) ได้รับการยกเว้นจากตัวหารคะแนนก๊วน และยังส่งเสียงชมให้เพื่อนได้ตามปกติค่ะ`}</span></div>` : ''}
    ${mt ? `<div class="note row" style="background:var(--skys);color:var(--skyd);border:1px solid var(--sky)">${ic('clock', 26, 'var(--skyd)')}<span><b>${en ? 'Tomorrow Meetup' : 'นัดเดินพรุ่งนี้'} ${esc(mt)}</b><br>${en ? '(Prototype) Saved locally on this device' : '(ต้นแบบ) บันทึกในเครื่องนี้ · ระบบจริงจะแจ้งทุกคนในก๊วน'}</span></div>` : ''}
    <div class="note row" style="background:var(--suns);border:1px solid var(--color-warm-border)"><span class="stack">${walked.slice(0, 3).map((m) => avatar(m.name, 40, m.name, m.me)).join('')}</span>
      <span style="line-height:1.45"><b>${en ? `Walked together ${S.team.togetherMin} min this morning` : `เช้านี้เดินด้วยกัน ${S.team.togetherMin} นาที`}</b><br><span style="color:var(--sunt)">${en ? 'Walk-together bonus earned' : 'ได้โบนัสเดินด้วยกัน'}</span></span></div>
    <button class="btn go" data-act="meet">${ic('clock', 26, 'var(--on-accent)')} ${mt ? (en ? 'Change Meetup Time' : 'เปลี่ยนเวลานัดเดิน') : (en ? 'Schedule Tomorrow Walk' : 'นัดเพื่อนเดินพรุ่งนี้')}</button>
    <div class="grid2">
      <button class="btn ghost sm" data-act="cheer">${ic('star', 22, 'var(--sunt)')} ${en ? 'Send Cheer' : 'ส่งเสียงชม'}</button>
      <button class="btn ghost sm" data-act="nudge" ${notYet.length ? '' : 'disabled'}>${ic('team', 22, 'var(--skyd)')} ${notYet.length ? (en ? `Invite ${esc(notYet[notYet.length - 1].name)}` : `ชวน${esc(notYet[notYet.length - 1].name)}`) : (en ? 'All walked today!' : 'เดินครบทุกคนแล้ว')}</button>
    </div>
    <div class="card section-card">
      <div class="sec-header" style="margin-bottom:6px"><h2 class="sec-title">${en ? 'Club Activity' : 'ความเคลื่อนไหวในก๊วน'}</h2></div>
      <div>${S.team.feed.slice(0, 5).map((f) => `<div class="feed">${avatar(f.who, 42, f.who, f.who === S.user.name)}<div style="flex:1;min-width:0"><b>${esc(f.who)}</b> <span>${esc(f.text)}</span></div><span class="tm">${esc(f.time)}${en ? '' : ' น.'}</span></div>`).join('')}</div>
    </div>
    <div class="grid2">
      <button class="card col" data-go="invite" style="text-align:left;gap:6px">${ic('team', 28, 'var(--skyd)')}<b class="h" style="font-weight:700">${en ? 'Invite Neighbor' : 'ชวนเพื่อนบ้าน'}</b><span class="sub" style="font-size:.95rem">${en ? 'Scan QR when meeting' : 'สแกนคิวอาร์ตอนเจอกัน'}</span></button>
      <button class="card col" data-go="family" style="text-align:left;gap:6px">${ic('heart', 28, 'var(--rosed)')}<b class="h" style="font-weight:700">${en ? 'Family View' : 'มุมลูกหลาน'}</b><span class="sub" style="font-size:.95rem">${S.requests.length ? (en ? `${S.requests.length} join requests` : `คำขอเข้าก๊วน ${S.requests.length} รายการ`) : (en ? 'View progress' : 'ดูความคืบหน้า')}</span></button>
    </div>
    <div class="sample">${en ? 'Club data is sample demo data (no accounts yet)' : 'ข้อมูลก๊วนเป็นตัวอย่าง (ต้นแบบยังไม่มีบัญชีผู้ใช้)'}</div>
  </section>`;
};

V.league = () => {
  const en = isEn();
  const teams = allTeams(), scored = teams.filter((t) => t.score !== null), top = scored.slice(0, 3), mine = teams.find((t) => t.mine);
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const teamAv = { baansuan: 'daeng', watmai: 'chai', talat: 'boon', rimkhlong: 'ngam' };
  speech = top[0]
    ? (en ? `District league, rank 1 ${top[0].name} ${Math.round(top[0].score)} points` : `ลีกตำบล อันดับ 1 ${top[0].name} ${Math.round(top[0].score)} คะแนน`)
    : (en ? 'District league' : 'ลีกตำบล');
  return `<section class="view">
    ${sampleBar()}
    <div class="top">${back('team')}<div style="flex:1;min-width:0"><h1 class="h title">${en ? 'District League' : 'ลีกตำบล'}</h1><div class="sub">${en ? 'Last 7 days · Updated every morning' : 'คะแนน 7 วันล่าสุด · อัปเดตทุกเช้า'}</div></div></div>
    <div class="card" style="padding-top:20px">
      <div class="podium">${order.map((t) => {
        const i = scored.indexOf(t), h = [150, 118, 96][i];
        const av = teamAv[t.id] || 'daeng';
        return `<div class="pc">${avatar(av, i === 0 ? 64 : 54, t.name)}<div class="h" style="font-size:.98rem;text-align:center;margin:6px 0">${esc(t.name)}</div>
          <div class="blk p${i} ${t.mine ? 'is-mine' : ''}" style="height:${h}px"><span class="blk-score tnum">${Math.round(t.score)}</span><span class="blk-rank">${en ? `#${i + 1}` : `อันดับ ${i + 1}`}</span></div></div>`;
      }).join('')}</div>
      <div style="border-top:1px solid var(--line);padding-top:10px;margin-top:8px">${scored.slice(3).map((t, i) => `<div class="row" style="justify-content:space-between;padding:6px 4px"><span><b>${en ? `#${i + 4}` : `อันดับ ${i + 4}`}</b> · ${esc(t.name)}</span><b class="h tnum">${Math.round(t.score)}</b></div>`).join('')}${teams.filter((t) => t.score === null).map((t) => `<div class="row" style="justify-content:space-between;padding:6px 4px"><span><b>${en ? 'Resting' : 'พักผ่อน'}</b> · ${esc(t.name)}</span><span class="sub">${en ? 'Temporarily paused' : 'งดคิดคะแนนชั่วคราว'}</span></div>`).join('')}</div>
    </div>
    <div class="card"><div class="row" style="gap:8px">${ic('scale', 22, 'var(--skyd)')}<b class="h" style="font-size:1.15rem">${en ? 'Fair Scoring: Recovery Never Penalizes Your Club' : 'คะแนนยุติธรรม คนเดินช้าและคนพักฟื้นไม่ถ่วงก๊วน'}</b></div>
      <p class="sub" style="font-size:.98rem;margin:6px 0 10px">${en ? 'Everyone gets 100 pts for meeting their personal goal · Recovering members are excluded from the divisor' : 'แต่ละคนมีเป้าของตัวเอง เดินครบเป้าได้ 100 เท่ากัน · สมาชิกที่อยู่ในโหมดพักฟื้นจะถูกยกเว้นจากตัวหารชั่วคราว'}</p>
      ${mine.members.map((m) => {
        if (m.frozen) return `<div class="lrow">${avatar(m.name, 28, m.name, m.me)}<span style="min-width:64px;font-weight:700">${esc(m.name)}</span><span class="tag" style="background:var(--skys);color:var(--skyd);flex:1;justify-content:center">${en ? 'Recovering · Exempt' : 'กำลังพักฟื้น · ยกเว้นจากตัวหาร'}</span></div>`;
        const sc = memberScore(m.minutes, m.goal);
        return `<div class="lrow">${avatar(m.name, 28, m.name, m.me)}<span style="min-width:64px;font-weight:700">${esc(m.name)}</span><span class="sub tnum" style="min-width:64px">${m.minutes}/${m.goal}</span><div class="bar"><i style="width:${sc}%;background:var(--sky)"></i></div><b class="tnum" style="min-width:42px;text-align:right">${sc.toFixed(sc % 1 ? 1 : 0)}</b></div>`;
      }).join('')}
      <div class="row" style="justify-content:space-between;border-top:1px solid var(--line);margin-top:10px;padding-top:10px"><b>${en ? 'Active Members Average' : 'เฉลี่ยสมาชิกที่ไม่ได้พักฟื้น'}</b><b class="h tnum" style="color:var(--skyd);font-size:1.2rem">${mine.score === null ? (en ? 'Club resting' : 'ก๊วนกำลังพักผ่อน') : `${mine.score.toFixed(1)} ≈ ${Math.round(mine.score)}`}</b></div>
    </div>
    <div class="sample">${en ? 'All club leaderboard data is sample data' : 'ข้อมูลก๊วนทั้งหมดเป็นข้อมูลตัวอย่าง'}</div>
  </section>`;
};

function pseudoQr(seed) {
  let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const n = 25; let cells = '';
  const fin = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="var(--color-pill-primary)"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if ((x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9)) continue;
    if (rnd() < 0.48) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  return `<svg width="190" height="190" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="QR demo"><rect width="${n}" height="${n}" fill="var(--color-pill-primary)"/><g fill="var(--color-pill-primary-ink)">${cells}${fin(0, 0)}${fin(n - 7, 0)}${fin(0, n - 7)}</g></svg>`;
}

V.invite = () => {
  const en = isEn();
  speech = en ? 'Invite neighbors to join your club via QR code' : 'ชวนเพื่อนเข้าก๊วน ให้เพื่อนสแกนคิวอาร์ตอนเจอกัน คิวอาร์นี้เป็นตัวอย่าง';
  return `<section class="view">
    ${sampleBar()}
    <div class="top">${back('team')}<div style="flex:1;min-width:0"><h1 class="h title">${en ? 'Invite Neighbors' : 'ชวนเพื่อนบ้าน'}</h1></div>${tools()}</div>
    <div class="card" style="display:flex;flex-direction:column;align-items:center;gap:8px;padding:22px 16px">
      <div style="padding:12px;border-radius:20px;box-shadow:0 0 0 2px var(--skys) inset;background:var(--color-pill-primary)">${inviteLeft > 0 ? pseudoQr(7 + Math.floor(Date.now() / 600000)) : `<div style="width:190px;height:190px;display:flex;align-items:center;justify-content:center;color:var(--color-pill-primary-ink)">${en ? 'Expired' : 'หมดอายุแล้ว'}</div>`}</div>
      <div class="sample">${en ? '(Prototype) Demo QR code only' : '(ต้นแบบ) คิวอาร์ตัวอย่าง ยังสแกนจริงไม่ได้'}</div>
      <div class="h" style="font-size:1.25rem;text-align:center">${en ? 'Scan in person when meeting up' : 'ให้เพื่อนสแกนตอนเจอกัน'}</div>
      ${inviteLeft > 0 ? `<span class="pill" style="background:var(--suns);color:var(--sunt)">${ic('clock', 18, 'var(--sunt)')} ${en ? 'Expires in' : 'หมดอายุใน'} <span id="inv-left" class="tnum">${mmss(inviteLeft)}</span></span>` : `<button class="btn go sm" data-act="newqr">${en ? 'Generate New QR' : 'สร้างคิวอาร์ใหม่'}</button>`}
    </div>
    <button class="btn ghost sm" data-act="line" style="justify-content:flex-start;text-align:left"><span style="width:38px;height:38px;border-radius:12px;background:var(--go);color:var(--on-accent);display:flex;align-items:center;justify-content:center;flex:none">${ic('chat', 20, 'currentColor')}</span> ${en ? 'Ask family to send invite via LINE' : 'ให้ลูกหลานส่งลิงก์เชิญทาง LINE'}</button>
    <button class="btn ghost sm" data-act="nophone" style="justify-content:flex-start;text-align:left"><span style="width:38px;height:38px;border-radius:12px;background:var(--leafs);color:var(--go);display:flex;align-items:center;justify-content:center;flex:none">${ic('clip', 20, 'currentColor')}</span> ${en ? 'No smartphone? Step clip works standalone' : 'เพื่อนไม่มีมือถือ ใช้ตัวหนีบอย่างเดียว'}</button>
    <div class="note" style="background:var(--skys);color:var(--skyd)"><div class="row" style="gap:8px;margin-bottom:4px">${ic('shield', 24, 'var(--skyd)')}<b class="h" style="font-size:1.1rem">${en ? 'Why clubs are safer than open chat' : 'ทำไมก๊วนปลอดภัยกว่าแชตทั่วไป'}</b></div>
      ${(en
        ? [['search', 'Unsearchable by strangers'], ['star', 'Preset encouraging cheers only'], ['nolink', 'No external links or money transfers'], ['heart', 'Family or VHV approves new members'], ['team', 'Small trusted clubs of up to 8']]
        : [['search', 'คนแปลกหน้าค้นหาก๊วนไม่เจอ'], ['star', 'ส่งได้เฉพาะเสียงชมที่ตั้งไว้'], ['nolink', 'ไม่มีลิงก์ ไม่มีการโอนเงิน'], ['heart', 'ลูกหลานหรือ อสม. อนุมัติสมาชิกใหม่'], ['team', 'ก๊วนละไม่เกิน 8 คน']]
      ).map(([i, t]) => `<div class="row" style="gap:8px;padding-top:6px">${ic(i, 20, 'var(--skyd)', 2.2)}<span>${t}</span></div>`).join('')}</div>
  </section>`;
};

V.family = () => {
  const en = isEn();
  const f = S.family, labels = en ? ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Today'] : ['พ', 'พฤ', 'ศ', 'ส', 'อา', 'จ', 'วันนี้'];
  const walked = f.days.filter((d) => d === 1).length;
  speech = en
    ? `Family view for ${f.elder}: ${walked} days walked, ${f.minutes} of ${f.goal} minutes`
    : `มุมลูกหลาน ${f.elder} 7 วันล่าสุดเดิน ${walked} วัน ${f.minutes} นาที จากเป้า ${f.goal} นาที ข้อมูลตัวอย่าง`;
  return `<section class="view">
    ${sampleBar()}
    <div class="top">${back('team')}<div class="row" style="flex:1;min-width:0">${avatar(f.elder, 52, f.elder)}<div style="min-width:0"><h1 class="h title">${en ? `Caring for ${esc(f.elder)}` : `ดูแล${esc(f.elder)}`}</h1></div></div>${tools()}</div>
    <div class="card"><div class="row" style="justify-content:space-between;gap:8px"><b class="h" style="font-size:1.15rem">${en ? 'Last 7 Days' : '7 วันล่าสุด'}</b><span class="tag t-ok">${en ? `${walked} days` : `เดิน ${walked} วัน`}</span></div>
      <div class="days" style="margin-top:10px">${f.days.map((d, i) => `<div><i class="${d === 1 ? 'y' : d === -1 ? 't' : ''}">${d === 1 ? ic('check', 16, 'var(--on-accent)', 3.2) : ''}</i>${labels[i]}</div>`).join('')}</div>
      <div class="row" style="justify-content:space-between;margin-top:14px;gap:8px"><span>${en ? 'Total' : 'เดินรวม'} <b>${f.minutes} ${en ? 'min' : 'นาที'}</b> (${en ? `goal ${f.goal} min/wk` : `เป้า ${f.goal} นาที/สัปดาห์`})</span><b class="tnum" style="color:var(--skyd)">${Math.round(memberScore(f.minutes, f.goal))}%</b></div>
      <div class="bar" style="margin-top:6px"><i style="width:${memberScore(f.minutes, f.goal)}%;background:var(--sky)"></i></div>
      <p class="sub" style="font-size:.98rem;margin:10px 0 0">${en ? `Refreshed ${f.fun}× · Tired ${f.tired}× · Daily goal ${f.missionMin} min` : `หลังเดินรู้สึกสนุก ${f.fun} ครั้ง · เหนื่อย ${f.tired} ครั้ง · ภารกิจวันละ ${f.missionMin} นาที`}</p></div>
    <div class="grid2"><button class="btn blue" data-act="voice" style="flex-direction:column;gap:4px;min-height:96px;font-size:1.05rem">${ic('mic', 26, 'var(--color-teal-ink)')}${en ? 'Record Encouragement' : 'อัดเสียงให้กำลังใจ'}</button>
      <button class="btn ghost" data-act="mission" style="flex-direction:column;gap:4px;min-height:96px;font-size:1.05rem">${ic('flag', 26, 'var(--skyd)')}${en ? 'Adjust Daily Goal' : 'ปรับเวลาภารกิจ'}</button></div>
    ${S.requests.length ? `<div class="card" style="border:1.5px solid var(--color-warm-border);background:var(--suns)"><div class="row" style="gap:8px;font-weight:700;color:var(--sunt)">${ic('shield', 20, 'var(--sunt)')} ${en ? 'New Join Requests' : 'คำขอเข้าก๊วนใหม่'}</div>
      ${S.requests.map((r, i) => `<div class="row" style="margin-top:10px">${avatar(r.name, 44, r.name)}<div style="flex:1;line-height:1.4"><b>${esc(r.name)}</b><br><span class="sub">${en ? `Invited by ${esc(r.by)}` : `${esc(r.by)}ชวนเมื่อเช้า`}</span></div></div>
      <div class="grid2" style="margin-top:12px"><button class="btn go sm" data-approve="${i}">${ic('check', 20, 'var(--on-accent)', 3)} ${en ? 'Approve' : 'อนุมัติ'}</button><button class="btn ghost sm" data-deny="${i}">${en ? 'Unknown' : 'ไม่รู้จัก'}</button></div>`).join('')}</div>` : `<div class="card sub">${en ? 'No pending requests' : 'ไม่มีคำขอเข้าก๊วนใหม่'}</div>`}
    <div class="note row" style="background:var(--card);box-shadow:var(--ring)">${ic('heart', 24, 'var(--rosed)')}<span>${en ? 'Family sees walk days, minutes & mood only — never GPS location, medical details, or mental screening answers.' : 'ลูกหลานเห็นแค่วันที่เดิน นาที และความรู้สึก ไม่เห็นตำแหน่ง ไม่เห็นรายละเอียดอาการป่วย และไม่เห็นคำตอบแบบประเมินใจ'}</span></div>
    <div class="sample">${en ? 'Sample data · Not a medical device · Call 1669 in emergencies' : 'ข้อมูลตัวอย่าง · ไม่ใช่เครื่องมือแพทย์ ถ้าไม่สบายโทร 1669'}</div>
  </section>`;
};

V.settings = () => {
  const en = isEn();
  const prefs = (typeof window !== 'undefined' && window.__kjPrefs?.get?.()) || { theme: 'dark', lang: en ? 'en' : 'th' };
  speech = en
    ? 'Settings page: customize theme, language, text size, voice, motion, and device data'
    : 'หน้าตั้งค่า ปรับขนาดตัวหนังสือ เสียงอ่าน ภาพเคลื่อนไหว และข้อมูลของฉัน';
  const seg = (key, opts) => `<div class="seg">${opts.map(([v, t]) => `<button data-set="${key}" data-val="${v}" aria-pressed="${String(S.settings[key]) === String(v)}">${t}</button>`).join('')}</div>`;
  const prefSeg = (key, cur, opts) => `<div class="seg">${opts.map(([v, t]) => `<button data-pref="${key}" data-val="${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join('')}</div>`;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return `<section class="view">
    ${sampleBar()}
    <div class="top">${back('step')}<div style="flex:1;min-width:0"><h1 class="h title">${en ? 'Settings' : 'ตั้งค่า'}</h1></div></div>
    <div class="card col">
      <b class="h" style="font-size:1.15rem">${en ? 'Theme' : 'โหมดสีหน้าจอ'}</b>${prefSeg('theme', prefs.theme, [['dark', en ? 'Dark (Low Glare)' : 'โหมดมืด (สบายตา)'], ['light', en ? 'Light (High Contrast)' : 'โหมดสว่าง']])}
      <b class="h" style="font-size:1.15rem;margin-top:6px">${en ? 'Language' : 'ภาษา'}</b>${prefSeg('lang', prefs.lang, [['th', 'ภาษาไทย'], ['en', 'English']])}
    </div>
    <div class="card col"><b class="h" style="font-size:1.15rem">${en ? 'Text Size' : 'ขนาดตัวอักษร'}</b>${seg('size', [['m', en ? 'Normal' : 'ปกติ'], ['l', en ? 'Large' : 'ใหญ่'], ['xl', en ? 'Extra Large' : 'ใหญ่มาก']])}</div>
    <div class="card col"><b class="h" style="font-size:1.15rem">${en ? 'Voice Guidance' : 'เสียงอ่านภาษาไทย'}</b>${seg('voice', [[true, en ? 'On' : 'เปิด'], [false, en ? 'Off' : 'ปิด']])}
      <b class="h" style="font-size:1.15rem;margin-top:6px">${en ? 'Motion' : 'ภาพเคลื่อนไหว'}</b>${seg('motion', [[true, en ? 'Normal' : 'แสดง'], [false, en ? 'Reduced' : 'ลดการเคลื่อนไหว']])}</div>
    <div class="card col"><b class="h" style="font-size:1.15rem">${en ? 'App & My Data' : 'แอปและข้อมูลของฉัน'}</b>
      ${installEvt ? `<button class="btn ghost sm" data-act="install">${ic('phone', 22, 'var(--skyd)')} ${en ? 'Add to Home Screen' : 'ติดตั้งไว้บนหน้าจอหลัก'}</button>`
        : ios ? `<div class="note">${en ? 'On iPhone/iPad: tap <b>Share</b> in Safari then choose <b>"Add to Home Screen"</b>' : 'บน iPhone/iPad: แตะปุ่ม<b>แชร์</b> ใน Safari แล้วเลือก <b>"เพิ่มไปยังหน้าจอโฮม"</b>'}</div>`
          : `<div class="sub">${en ? 'Install via your browser menu to use offline anytime' : 'เพิ่มลงหน้าจอหลักได้จากเมนูของเบราว์เซอร์ ใช้ได้แม้ไม่มีเน็ต'}</div>`}
      <button class="btn ghost sm" data-act="export">${ic('download', 22, 'var(--go)')} ${en ? 'Export My Data (JSON)' : 'ดาวน์โหลดข้อมูลของฉัน'}</button>
      <a class="btn ghost sm" href="credits.html#privacy">${ic('lock', 22)} ${en ? 'Where My Data Is Stored' : 'ข้อมูลของฉันเก็บที่ไหน'}</a>
      <a class="btn ghost sm" href="./">${ic('home', 22)} ${en ? 'Back to Website Home' : 'ย้อนกลับไปหน้าแรกเว็บไซต์'}</a></div>
    <div class="card col"><b class="h" style="font-size:1.15rem">${en ? 'Sample Mode vs My Profile' : 'โหมดตัวอย่างและโหมดใช้งานจริง'}</b><span class="sub">${en ? 'Both profiles are stored separately so switching never deletes your data' : 'ข้อมูลทั้ง 2 โหมดแยกเก็บคนละส่วน สลับดูตัวอย่างได้โดยข้อมูลจริงไม่หาย'}</span>
      <span class="sub">${en ? 'Simulated walk speed' : 'ความเร็วเวลาตอนจำลองเดิน'}</span>${seg('speed', [[1, en ? '×1 Real time' : '×1 เวลาจริง'], [20, '×20'], [60, '×60']])}
      ${isSample()
        ? (hasMineProfile()
          ? `<button class="btn go sm" data-act="switchMine">${ic('feet', 22, 'var(--on-accent)')} ${en ? 'Switch to My Profile' : 'สลับกลับโหมดใช้งานจริงของฉัน'}</button>`
          : `<button class="btn go sm" data-act="startMine">${ic('feet', 22, 'var(--on-accent)')} ${en ? 'Start My Profile' : 'เริ่มใช้โหมดจริงของฉัน'}</button>`)
        : `<button class="btn ghost sm" data-act="useSample">${ic('refresh', 22)} ${en ? 'View Sample Mode (Daeng)' : 'สลับดูโหมดตัวอย่าง (ป้าแดง)'}</button>`}
      <button class="btn ghost sm" data-act="reset" style="color:var(--rosed)">${ic('x', 22, 'var(--rosed)')} ${en ? 'Erase All Local Data' : 'ลบข้อมูลทั้งหมดในเครื่องนี้'}</button></div>
    <div class="sample">${en ? 'Stores steps, duration, mood & assessment locally only · No GPS · No medical records' : 'เก็บเฉพาะ ก้าว เวลา ความรู้สึก และผลประเมินสุขภาพ ในเครื่องนี้เท่านั้น · ไม่เก็บ GPS · ไม่เก็บเอกสารทางการแพทย์'}</div>
  </section>`;
};

V.check = viewCheck;
V.plan = viewPlan;
V.guides = viewGuides;
V.return = viewReturn;
V.twoq = viewTwoQ;
V.hobby = viewHobby;
V.brain = viewBrain;

/* ---------------------------------------------------------------- เดิน (จำลอง) + ตรวจเดินจริง / โหมดพักฟื้น Talk Test */
function walkElapsed(w = walk) {
  if (!w || !w.segStart) return 0;
  const ms = w.acc + (w.paused ? 0 : Date.now() - w.segStart);
  return (ms / 1000) * S.settings.speed;
}
const walkSteps = (sec, relaxed = false) => Math.round(sec * (relaxed ? 1.15 : 1.8));
async function lockScreen() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener?.('release', () => { wakeLock = null; }); } } catch { wakeLock = null; }
}
function unlockScreen() { try { wakeLock?.release(); } catch { /* ignore */ } wakeLock = null; }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && walk?.segStart && !walk.paused) { lockScreen(); if (lastRoute === 'walk') updateWalkUi(); }
});
function updateWalkUi() {
  if (!walk?.segStart) return;
  const el = walkElapsed(), $ = (id) => document.getElementById(id);
  const steps = walkSteps(el, !!walk.relaxed);
  const goalSec = Math.max(1, S.user.dailyGoal * 60);
  const reached = el >= goalSec;
  const lp = liveWalkPower(el, steps, !!walk.together);
  if ($('w-time')) $('w-time').textContent = mmss(el);
  if ($('w-steps')) $('w-steps').textContent = nf(steps);
  if ($('w-bar')) $('w-bar').style.width = `${Math.min(100, (el / goalSec) * 100)}%`;
  if ($('w-sta-val')) $('w-sta-val').textContent = nf(lp.sta);
  if ($('w-sta-gain')) $('w-sta-gain').textContent = `+${nf(lp.staGain)}`;
  if ($('w-sta-bar')) $('w-sta-bar').style.width = `${lp.staPct}%`;
  if ($('w-pwr-val')) $('w-pwr-val').textContent = nf(lp.pwr);
  if ($('w-pwr-gain')) $('w-pwr-gain').textContent = `+${nf(lp.pwrGain)}`;
  if ($('w-pwr-bar')) $('w-pwr-bar').style.width = `${lp.pwrPct}%`;
  if (active3d) {
    active3d.updateWalk({
      paused: !!walk.paused,
      relaxed: !!walk.relaxed,
      reached,
      cadence: walk.paused ? 0 : (walk.relaxed ? 1.15 : 1.8),
    });
  }
  if ($('w-state') && reached && !walk.notified) {
    walk.notified = true; $('w-state').innerHTML = isEn() ? '<b>Goal reached!</b> · Tap Finish Walk anytime' : '<b>ครบภารกิจแล้ว</b> · กดจบการเดินได้เลย';
    try { navigator.vibrate?.([120, 80, 120]); } catch { /* ignore */ }
  }
}
function startWalk() {
  if (isSeatedOnlyMode()) {
    location.hash = '#/plan';
    toast(isEn() ? 'You are in seated light mode (Level 0). Follow the seated exercises here instead of walking.' : 'ตอนนี้อยู่ในโหมดท่านั่งเบาๆ (ระดับ 0) ทำท่าบนหน้านี้แทนการเดินนะคะ');
    return;
  }
  const relaxed = isRecoveryWalkMode();
  walk = { startedAt: Date.now(), segStart: Date.now(), acc: 0, paused: false, together: false, relaxed, talkOk: true };
  location.hash = '#/walk';
  clearInterval(tick); tick = setInterval(updateWalkUi, 250);
  lockScreen();
}

async function finish(kind = 'walk', durationSec = null) {
  clearInterval(tick); unlockScreen();
  const dur = Math.round(durationSec ?? walkElapsed());
  const together = !!walk?.together;
  const relaxed = kind === 'walk' && (walk?.relaxed ?? isRecoveryWalkMode());
  const talkOk = walk?.talkOk !== false;
  walk = null;

  let a;
  let steps;
  if (relaxed) {
    a = analyzeRecoveryWalk({ durationSec: dur, talkTestOk: talkOk, modeLabel: S.progress.recovery ? 'โหมดพักฟื้น' : 'ใช้อุปกรณ์ช่วยเดิน' });
    steps = a.steps;
  } else {
    const len = Math.max(30, Math.min(kind === 'walk' ? dur : Math.max(dur, 200), 300));
    a = analyze(synth(kind, len), RULES.hz);
    steps = Math.round(a.steps * (kind === 'walk' && dur > len ? dur / len : 1));
    if (kind === 'walk') {
      const cont = a.checks.find((c) => c.id === 'continuous');
      cont.ok = dur >= RULES.minContinuousSec; cont.label = `เดินต่อเนื่อง ${fmtMin(dur)}`;
      a.ok = a.checks.every((c) => c.ok); a.reason = a.ok ? 'walk' : 'short';
    }
  }

  const startedAt = Math.max(Date.now() - dur * 1000, (S.lastEnd || 0) + 1000);
  S.lastEnd = startedAt + dur * 1000;
  const session = {
    deviceId: S.user.deviceId, seq: S.seq + 1, startedAt, durationSec: dur, steps,
    cadence: Number(a.cadence.toFixed(2)), cv: Number(a.cv.toFixed(3)), verdict: a.ok ? 'walk' : a.reason,
  };
  const signed = await signSession(session, S.user.demoKey);
  let sig = { ok: true, label: `มีลายเซ็นของตัวหนีบ ${S.user.deviceId}`, rule: 'ตรวจแล้ว' };
  try {
    if (serverOnline) {
      const res = await fetch('/api/sessions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(signed) });
      const j = await res.json();
      sig = j.ok ? { ok: true, label: `เซิร์ฟเวอร์ตรวจลายเซ็น${j.stateless ? '' : 'และเลขลำดับ'}แล้ว (${j.stepsPerMin} ก้าว/นาที)`, rule: 'ผ่าน' }
        : { ok: false, label: (j.reasons || ['ไม่ผ่าน']).join(' · '), rule: 'ไม่ผ่าน' };
      if (j.ok && j.stateless) {
        const v = await verifySession(signed, S.user.demoKey, { lastSeq: S.seq, sessions: [] });
        if (!v.ok) sig = { ok: false, label: v.reasons.join(' · '), rule: 'ไม่ผ่าน' };
      }
      if (serverInfo?.count != null && j.ok) serverInfo.count += 1;
    } else {
      const v = await verifySession(signed, S.user.demoKey, { lastSeq: S.seq, sessions: [] });
      sig = { ok: v.ok, label: v.ok ? `มีลายเซ็นของตัวหนีบ ${S.user.deviceId}` : v.reasons.join(' · '), rule: 'ตรวจในเครื่อง (ออฟไลน์)' };
    }
  } catch { sig.rule = 'ตรวจในเครื่อง (ต่อเซิร์ฟเวอร์ไม่ได้)'; }
  S.seq = session.seq;
  S.device.lastSyncAt = Date.now();

  const counted = a.ok && sig.ok;
  const min = counted ? Math.max(1, Math.round(dur / 60)) : 0;
  const result = {
    counted, sim: true, relaxed, talkWarn: !!a.talkWarn, gaitOk: a.ok, reason: a.reason,
    durationSec: dur, steps, together, checks: a.checks, signature: sig,
    xpGain: 0, levelUp: false, stageUp: false, feeling: null, feelingRecorded: false, goalBeforeFeel: S.user.dailyGoal,
  };
  S.log.push({ day: todayKey(), time: new Date(startedAt).toTimeString().slice(0, 5), minutes: min, durationSec: dur, steps, counted, relaxed, reason: a.reason, feeling: null, together: counted && together, seq: session.seq, sim: true });
  if (S.log.length > 60) S.log = S.log.slice(-60);
  const now = new Date().toTimeString().slice(0, 5);
  if (counted) {
    selectedDayIdx = 6; markActive();
    if (together) { S.togetherCount += 1; S.team.togetherMin += min; }
    syncMe();
    if (!S.today.done && tMin() >= S.user.dailyGoal) {
      const lvBefore = level(), stBefore = stage().stage;
      S.today.done = true; S.user.xp += XP_PER_MISSION; result.xpGain = XP_PER_MISSION;
      const tr = addTraining(S.training, { type: 'walk', date: todayKey(), metGoal: true });
      S.training = tr.log;
      result.levelUp = level() > lvBefore; result.stageUp = stage().stage > stBefore;
      S.team.feed.unshift({ who: S.user.name, head: 'head_happy', text: `เดินครบภารกิจ ${tMin()} นาที${result.levelUp ? ` · ขึ้นเลเวล ${level()}` : ''}`, time: now });
    }
  }
  S.lastResult = result;
  pendingCelebrate = result.levelUp ? ['main', 'm-grow'] : CELEB[Math.floor(Math.random() * CELEB.length)];
  commit();
  if (location.hash === '#/done') render(); else location.hash = '#/done';
  if (counted && result.xpGain) setTimeout(() => confetti(document.getElementById('hero') || app, result.levelUp ? 60 : 36), 160);
}

/* ---------------------------------------------------------------- แผ่นตัวเลือก */
function sheet(title, options, onPick, note = '') {
  const opener = document.activeElement;
  const el = document.createElement('div');
  el.className = 'sheet';
  el.innerHTML = `<div class="panel" role="dialog" aria-modal="true" aria-labelledby="sheet-t"><b class="h" id="sheet-t" style="font-size:1.25rem">${esc(title)}</b>${note ? `<p class="sub" style="margin:0">${esc(note)}</p>` : ''}${options.map((o, i) => `<button class="btn ghost sm" data-i="${i}">${esc(o)}</button>`).join('')}<button class="btn sm" data-i="-1">${isEn() ? 'Cancel' : 'ยกเลิก'}</button></div>`;
  const close = (i) => {
    el.remove(); document.removeEventListener('keydown', onKey, true);
    try { opener?.focus?.(); } catch { /* ignore */ }
    if (i >= 0) onPick(i, options[i]);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(-1); return; }
    if (e.key === 'Tab') {
      const f = [...el.querySelectorAll('button')]; if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  el.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (e.target === el || b) close(b ? Number(b.dataset.i) : -1); });
  document.addEventListener('keydown', onKey, true);
  (app.closest('.device') || app).appendChild(el);
  el.querySelector('button')?.focus();
}

/* ---------------------------------------------------------------- โหมดตัวอย่าง / ของฉัน */
function newMineState(name) {
  const d = defaults();
  d.mode = 'mine';
  d.user = { ...d.user, name, xp: 0, chairReps: null };
  d.log = []; d.feelings = []; d.togetherCount = 0; d.seq = 0; d.lastEnd = 0; d.lastResult = null;
  d.assessment = null; d.prevStats = null; d.lastRetestCompare = null;
  d.progress = { ...d.progress, stack: 0, tier: 1, freeze: null, waitingClearance: false, recovery: null, transitionWeek: false, needRetest: false };
  d.activeDates = []; d.strengthDates = []; d.mood = []; d.unwellDates = []; d.brainGames = []; d.cheersLog = []; d.hobbyHistory = [];
  d.quickLog = { sleep: null, hr: null, bp: null, weight: null, meal: null, mood: null, updatedAt: null };
  d.lastActiveDate = todayKey();
  d.device = { ...d.device, hub: 'สถานีรับข้อมูลที่บ้าน', lastSyncAt: null };
  d.team.members = d.team.members.map((m) => (m.me ? { ...m, name, minutes: 0, goal: 50, today: false, frozen: false } : m));
  d.settings = { ...S.settings };
  return d;
}

/* ---------------------------------------------------------------- การกระทำ */
const POKE = ['วันนี้ไปเดินรับแดดกันไหม', 'ขาแข็งแรงขึ้นทุกวันเลย', 'คิดถึงเพื่อนในก๊วนจัง', 'เดินด้วยกันสนุกกว่า', 'อย่าลืมจิบน้ำหลังเดินนะ'];
const POKE_EN = ['Ready for a sunny walk today?', 'Feeling stronger every day!', 'Missing our walking club friends!', 'Walking together is more fun!', 'Remember to sip water after walking!'];
const pokeLine = () => (isEn() ? POKE_EN : POKE)[Math.floor(Math.random() * POKE.length)];
const ACT = {
  speak: () => speak(speech, S.settings.voice),
  cycleSize: () => {
    const order = ['m', 'l', 'xl'];
    const names = isEn()
      ? { m: 'Text size: Normal', l: 'Text size: Large', xl: 'Text size: Extra Large' }
      : { m: 'ขนาดตัวอักษร: ปกติ', l: 'ขนาดตัวอักษร: ใหญ่', xl: 'ขนาดตัวอักษร: ใหญ่มาก' };
    S.settings.size = order[(order.indexOf(S.settings.size) + 1) % order.length] || 'm';
    commit(); applySettings(); render(); toast(names[S.settings.size]);
  },
  qMood: () => {
    const en = isEn();
    const opts = en
      ? ['Refreshed and cheerful', 'Calm and happy', 'Okay / Neutral', 'A bit tired', 'Not feeling great']
      : ['สดชื่น มีความสุขมาก', 'สบายใจ อารมณ์ดี', 'เฉยๆ ปกติ', 'ค่อนข้างเหนื่อย ล้า', 'ไม่ค่อยสบายใจ'];
    sheet(en ? 'How are you feeling today?' : 'วันนี้รู้สึกอย่างไรบ้างคะ', opts, (i, label) => {
      S.quickLog = { ...(S.quickLog || {}), mood: label.split(' ')[0], updatedAt: todayKey() };
      const sky = i <= 1 ? 'sun' : i === 2 ? 'cloud' : 'rain';
      S.mood = [...(S.mood || []).filter((m) => m.date !== todayKey()), { date: todayKey(), sky }].slice(-30);
      commit(); render(); toast(en ? `Mood logged: ${label}` : `บันทึกอารมณ์วันนี้: ${label}`);
    }, en ? 'Tap one option to save immediately · Stored on this device only' : 'แตะเลือก 1 ข้อเพื่อบันทึกทันที · ข้อมูลเก็บเฉพาะในเครื่องนี้');
  },
  qWeight: () => {
    const en = isEn();
    const raw = Number(S.quickLog?.weight ?? S.assessment?.input?.weightKg);
    const cur = Number.isFinite(raw) && raw >= 30 ? raw : 56;
    const opts = [cur - 1, cur - 0.5, cur, cur + 0.5, cur + 1].map((v) => Math.max(30, Math.round(v * 10) / 10));
    const unit = en ? 'kg' : 'กก.';
    sheet(en ? `Log weight (last ${cur.toFixed(1)} kg)` : `บันทึกน้ำหนัก (ล่าสุด ${cur.toFixed(1)} กก.)`, opts.map((v) => `${v.toFixed(1)} ${unit}${v === cur ? (en ? ' (same)' : ' (เท่าเดิม)') : ''}`), (i) => {
      S.quickLog = { ...(S.quickLog || {}), weight: opts[i], updatedAt: todayKey() };
      commit(); render(); toast(en ? `Saved weight: ${opts[i].toFixed(1)} kg` : `บันทึกน้ำหนัก ${opts[i].toFixed(1)} กก. แล้ว`);
    }, en ? 'Pick the closest weight in one tap' : 'เลือกน้ำหนักที่ใกล้เคียงที่สุดในแตะเดียว');
  },
  qBp: () => {
    const en = isEn();
    const presets = en ? [
      { label: 'Normal · BP 120/78 · Pulse 72', bp: '120/78', hr: 72 },
      { label: 'Great · BP 115/74 · Pulse 68', bp: '115/74', hr: 68 },
      { label: 'Slightly high · BP 138/86 · Pulse 78', bp: '138/86', hr: 78 },
      { label: 'High · BP 150/92 · Pulse 84', bp: '150/92', hr: 84 },
      { label: 'Low · BP 102/66 · Pulse 66', bp: '102/66', hr: 66 },
    ] : [
      { label: 'ปกติ · ความดัน 120/78 · ชีพจร 72', bp: '120/78', hr: 72 },
      { label: 'ดีมาก · ความดัน 115/74 · ชีพจร 68', bp: '115/74', hr: 68 },
      { label: 'ค่อนข้างสูง · ความดัน 138/86 · ชีพจร 78', bp: '138/86', hr: 78 },
      { label: 'สูงกว่าปกติ · ความดัน 150/92 · ชีพจร 84', bp: '150/92', hr: 84 },
      { label: 'ค่อนข้างต่ำ · ความดัน 102/66 · ชีพจร 66', bp: '102/66', hr: 66 },
    ];
    sheet(en ? 'Log Blood Pressure & Pulse' : 'บันทึกความดันและชีพจร', presets.map((x) => x.label), (i) => {
      S.quickLog = { ...(S.quickLog || {}), bp: presets[i].bp, hr: presets[i].hr, updatedAt: todayKey() };
      commit(); render(); toast(en ? `Logged BP ${presets[i].bp} · Pulse ${presets[i].hr}` : `บันทึกความดัน ${presets[i].bp} · ชีพจร ${presets[i].hr} แล้ว`);
    }, en ? 'For personal trend tracking only — not a medical device' : 'ข้อมูลใช้ดูแนวโน้มส่วนตัวในเครื่อง ไม่ใช่เครื่องมือแพทย์');
  },
  qSleep: () => {
    const en = isEn();
    const hours = [5, 6, 7, 7.5, 8, 9];
    sheet(en ? 'How many hours did you sleep last night?' : 'เมื่อคืนนอนหลับกี่ชั่วโมงคะ', hours.map((h) => `${h} ${en ? 'hrs' : 'ชั่วโมง'}${h >= 7 && h <= 8 ? (en ? ' (restful)' : ' (กำลังดี)') : ''}`), (i) => {
      S.quickLog = { ...(S.quickLog || {}), sleep: hours[i], updatedAt: todayKey() };
      commit(); render(); toast(en ? `Logged ${hours[i]} hours of sleep` : `บันทึกการนอน ${hours[i]} ชั่วโมงแล้ว`);
    }, en ? '7–8 hours helps your body recover well' : 'การนอน 7–8 ชั่วโมงช่วยให้ร่างกายฟื้นตัวได้ดี');
  },
  qMeal: () => {
    const en = isEn();
    const choices = en
      ? ['3 balanced meals', 'Extra fruit & veggies', 'Drank 6+ glasses of water', 'Soft, easy-to-digest food', 'Ate less than usual']
      : ['ครบ 3 มื้อ', 'กินผักผลไม้เพิ่ม', 'ดื่มน้ำครบ 6 แก้ว', 'ทานอาหารอ่อน ย่อยง่าย', 'ทานน้อยกว่าปกติ'];
    sheet(en ? 'Log Today’s Meals & Hydration' : 'บันทึกอาหารและน้ำดื่มวันนี้', choices, (i) => {
      S.quickLog = { ...(S.quickLog || {}), meal: choices[i], updatedAt: todayKey() };
      commit(); render(); toast(en ? `Meal logged: ${choices[i]}` : `บันทึกอาหารวันนี้: ${choices[i]}`);
    }, en ? 'Tap one option to save' : 'แตะเลือก 1 ข้อเพื่อบันทึกข้อมูล');
  },
  start: startWalk,
  pause: () => {
    if (!walk) return;
    if (walk.paused) {
      walk.segStart = Date.now();
      walk.paused = false;
      clearInterval(tick);
      tick = setInterval(updateWalkUi, 250);
      lockScreen();
    } else {
      walk.acc += Date.now() - walk.segStart;
      walk.paused = true;
      clearInterval(tick);
      unlockScreen();
    }
    render();
  },
  together: () => { if (!walk) return; walk.together = !walk.together; render(); },
  toggleTalk: () => { if (walk) { walk.talkOk = !walk.talkOk; render(); } },
  finish: () => finish('walk'),
  share: () => toast(isEn() ? '(Prototype) Production app shares this result with your walking club' : '(ต้นแบบ) ระบบจริงจะส่งผลให้เพื่อนในก๊วนเห็น'),
  toggle3d: () => {
    S.settings.char3d = !is3dOn();
    commit();
    render();
    toast(isEn()
      ? (S.settings.char3d ? 'Switched to 3D buddy (drag to orbit 360°)' : 'Switched to 2D buddy')
      : (S.settings.char3d ? 'เปลี่ยนเป็นตัวละคร 3D แล้ว (หมุนดูได้ 360°)' : 'เปลี่ยนเป็นตัวละคร 2D แล้ว'));
  },
  poke: () => {
    const opts = POSES.filter((x) => x.level <= level() && x.id !== 'sleep' && x.id !== 'angry');
    const pick = opts[Math.floor(Math.random() * opts.length)];
    posePreview = pick.id;
    if (active3d && document.getElementById('hero')) {
      active3d.setPose(pick.id);
      active3d.triggerPoke();
      document.querySelectorAll('.poses [data-pose]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pose === pick.id)));
      const bub = document.querySelector('#hero .bubble');
      if (bub) bub.textContent = pokeLine();
      confetti(document.getElementById('hero'), 14);
      return;
    }
    render();
    const bub = document.querySelector('#hero .bubble');
    if (bub) bub.textContent = pokeLine();
    confetti(document.getElementById('hero'), 14);
  },
  cheer: () => {
    const en = isEn();
    const opts = en
      ? ['Great job everyone!', "Let's walk together tomorrow!", 'Stay strong together!', 'Thanks for walking with me!']
      : ['เก่งมากทุกคน', 'พรุ่งนี้เดินด้วยกันนะ', 'สู้ๆ สุขภาพดีไปด้วยกัน', 'ขอบคุณที่ชวนเดิน'];
    sheet(en ? 'Send Cheers to Your Club' : 'ส่งเสียงชมให้ทั้งก๊วน', opts, (_, t) => {
      S.team.feed.unshift({ who: S.user.name, head: 'head_greet', text: en ? `Cheered "${t}"` : `ส่งเสียงชม "${t}"`, time: new Date().toTimeString().slice(0, 5) });
      S.cheersLog = [...(S.cheersLog || []), todayKey()].slice(-30);
      const tr = addTraining(S.training, { type: 'social', date: todayKey(), metGoal: true });
      S.training = tr.log;
      commit(); render(); toast(en ? `Sent cheer "${t}"${tr.gained ? ` · +${tr.gained} Friendship XP` : ''}` : `ส่งเสียงชม "${t}" ให้ทั้งก๊วนแล้ว${tr.gained ? ` · +${tr.gained} แต้มมิตรภาพ` : ''}`);
    });
  },
  nudge: () => { const m = S.team.members.filter((x) => !x.today && !x.me && !x.frozen).pop(); if (m) toast(isEn() ? `(Prototype) Production sends a gentle nudge & clip buzz to ${m.name}` : `(ต้นแบบ) ระบบจริงจะส่งคำชวนให้${m.name} และตัวหนีบจะสั่นเบาๆ`); },
  meet: () => {
    const en = isEn();
    const spots = en
      ? ['06:00 AM · Village Pavilion', '06:30 AM · Temple Courtyard', '05:00 PM · Village Loop']
      : ['06:00 น. หน้าศาลาหมู่บ้าน', '06:30 น. ลานวัด', '17:00 น. รอบหมู่บ้าน'];
    sheet(en ? "Plan Tomorrow's Walk Meetup" : 'นัดเพื่อนเดินพรุ่งนี้', spots, (_, t) => {
      S.team.meetup = t; S.team.feed.unshift({ who: S.user.name, head: 'head_greet', text: en ? `Scheduled walk meetup: ${t}` : `นัดเดินพรุ่งนี้ ${t}`, time: new Date().toTimeString().slice(0, 5) });
      commit(); render(); toast(en ? '(Prototype) Meetup saved locally · Production notifies all club members' : '(ต้นแบบ) บันทึกนัดในเครื่องนี้ · ระบบจริงจะแจ้งทุกคนในก๊วน');
    });
  },
  newqr: () => { inviteLeft = 600; render(); },
  line: () => toast(isEn() ? '(Prototype) Production generates a single-use LINE invite link for family' : '(ต้นแบบ) ระบบจริงจะสร้างลิงก์เชิญให้หลานส่งทาง LINE ใช้ได้ครั้งเดียว'),
  nophone: () => toast(isEn() ? 'Friends without smartphones only need the waist clip — data syncs via the home hub' : 'เพื่อนที่ไม่มีมือถือ ใช้ตัวหนีบอย่างเดียวได้ ข้อมูลส่งผ่านสถานีรับข้อมูลที่บ้าน'),
  voice: () => toast(isEn() ? '(Prototype) Production records family voice notes to play on the clip and home hub' : '(ต้นแบบ) ระบบจริงจะอัดเสียงหลาน แล้วให้ตัวหนีบและสถานีที่บ้านเล่นให้ฟัง'),
  mission: () => {
    const en = isEn();
    sheet(en ? `Set daily mission for ${S.family.elder}` : `ตั้งภารกิจต่อวันให้${S.family.elder}`, en ? ['10 min', '15 min', '20 min'] : ['10 นาที', '15 นาที', '20 นาที'], (i) => {
      S.family.missionMin = [10, 15, 20][i]; commit(); render();
      toast(en ? `(Prototype) Set ${S.family.missionMin} min locally · Production syncs to clip` : `(ต้นแบบ) ตั้ง ${S.family.missionMin} นาทีในเครื่องนี้ · ระบบจริงจะส่งไปที่ตัวหนีบ`);
    });
  },
  buzz: () => { try { navigator.vibrate?.([200, 100, 200]); } catch { /* ignore */ } toast(isEn() ? '(Simulated) Production buzzes the waist clip gently' : '(จำลอง) ระบบจริงจะสั่งให้ตัวหนีบสั่น'); },
  ble: async () => {
    const en = isEn();
    if (!('bluetooth' in navigator)) return toast(en ? 'Web Bluetooth is unavailable here; use the home sync hub instead' : 'เบราว์เซอร์นี้เชื่อมบลูทูธไม่ได้ ใช้สถานีรับข้อมูลแทน');
    try {
      await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'KRJ-' }], optionalServices: ['6e3a0001-6b72-4a00-9b4b-7275616d6a61'] });
      toast(en ? 'Paired · Live step sync from hardware clip is not active in prototype' : 'จับคู่แล้ว · ยังไม่รับข้อมูลก้าวจากตัวหนีบ (ต้นแบบ)');
    } catch { toast(en ? 'Not paired (cancelled or no clip nearby)' : 'ยังไม่ได้จับคู่ (ยกเลิก หรือไม่พบตัวหนีบใกล้ๆ)'); }
  },
  install: async () => { if (!installEvt) return; installEvt.prompt(); await installEvt.userChoice.catch(() => null); installEvt = null; render(); },
  export: () => {
    const { demoKey, ...user } = S.user;
    const data = { app: 'ก้าวรวมใจ', exportedAt: new Date().toISOString(), mode: S.mode, user, log: S.log, quickLog: S.quickLog, feelings: S.feelings, assessment: S.assessment, mood: S.mood, progress: S.progress, hobbyHistory: S.hobbyHistory, brainGames: S.brainGames, settings: S.settings };
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `kaoruamjai-${todayKey()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(isEn() ? 'Data exported as JSON' : 'ดาวน์โหลดข้อมูลแล้ว');
  },
  reset: () => {
    const en = isEn();
    sheet(en ? 'Erase all data on this device?' : 'ลบข้อมูลทั้งหมดในเครื่องนี้?', [en ? 'Erase everything & start fresh' : 'ลบทั้งหมดและเริ่มใหม่'], () => {
      clearInterval(tick); unlockScreen(); walk = null;
      resetHealthDrafts(); resetExtrasDrafts();
      S = reset(); firstVisit = true; posePreview = null; selectedDayIdx = 6; welcomeStep = 0; applySettings(); syncServerSeq();
      toast(en ? 'All local data erased' : 'ลบข้อมูลแล้ว'); location.hash = '#/welcome'; render();
    }, en ? 'Clears walk history, health assessment, feelings & settings in this browser · Cannot be undone · Export JSON in Settings first if needed.' : 'จะลบ ประวัติการเดิน ผลประเมินสุขภาพ ความรู้สึก และค่าตั้ง ทั้งหมดในเบราว์เซอร์นี้ · กู้คืนไม่ได้ · ดาวน์โหลดเก็บไว้ก่อนได้ที่หน้าตั้งค่า');
  },
  startMine: () => {
    clearInterval(tick); unlockScreen(); walk = null;
    resetHealthDrafts(); resetExtrasDrafts();
    welcomeStep = 1; location.hash = '#/welcome'; render(); setTimeout(() => document.getElementById('w-name')?.focus(), 80);
  },
  switchMine: () => {
    const saved = loadMineProfile();
    if (!saved) { ACT.startMine(); return; }
    clearInterval(tick); unlockScreen(); walk = null;
    resetHealthDrafts(); resetExtrasDrafts();
    const keep = S.settings;
    S = saved; S.settings = keep; S.mode = 'mine'; firstVisit = false;
    posePreview = null; selectedDayIdx = 6; welcomeStep = 0;
    ensureGoals(); syncMe(); commit(); applySettings();
    location.hash = '#/step'; render();
    toast(isEn() ? `Switched back to ${S.user.name}'s profile` : `สลับกลับโหมดใช้งานจริงของ${S.user.name}แล้ว`);
  },
  welcomeBack: () => { welcomeStep = 0; render(); },
  waterAdd: () => {
    const cur = waterToday();
    const next = Math.min(8, cur + 1);
    S.quickLog = { ...(S.quickLog || {}), water: next, waterDate: todayKey(), updatedAt: todayKey() };
    commit(); render();
    toast(isEn()
      ? (next >= 8 ? 'Awesome! 8/8 glasses completed today!' : `Logged water: ${next}/8 glasses`)
      : (next >= 8 ? 'เยี่ยมมาก! ดื่มน้ำครบ 8 แก้ววันนี้แล้วค่ะ' : `บันทึกดื่มน้ำ ${next}/8 แก้วแล้ว`));
  },
  breathGuide: () => openBreathModal(),
  nextTip: () => { tipIdx = (tipIdx + 1) % DAILY_TIPS.length; render(); },
  speakTip: () => {
    const t = DAILY_TIPS[tipIdx % DAILY_TIPS.length];
    speak(isEn() ? `Daily health tip: ${t.titleEn || t.title} ${t.bodyEn || t.body}` : `เกร็ดสุขภาพวันนี้ ${t.title} ${t.body}`, S.settings.voice);
  },
  useSample: () => {
    if (S.mode === 'mine') commit(); // บันทึกข้อมูลจริงเก็บไว้ก่อนสลับไปดูตัวอย่าง
    clearInterval(tick); unlockScreen(); walk = null;
    resetHealthDrafts(); resetExtrasDrafts();
    const keep = S.settings;
    S = loadSampleProfile(); S.settings = keep; S.mode = 'sample'; firstVisit = false;
    posePreview = null; selectedDayIdx = 6; welcomeStep = 0;
    ensureGoals(); syncMe(); commit(); applySettings();
    location.hash = '#/step'; render();
    toast(isEn() ? "Switched to Auntie Daeng's sample profile · Your real profile stays safely saved" : 'สลับมาดูโหมดตัวอย่าง (ป้าแดง) · ข้อมูลจริงของท่านยังถูกเก็บไว้ปลอดภัยค่ะ');
  },
  mineGo: () => {
    const name = (document.getElementById('w-name')?.value || '').trim().slice(0, 20);
    if (!name) { toast(isEn() ? 'Please enter your name first' : 'ใส่ชื่อก่อนนะ'); document.getElementById('w-name')?.focus(); return; }
    clearInterval(tick); unlockScreen(); walk = null;
    resetHealthDrafts(); resetExtrasDrafts();
    S = newMineState(name); firstVisit = false; ensureGoals(); syncMe(); commit();
    welcomeStep = 0; startCheck(); location.hash = '#/check'; render();
  },
};

function teardown3D() {
  char3dMountSeq += 1;
  if (active3d) {
    try {
      if (lastRoute === 'me') savedHeroYaw = active3d.getYaw();
      active3d.dispose();
    } catch { /* ignore */ }
    active3d = null;
  }
}

function setHero3dAvailability(host, avail) {
  document.documentElement?.classList?.toggle?.('no-3d', !avail);
  const scope = host?.closest?.('.hero, .walk-stage-3d');
  if (!scope) return;
  scope.querySelectorAll?.('[data-c3d], .c3d-hint, [data-act="toggle3d"]')?.forEach((el) => {
    el.hidden = !avail;
    if ('disabled' in el) el.disabled = !avail;
  });
}

function mountActive3D() {
  teardown3D();
  const host = app.querySelector?.('[data-char3d]');
  if (!host) return;
  if (typeof window === 'undefined' || typeof document?.createElement !== 'function' || !window.WebGLRenderingContext) {
    setHero3dAvailability(host, false);
    return;
  }
  const seq = char3dMountSeq;
  const mode = host.dataset.char3d;
  const pose = host.dataset.c3dPose || (mode === 'walk' ? 'walk' : 'main');
  const stNum = Number(host.dataset.stage) || 3;
  const reduced = !S.settings.motion || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  char3dModPromise ??= import('./character3d.js').catch(() => null);
  char3dModPromise.then((mod) => {
    if (seq !== char3dMountSeq || !host.isConnected) return;
    if (!mod) { setHero3dAvailability(host, false); return; }
    active3d = mod.mountChar3D(host, {
      mode,
      pose,
      stage: stNum,
      reducedMotion: reduced,
      paused: mode === 'walk' ? !!walk?.paused : false,
      relaxed: mode === 'walk' ? !!walk?.relaxed : false,
      reached: mode === 'walk' ? walkElapsed() >= Math.max(1, S.user.dailyGoal) * 60 : false,
      cadence: mode === 'walk' ? (walk?.relaxed ? 1.15 : 1.8) : 1.8,
      initialYaw: mode === 'showcase' ? savedHeroYaw : 0.44,
      onYawChange: (y) => { if (mode === 'showcase') savedHeroYaw = y; },
      onAutoSpinChange: (on) => {
        const btn = host.closest('.hero, .walk-stage-3d')?.querySelector('[data-c3d="spin"]');
        if (btn) btn.setAttribute('aria-pressed', String(on));
      },
      onTap: mode === 'showcase' && host.dataset.poke === '1' ? () => ACT.poke() : undefined,
    });
    setHero3dAvailability(host, !!active3d);
  });
}

function onClick(e) {
  const c3d = e.target.closest('[data-c3d]');
  if (c3d) {
    const act = c3d.dataset.c3d;
    if (active3d) {
      if (act === 'left') active3d.rotateBy(-Math.PI / 4);
      else if (act === 'right') active3d.rotateBy(Math.PI / 4);
      else if (act === 'spin') active3d.toggleAutoSpin();
      else if (act === 'reset') active3d.resetView();
    }
    const hint = c3d.closest('.hero')?.querySelector('.c3d-hint');
    if (hint) hint.classList.add('fade');
    return;
  }
  const wset = e.target.closest('[data-water-set]');
  if (wset) {
    const next = Math.max(0, Math.min(8, Number(wset.dataset.waterSet) || 0));
    S.quickLog = { ...(S.quickLog || {}), water: next, waterDate: todayKey(), updatedAt: todayKey() };
    commit(); render();
    toast(isEn()
      ? (next >= 8 ? 'Awesome! 8/8 glasses completed today!' : `Updated water: ${next}/8 glasses`)
      : (next >= 8 ? 'เยี่ยมมาก! ดื่มน้ำครบ 8 แก้ววันนี้แล้วค่ะ' : `อัปเดตดื่มน้ำ ${next}/8 แก้วแล้ว`));
    return;
  }
  const dayStep = e.target.closest('[data-day-step]');
  if (dayStep) { selectedDayIdx = Math.max(0, Math.min(6, selectedDayIdx + Number(dayStep.dataset.dayStep))); render(); return; }
  const dayBar = e.target.closest('[data-day-idx]');
  if (dayBar) { selectedDayIdx = Number(dayBar.dataset.dayIdx); render(); return; }
  const go = e.target.closest('[data-go]');
  if (go) { location.hash = `#/${go.dataset.go}`; return; }
  const a = e.target.closest('[data-act]');
  if (a && ACT[a.dataset.act]) { ACT[a.dataset.act](); return; }
  if (handleGuideClick(e)) return;
  if (handleHealthClick(e)) return;
  if (handleExtrasClick(e)) return;
  const ps = e.target.closest('[data-pose]');
  if (ps) {
    const p = POSES.find((x) => x.id === ps.dataset.pose);
    if (!p) return;
    const en = isEn(), pName = en ? (POSE_EN[p.id] || p.name) : p.name;
    if (p.level > level()) { toast(en ? `${pName} unlocks at Level ${p.level}` : `ท่า${p.name} ปลดล็อกที่เลเวล ${p.level}`); return; }
    posePreview = p.id;
    if (active3d && document.getElementById('hero')) {
      active3d.setPose(p.id);
      document.querySelectorAll('.poses [data-pose]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pose === p.id)));
      const bub = document.querySelector('#hero .bubble');
      if (bub) bub.textContent = en ? pName : `ท่า${p.name}`;
      document.getElementById('hero')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    render(); document.getElementById('hero')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); return;
  }
  const f = e.target.closest('[data-feel]');
  if (f && S.lastResult) {
    const en = isEn();
    const nextFeel = f.dataset.feel;
    // กันบั๊กกดปุ่มความรู้สึกซ้ำในรอบเดินเดียวแล้วนับเหนื่อยเบิ้ล 2 ครั้ง
    if (S.lastResult.feelingRecorded) {
      S.feelings[S.feelings.length - 1] = nextFeel;
      if (S.feelLog?.length) S.feelLog[S.feelLog.length - 1] = { date: todayKey(), f: nextFeel };
    } else {
      S.feelings.push(nextFeel);
      logFeeling(nextFeel);
      S.lastResult.feelingRecorded = true;
    }
    S.lastResult.feeling = nextFeel;
    const last = S.log[S.log.length - 1]; if (last) last.feeling = nextFeel;
    const baseGoal = S.lastResult.goalBeforeFeel ?? S.user.dailyGoal;
    S.user.dailyGoal = adjustDailyGoal(baseGoal, S.feelings);
    commit(); render();
    const feelTxt = en ? (FEEL_SHORT_EN[nextFeel] || FEEL_SHORT[nextFeel]) : FEEL_SHORT[nextFeel];
    toast(S.user.dailyGoal < baseGoal
      ? (en ? `Tired twice in a row — daily goal lowered to ${S.user.dailyGoal} min` : `เหนื่อย 2 ครั้งติด ลดภารกิจเหลือ ${S.user.dailyGoal} นาทีให้แล้ว`)
      : (en ? `Logged feeling: "${feelTxt}"` : `บันทึกว่า "${feelTxt}" แล้ว`));
    return;
  }
  const pref = e.target.closest('[data-pref]');
  if (pref) {
    const k = pref.dataset.pref, v = pref.dataset.val;
    if (typeof window !== 'undefined' && window.__kjPrefs) {
      if (k === 'theme') window.__kjPrefs.setTheme(v);
      else if (k === 'lang') window.__kjPrefs.setLang(v);
      else if (k === 'size') { S.settings.size = v; commit(); applySettings(); }
      else if (k === 'motion') { S.settings.motion = v === 'true'; commit(); applySettings(); }
    }
    render();
    return;
  }
  const set = e.target.closest('[data-set]');
  if (set) {
    let v = set.dataset.val; if (v === 'true') v = true; else if (v === 'false') v = false; else if (/^\d+$/.test(v)) v = Number(v);
    S.settings[set.dataset.set] = v; commit(); applySettings(); render(); return;
  }
  const ap = e.target.closest('[data-approve]');
  if (ap) { const r = S.requests.splice(Number(ap.dataset.approve), 1)[0]; if (!r) return; S.team.members.push({ name: r.name, minutes: 0, goal: 50, today: false, frozen: false, look: 'think', head: 'head_think' }); commit(); render(); toast(isEn() ? `(Prototype) ${r.name} added to club locally` : `(ต้นแบบ) ${r.name} เข้าก๊วนในเครื่องนี้แล้ว`); return; }
  const dn = e.target.closest('[data-deny]');
  if (dn) { const r = S.requests.splice(Number(dn.dataset.deny), 1)[0]; if (!r) return; commit(); render(); toast(isEn() ? `Declined request from ${r.name}` : `ปฏิเสธคำขอของ${r.name}แล้ว`); }
}
app.addEventListener('click', onClick);
app.addEventListener('input', (e) => { handleHealthInput(e); });
app.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'w-name') ACT.mineGo(); });

/* ---------------------------------------------------------------- แผงสาธิต (ซ่อนไว้หลังปุ่มเปิด) */
const DEMO_PAGES = {
  body: [['step', 'หน้าแรก', 'Home', 'home'], ['plan', 'ท่าวันนี้', "Today's Plan", 'pulse'], ['guides', 'คลัง 32 ท่า', '32 Exercises', 'play'], ['check', 'แบบประเมิน', 'Assessment', 'list'], ['history', 'ประวัติ', 'History', 'chart']],
  mind: [['me', 'ตัวละคร', 'Buddy', 'sprout'], ['hobby', 'งานอดิเรก', 'Hobbies', 'sparkle'], ['brain', 'ฝึกสมอง', 'Brain Games', 'star'], ['twoq', 'คุยเรื่องใจ', 'Mood Check', 'smile']],
  social: [['team', 'ก๊วน', 'Club', 'team'], ['league', 'ลีก', 'League', 'award'], ['invite', 'ชวนเพื่อน', 'Invite', 'chat'], ['family', 'ลูกหลาน', 'Family', 'heart']],
};
const DEMO_GROUPS = {
  body: ['feet', 'กาย · เดินและสุขภาพ', 'Body · Walks & Health'],
  mind: ['sprout', 'ใจ · ตัวละครและสมอง', 'Mind · Buddy & Brain'],
  social: ['team', 'สังคม · ก๊วนและครอบครัว', 'Social · Club & Family'],
};
const DEMO_ACTS = [
  ['walk', 'feet', 'เดินจริงครบภารกิจ', 'Complete Full Walk', 'ตัวละครฉลอง ได้ 40 แต้ม', 'Buddy celebrates (+40 XP)'],
  ['shake', 'x', 'เขย่าด้วยมือ', 'Hand Shake Cheat', 'ลองโกง ระบบไม่นับ', 'Filtered out by cadence check'],
  ['short', 'clock', 'เดินสั้น 1 นาที', 'Short 1-Min Walk', 'ยังไม่ถึง 3 นาที', 'Under 3-min continuous threshold'],
  ['tomorrow', 'sun', 'ข้ามไปวันใหม่', 'Skip to Next Day', 'เริ่มภารกิจวันใหม่', 'Start a fresh daily mission'],
  ['levelup', 'star', 'ใกล้เลเวลอัป', 'Near Level-Up', 'เดินอีกครั้งแล้วตัวละครโต', 'One walk away from level up'],
  ['bp', 'pulse', 'ความดันสูงวันนี้', 'High BP Today', 'ป้าแดง 168/92 → ทำเบาๆ', '168/92 mmHg → light session'],
  ['sick', 'heart', 'พักป่วย 10 วัน (โซน 2)', '10-Day Sick Freeze', 'เริ่ม Tier 1 ขั้น A + ไม่ถ่วงก๊วน', 'Tier 1 Stage A · shields club'],
  ['longfreeze', 'shield', 'พักผ่าตัด 35 วัน (โซน 3)', '35-Day Recovery Return', 'ยืนยันตนเอง + ทบทวนยา + ทดสอบซ้ำ', 'Self-check + meds + retest'],
  ['absence', 'bell', 'หายเงียบ 10 วัน (ลืมพัก)', '10-Day Silent Absence', 'ทดสอบ Retroactive Freeze คืนสแตก', 'Tests retroactive streak shield'],
  ['rain', 'smile', 'ฟ้าในใจครึ้ม 3 วัน', '3 Cloudy Mood Days', 'ชวนตอบคำถาม 2 ข้อ', 'Triggers 2Q mood check-in'],
  ['week3', 'calendar', 'จบสัปดาห์: ฝึก 3 วัน', 'End Week: 3 Active Days', 'สแตกเพิ่ม / ขยับขั้นฟื้นตัว', 'Streak grows / recovery advances'],
  ['week0rec', 'pause', 'จบสัปดาห์ฟื้นตัว: ฝึก 0 วัน', 'End Week: 0 Active Days', 'พิสูจน์ว่าไม่ดันระดับอัตโนมัติ', 'Verifies no forced tier jump'],
];
function renderDemo() {
  const en = isEn(), route = lastRoute || 'step', open = demo.classList.contains('open');
  demo.innerHTML = `<button class="demo-toggle" data-demo-toggle aria-expanded="${open}">${ic(open ? 'x' : 'gear', 18, 'currentColor', 2.4)} ${open ? (en ? 'Close Demo' : 'ปิดโหมดสาธิต') : (en ? 'Demo' : 'โหมดสาธิต')}</button><div class="panel-demo">
    <div class="ph"><div><b>${en ? 'Demo Panel v3.1' : 'แผงสาธิต v3.1'}</b></div><span class="srv ${serverOnline ? 'on' : ''}"><i></i>${serverOnline ? (en ? 'Server Online' : 'เซิร์ฟเวอร์ออนไลน์') : (en ? 'Offline' : 'ออฟไลน์')}</span></div>
    <div><div class="lbl">${en ? 'Jump to Page (3 Pillars)' : 'ไปที่หน้า (แบ่งตาม 3 หมวด)'}</div><div class="demo-groups">${Object.entries(DEMO_PAGES).map(([k, list]) => `<div class="demo-group" data-part="${k}"><div class="dg-head">${ic(DEMO_GROUPS[k][0], 16, 'var(--accent-d)', 2.4)}<span>${en ? DEMO_GROUPS[k][2] : DEMO_GROUPS[k][1]}</span></div><div class="chips">${list.map(([r, tTh, tEn, icon]) => `<button data-part="${k}" data-demo-go="${r}" aria-current="${route === r}">${ic(icon, 16, 'var(--accent-d)', 2.3)}<span>${en ? tEn : tTh}</span></button>`).join('')}</div></div>`).join('')}</div></div>
    <div><div class="lbl">${en ? 'Simulate Scenarios (Recovery v3.1)' : 'จำลองเหตุการณ์ (Recovery v3.1)'}</div><div class="acts">${DEMO_ACTS.map(([k, i, tTh, tEn, sTh, sEn], n) => `<button class="act ${n ? '' : 'main'}" data-demo="${k}"><span class="ai">${ic(i, 20, 'currentColor', 2.4)}</span><span><b>${en ? tEn : tTh}</b><small>${en ? sEn : sTh}</small></span></button>`).join('')}</div></div>
    <div class="foot-row"><small>${en ? 'Sample data · Not a medical tool' : 'ข้อมูลตัวอย่าง · ไม่ใช่เครื่องมือแพทย์'}</small><button data-act-demo="reset">${en ? 'Reset Data' : 'ลบข้อมูล'}</button></div>
  </div>`;
}
demo.addEventListener('click', (e) => {
  if (e.target.closest('[data-demo-toggle]')) { demo.classList.toggle('open'); renderDemo(); return; }
  if (e.target.closest('[data-act-demo="reset"]')) { ACT.reset(); return; }
  const g = e.target.closest('[data-demo-go]');
  if (g) { if (g.dataset.demoGo === 'check') startCheck(); location.hash = `#/${g.dataset.demoGo}`; return; }
  const d = e.target.closest('[data-demo]');
  if (!d) return;
  const k = d.dataset.demo;
  if (walk && tick) clearInterval(tick);
  if (k === 'walk') { walk = { together: true, relaxed: isRecoveryWalkMode(), talkOk: true }; finish('walk', S.user.dailyGoal * 60 + 20); }
  if (k === 'shake') { walk = {}; finish('shake', 240); }
  if (k === 'short') { walk = {}; finish('short', 60); }
  if (k === 'tomorrow') {
    S.log.forEach((s) => { s.day = shiftKey(s.day, -1); });
    S.today = { date: todayKey(), done: false }; S.readiness = null; S.planDone = { date: todayKey(), ids: [] };
    S.team.members.forEach((m) => { m.today = false; }); S.team.meetup = null; selectedDayIdx = 6;
    syncMe(); commit(); location.hash = '#/step'; render(); toast('เริ่มวันใหม่แล้ว');
  }
  if (k === 'levelup') { S.user.xp = Math.max(S.user.xp, (level() * XP_PER_LEVEL) - 10); S.today.done = false; commit(); render(); toast('ตั้งแต้มใกล้เลเวลถัดไปแล้ว ลองกด "เดินจริงครบภารกิจ"'); }
  if (k === 'bp') { location.hash = '#/plan'; S.readiness = null; commit(); render(); toast('ตอบคำถามความพร้อม แล้วเปิด "มีเครื่องวัดความดัน" ใส่ 168/92'); }
  if (k === 'sick') {
    S.progress = startFreeze({ ...S.progress, tier: effectiveTier() || 2 }, { date: addDays(todayKey(), -10), reason: 'sick' });
    syncMe(); ensureGoals(); commit(); location.hash = '#/plan'; render();
    toast('จำลอง: พักเพราะไม่สบายมา 10 วัน (สแตกไม่ลด · ไม่ถ่วงคะแนนก๊วน)');
  }
  if (k === 'longfreeze') {
    S.progress = startFreeze({ ...S.progress, tier: effectiveTier() || 3 }, { date: addDays(todayKey(), -35), reason: 'surgery' });
    syncMe(); ensureGoals(); commit(); location.hash = '#/return'; render();
    toast('จำลอง: พักผ่าตัดมา 35 วัน (โซน 3 · ยืนยันตนเอง + ทบทวนยา + ทดสอบซ้ำ)');
  }
  if (k === 'absence') {
    S.progress.freeze = null; S.progress.waitingClearance = false;
    S.lastActiveDate = addDays(todayKey(), -10);
    S.absenceDismissedDate = null;
    commit(); location.hash = '#/step'; render();
    toast('จำลอง: หายเงียบไป 10 วันโดยไม่ได้กดพัก ดูการ์ดทักทายด้านบน');
  }
  if (k === 'rain') { for (let i = 0; i < 3; i++) S.mood = [...S.mood.filter((m) => m.date !== addDays(todayKey(), -i)), { date: addDays(todayKey(), -i), sky: 'rain' }]; S.last2Q = null; commit(); location.hash = '#/me'; render(); toast('จำลอง: ฟ้าในใจครึ้ม 3 วันติด'); }
  if (k === 'week3') { toast(demoEndWeek(3)); render(); }
  if (k === 'week0rec') { toast(demoEndWeek(0)); render(); }
});

/* ---------------------------------------------------------------- router */
function render() {
  const en = isEn();
  let route = (location.hash.replace('#/', '') || 'step').split('?')[0];
  if (route === 'today') route = 'step';
  if (route === 'step' && firstVisit) route = 'welcome';
  if (!V[route]) { route = 'step'; try { history.replaceState(null, '', '#/step'); } catch { /* ignore */ } }
  if (route !== 'welcome') firstVisit = false;
  const part = ROUTE_PART[route];
  syncMe();
  const html = V[route]();
  if (!html) return;
  const tabbed = !['walk', 'done', 'settings', 'welcome', 'check', 'return'].includes(route);
  if (route !== lastRoute) closeExerciseGuide();
  teardown3D();
  app.dataset.part = part;
  app.innerHTML = html + (tabbed ? nav(part) : '');
  mountActive3D();
  const routeChanged = route !== lastRoute;
  if (routeChanged) { app.querySelector('.view')?.classList.add('reveal'); window.scrollTo(0, 0); app.scrollTop = 0; }
  if (route !== 'me') posePreview = null;
  if (lastRoute === 'walk' && route !== 'walk') {
    clearInterval(tick); tick = null; unlockScreen();
    if (walk && !walk.paused && walk.segStart) { walk.acc += Date.now() - walk.segStart; walk.paused = true; }
  }
  if (route === 'walk' && walk && !walk.paused && walk.segStart) {
    clearInterval(tick);
    tick = setInterval(updateWalkUi, 250);
    lockScreen();
  }
  lastRoute = route;
  clearInterval(inviteTimer);
  if (route === 'invite' && inviteLeft > 0) {
    inviteTimer = setInterval(() => {
      inviteLeft -= 1;
      const el = document.getElementById('inv-left');
      if (inviteLeft <= 0) { clearInterval(inviteTimer); render(); } else if (el) el.textContent = mmss(inviteLeft);
    }, 1000);
  }
  const pageTitle = en ? (TITLES_EN[route] || TITLES[route]) : TITLES[route];
  document.title = `${en ? 'Kaoruamjai' : 'ก้าวรวมใจ'} · ${pageTitle}`;
  if (srLive && routeChanged && pageTitle) srLive.textContent = pageTitle;
  syncHeaderControls();
  renderDemo();
}

let transitioning = false;
function navigate() {
  const reduce = !S.settings.motion || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!document.startViewTransition || reduce || transitioning || document.hidden) { render(); return; }
  transitioning = true;
  let vt;
  try { vt = document.startViewTransition(render); } catch { transitioning = false; render(); return; }
  const quiet = () => {};
  vt.ready.catch(quiet);
  vt.updateCallbackDone.catch(quiet);
  vt.finished.catch(quiet).finally(() => { transitioning = false; });
}
window.addEventListener('hashchange', navigate);

/* ---------------------------------------------------------------- เซิร์ฟเวอร์ */
const IS_STATIC_HOST = /(^|\.)github\.io$/i.test(location?.hostname || '');
let healthPollStopped = IS_STATIC_HOST;
let healthPollTimer = null;
async function syncServerSeq() {
  if (IS_STATIC_HOST || healthPollStopped) return;
  try {
    const r = await fetch(`/api/sessions?deviceId=${encodeURIComponent(S.user.deviceId)}`, { cache: 'no-store' });
    if (!r.ok || !(r.headers.get('content-type') || '').includes('application/json')) return;
    serverInfo = await r.json();
    if (serverInfo.lastSeq > S.seq) { S.seq = serverInfo.lastSeq; commit(); }
    const lastEnd = Math.max(0, ...(serverInfo.sessions || []).map((x) => x.startedAt + x.durationSec * 1000));
    if (lastEnd > (S.lastEnd || 0)) { S.lastEnd = lastEnd; commit(); }
  } catch { /* ignore */ }
}
async function checkServer() {
  if (IS_STATIC_HOST || healthPollStopped) { serverOnline = false; return; }
  const was = serverOnline;
  try {
    const r = await fetch('/api/health', { cache: 'no-store' });
    serverOnline = r.ok && (r.headers.get('content-type') || '').includes('application/json');
  } catch { serverOnline = false; }
  if (!serverOnline) {
    healthPollStopped = true;
    if (healthPollTimer) { clearInterval(healthPollTimer); healthPollTimer = null; }
  } else {
    await syncServerSeq();
    if (!healthPollTimer && !healthPollStopped) healthPollTimer = setInterval(checkServer, 20000);
  }
  renderDemo();
  if (was !== serverOnline && lastRoute === 'device') render();
}

window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; if (lastRoute === 'settings') render(); });

document.getElementById('appThemeBtn')?.addEventListener('click', () => {
  if (typeof window === 'undefined' || !window.__kjPrefs) return;
  const cur = window.__kjPrefs.get();
  window.__kjPrefs.setTheme(cur.theme === 'dark' ? 'light' : 'dark');
});
document.getElementById('appLangBtn')?.addEventListener('click', () => {
  if (typeof window === 'undefined' || !window.__kjPrefs) return;
  const cur = window.__kjPrefs.get();
  window.__kjPrefs.setLang(cur.lang === 'en' ? 'th' : 'en');
});
document.getElementById('appSizeBtn')?.addEventListener('click', () => { ACT.cycleSize(); });

if (typeof document?.addEventListener === 'function') {
  document.addEventListener('kj:prefs', (e) => {
    if (syncingPrefs) return;
    const p = e?.detail || (typeof window !== 'undefined' && window.__kjPrefs?.get?.());
    if (!p) return;
    let changed = false;
    if (p.size && S.settings.size !== p.size) { S.settings.size = p.size; changed = true; }
    if (typeof p.motion === 'boolean' && S.settings.motion !== p.motion) { S.settings.motion = p.motion; changed = true; }
    if (changed) commit();
    syncHeaderControls();
    render();
  });
}

if (typeof window !== 'undefined' && window.__kjPrefs?.get) {
  const initPrefs = window.__kjPrefs.get();
  if (initPrefs.size && S.settings.size !== initPrefs.size) S.settings.size = initPrefs.size;
  if (typeof initPrefs.motion === 'boolean' && S.settings.motion !== initPrefs.motion) S.settings.motion = initPrefs.motion;
}

initHealth({ S: () => S, commit, render: () => render(), toast, sheet, setSpeech: (t) => { speech = t; } });
initExerciseGuides({ S: () => S, render: () => render(), setSpeech: (t) => { speech = t; }, onTick: (id) => tickExercise(id) });
initExtras({
  S: () => S, commit, render: () => render(), toast, setSpeech: (t) => { speech = t; },
  currentAssessment, effectiveTier, isServerOnline: () => serverOnline,
});
const weekNotes = rollWeeks();
ensureGoals();
if (weekNotes.length) commit();
applySettings();
render();
if (weekNotes.length) setTimeout(() => toast(weekNotes[weekNotes.length - 1]), 400);
checkServer();
initPwa();
window.__krjOk = true;
