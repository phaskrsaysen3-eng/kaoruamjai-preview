// ก้าวรวมใจ — เครื่องเล่นคลิปแอนิเมชัน 3D สาธิตท่าออกกำลังกายครบทั้ง 32 ท่า (Three.js, ออฟไลน์ 100%)
// ออกแบบสัดส่วนร่างกายชัดเจน (เห็นเข่า ข้อเท้า ศอก คอ หลัง ปลายเท้า-ส้นเท้าชัดเจน) พร้อมอุปกรณ์ประกอบจริง (เก้าอี้ ผนัง ขวดน้ำ ยางยืด กรวย ลู่เดิน)
// รองรับ: เล่น/หยุด · ปรับความเร็ว 0.5×/1×/1.25× · หมุนมุมมอง 360° (ลากหรือกดปุ่มหน้า/ข้าง/หลัง) · ซิงก์คำบรรยายสดตามจังหวะท่า

import * as THREE from './vendor/three.module.min.js';

const COL = {
  skin: 0xffcca9,
  hair: 0x543424,
  hoodie: 0xf7f2e6,
  teal: 0x20544b,
  tealDark: 0x163d36,
  gold: 0xe5ab38,
  shoeWhite: 0xfbfcf9,
  shoeSole: 0xd5dcd7,
  chairWood: 0xb09064,
  chairPad: 0xdbe5c7,
  wall: 0xe4ecd7,
  rail: 0xa6875c,
  bottle: 0x4ea7c9,
  band: 0x3b7a6c,
  cone: 0xe27c2e,
  track: 0x73a617,
};

const activePlayers = new Set();

export function disposeAllExercise3D() {
  for (const p of [...activePlayers]) {
    try { p.dispose(); } catch { /* ignore */ }
  }
  activePlayers.clear();
}

function createCoachEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  s.background = new THREE.Color(0xf1f6e8);
  const g = new THREE.PlaneGeometry(1, 1);
  const add = (hex, mult, pos, scl, rot) => {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(mult), side: THREE.DoubleSide }));
    m.position.set(...pos); m.scale.set(...scl); m.rotation.set(...rot); s.add(m);
  };
  add(0xfffdf6, 2.1, [0, 6, 1], [8, 8, 1], [Math.PI / 2, 0, 0]);
  add(0xfff6e5, 1.4, [6, 3, 3], [6, 5, 1], [0, -Math.PI / 2.6, 0]);
  add(0xe2f2ec, 1.2, [-6, 2.5, 2], [6, 5, 1], [0, Math.PI / 2.6, 0]);
  add(0xdff1ba, 1.5, [0, 3, -6], [7, 4, 1], [0, 0, 0]);
  const rt = pmrem.fromScene(s, 0.02);
  g.dispose();
  s.traverse((o) => { if (o.isMesh) o.material.dispose(); });
  pmrem.dispose();
  return rt;
}

function makeFaceTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#FFCCA9';
  ctx.fillRect(0, 0, 512, 256);

  const cx = 256, ey = 138, dx = 32;
  // แก้มชมพูอ่อน
  for (const s of [-1, 1]) {
    const g = ctx.createRadialGradient(cx + s * dx * 1.2, ey + 18, 2, cx + s * dx * 1.2, ey + 18, 20);
    g.addColorStop(0, 'rgba(240,120,108,0.42)');
    g.addColorStop(1, 'rgba(240,120,108,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx + s * dx * 1.2, ey + 18, 20, 0, Math.PI * 2); ctx.fill();
  }
  // คิ้วและตาสดใส
  ctx.strokeStyle = '#4A2C1D'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    const x = cx + s * dx;
    ctx.beginPath(); ctx.moveTo(x - 11, ey - 18); ctx.quadraticCurveTo(x, ey - 24, x + 11, ey - 18); ctx.stroke();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.ellipse(x, ey, 14, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3E2215'; ctx.beginPath(); ctx.ellipse(x, ey + 1, 10, 12.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x - 3.5, ey - 4, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2A160D'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(x, ey, 14.5, 17.2, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  }
  // รอยยิ้มใจดี
  ctx.strokeStyle = '#8F3E34'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 13, ey + 25); ctx.quadraticCurveTo(cx, ey + 36, cx + 13, ey + 25); ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- สร้างโมเดลโค้ช 3D สัดส่วนสมจริง-น่ารัก (เห็นทุกข้อต่อชัดเจนเวลาผู้สูงอายุทำตาม) ----------
function buildCoachRig() {
  const disposables = [];
  const track = (x) => { disposables.push(x); return x; };

  const faceTex = track(makeFaceTexture());
  const mats = {
    skin: track(new THREE.MeshStandardMaterial({ color: COL.skin, roughness: 0.56, metalness: 0.02 })),
    face: track(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.5, metalness: 0.02 })),
    hair: track(new THREE.MeshStandardMaterial({ color: COL.hair, roughness: 0.64, metalness: 0.03 })),
    hoodie: track(new THREE.MeshStandardMaterial({ color: COL.hoodie, roughness: 0.72, metalness: 0.02 })),
    teal: track(new THREE.MeshStandardMaterial({ color: COL.teal, roughness: 0.66, metalness: 0.03 })),
    tealDark: track(new THREE.MeshStandardMaterial({ color: COL.tealDark, roughness: 0.72, metalness: 0.03 })),
    gold: track(new THREE.MeshStandardMaterial({ color: COL.gold, roughness: 0.3, metalness: 0.65 })),
    shoeWhite: track(new THREE.MeshStandardMaterial({ color: COL.shoeWhite, roughness: 0.48, metalness: 0.02 })),
    shoeSole: track(new THREE.MeshStandardMaterial({ color: COL.shoeSole, roughness: 0.78, metalness: 0.02 })),
    bottle: track(new THREE.MeshStandardMaterial({ color: COL.bottle, roughness: 0.22, metalness: 0.08, transparent: true, opacity: 0.9 })),
    bottleCap: track(new THREE.MeshStandardMaterial({ color: 0xeaf6fb, roughness: 0.4 })),
  };

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.set(0, 0.91, 0);
  root.add(hips);

  // สะโพก
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.125, 0.12, 8, 18), mats.teal);
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.92, 1.0, 0.85);
  pelvis.position.y = 0.02;
  pelvis.castShadow = true;
  hips.add(pelvis);

  // ลำตัวส่วนบน (spine -> chest)
  const spine = new THREE.Group();
  spine.position.set(0, 0.08, 0);
  hips.add(spine);

  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.165, 0.07, 24), mats.tealDark);
  hem.scale.set(1.06, 1, 0.76);
  hem.position.y = 0.03;
  hem.castShadow = true;
  spine.add(hem);

  const torsoMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.24, 10, 22), mats.hoodie);
  torsoMesh.scale.set(1.12, 1.0, 0.76);
  torsoMesh.position.y = 0.24;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  spine.add(torsoMesh);

  // ปกฮู้ด + ฮู้ดพับด้านหลัง + ตรามงกุฎทองเล็กที่อกซ้าย
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.036, 10, 22), mats.teal);
  collar.rotation.x = Math.PI / 2 + 0.12;
  collar.position.set(0, 0.42, -0.005);
  spine.add(collar);

  const backHood = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 12), mats.teal);
  backHood.scale.set(1.1, 0.78, 0.62);
  backHood.position.set(0, 0.35, -0.125);
  backHood.castShadow = true;
  spine.add(backHood);

  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.04, 0.015), mats.gold);
  badge.position.set(0.085, 0.30, 0.128);
  spine.add(badge);

  // คอ + ศีรษะ
  const neck = new THREE.Group();
  neck.position.set(0, 0.44, 0);
  spine.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.09, 14), mats.skin);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.08, 0);
  neck.add(head);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.175, 32, 24, -Math.PI / 2, Math.PI * 2), mats.face);
  headMesh.scale.set(1.02, 1.04, 0.98);
  headMesh.position.y = 0.15;
  headMesh.castShadow = true;
  head.add(headMesh);

  // ผมฟูสไตล์ก้าวรวมใจ
  const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.56), mats.hair);
  hairCap.rotation.x = -0.34;
  hairCap.position.set(0, 0.175, -0.018);
  hairCap.castShadow = true;
  head.add(hairCap);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.175, 22, 16), mats.hair);
  hairBack.scale.set(1.04, 0.92, 0.78);
  hairBack.position.set(0, 0.16, -0.072);
  head.add(hairBack);

  for (let i = -2; i <= 2; i++) {
    const bang = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.11, 10), mats.hair);
    bang.position.set(i * 0.052, 0.245, 0.155 - Math.abs(i) * 0.014);
    bang.rotation.set(Math.PI + 0.22, 0, -i * 0.12);
    head.add(bang);
  }
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mats.skin);
    ear.scale.set(0.6, 1.05, 0.85);
    ear.position.set(s * 0.178, 0.14, 0.01);
    head.add(ear);
  }

  // แขนซ้าย-ขวา (มีข้อไหล่ ข้อศอก มือ และขวดน้ำ 3D ซ่อน/แสดงตามท่า)
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.218, 0.37, 0);
    spine.add(shoulder);

    const capS = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), mats.teal);
    capS.castShadow = true;
    shoulder.add(capS);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 8, 14), mats.hoodie);
    upper.position.y = -0.135;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.27, 0);
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.18, 8, 14), mats.hoodie);
    fore.position.y = -0.115;
    fore.castShadow = true;
    elbow.add(fore);

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.046, 0.042, 14), mats.teal);
    cuff.position.y = -0.215;
    elbow.add(cuff);

    const hand = new THREE.Group();
    hand.position.set(0, -0.255, 0);
    elbow.add(hand);

    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.048, 14, 12), mats.skin);
    palm.scale.set(0.88, 1.1, 0.82);
    palm.castShadow = true;
    hand.add(palm);

    // ขวดน้ำ 3 มิติ (แสดงเฉพาะท่า arm_curl)
    const bottle = new THREE.Group();
    bottle.position.set(0, -0.02, 0.04);
    bottle.rotation.z = Math.PI / 2;
    bottle.visible = false;
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.17, 16), mats.bottle);
    const bNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.035, 12), mats.bottle);
    bNeck.position.y = 0.098;
    const bCap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.024, 12), mats.bottleCap);
    bCap.position.y = 0.125;
    bottle.add(bBody, bNeck, bCap);
    hand.add(bottle);

    return { shoulder, elbow, hand, bottle };
  }
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // ขาซ้าย-ขวา (สะโพก เข่า ข้อเท้า รองเท้าผ้าใบเห็นส้นและปลายเท้าชัดเจน!)
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.112, 0, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.30, 8, 16), mats.teal);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), mats.teal);
    knee.add(kneeCap);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.060, 0.30, 8, 16), mats.teal);
    shin.position.y = -0.20;
    shin.castShadow = true;
    knee.add(shin);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.016, 8, 16), mats.tealDark);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.35;
    knee.add(cuff);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.40, 0);
    knee.add(ankle);

    // รองเท้าผ้าใบ (ก้นรองเท้าอยู่ที่ y = -0.09 ตรงพื้น y = 0.00 เป๊ะ!)
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.036, 0.265), mats.shoeSole);
    sole.position.set(0, -0.072, 0.048);
    sole.castShadow = true;
    sole.receiveShadow = true;
    ankle.add(sole);

    const upperShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.145, 8, 16), mats.shoeWhite);
    upperShoe.rotation.x = Math.PI / 2;
    upperShoe.scale.set(1.02, 1.0, 0.76);
    upperShoe.position.set(0, -0.035, 0.055);
    upperShoe.castShadow = true;
    ankle.add(upperShoe);

    const heelTrim = new THREE.Mesh(new THREE.BoxGeometry(0.112, 0.068, 0.088), mats.teal);
    heelTrim.position.set(0, -0.025, -0.032);
    ankle.add(heelTrim);

    return { hip, knee, ankle };
  }
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  root.traverse((o) => { if (o.isMesh && o.geometry) disposables.push(o.geometry); });

  return {
    root,
    parts: { hips, spine, neck, head, leftArm, rightArm, leftLeg, rightLeg },
    dispose() { for (const d of disposables) { try { d.dispose?.(); } catch { /* ignore */ } } },
  };
}

// ---------- อุปกรณ์ประกอบฉาก 3D จริง (เก้าอี้ ผนัง ราวจับ ยางยืด กรวย ลู่เดิน) ----------
function buildProps() {
  const disposables = [];
  const track = (x) => { disposables.push(x); return x; };

  const group = new THREE.Group();
  const woodMat = track(new THREE.MeshStandardMaterial({ color: COL.chairWood, roughness: 0.65, metalness: 0.05 }));
  const padMat = track(new THREE.MeshStandardMaterial({ color: COL.chairPad, roughness: 0.78 }));
  const wallMat = track(new THREE.MeshStandardMaterial({ color: COL.wall, roughness: 0.85, transparent: true, opacity: 0.52 }));
  const wallFrameMat = track(new THREE.MeshStandardMaterial({ color: 0x9bb38b, roughness: 0.6 }));
  const railMat = track(new THREE.MeshStandardMaterial({ color: COL.rail, roughness: 0.55 }));
  const coneMat = track(new THREE.MeshStandardMaterial({ color: COL.cone, roughness: 0.45 }));
  const whiteMat = track(new THREE.MeshStandardMaterial({ color: 0xfffaf0, roughness: 0.6 }));
  const bandMat = track(new THREE.MeshStandardMaterial({ color: COL.band, roughness: 0.55 }));
  const trackMat = track(new THREE.MeshBasicMaterial({ color: COL.track, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));

  // 1) เก้าอี้มั่นคงมีพนักพิง (เบาะสูง y = 0.42, พนักสูง y = 0.94)
  const chair = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.055, 0.44), padMat);
  seat.position.set(0, 0.395, 0); seat.castShadow = true; seat.receiveShadow = true; chair.add(seat);
  const legGeo = new THREE.CylinderGeometry(0.022, 0.02, 0.40, 10);
  for (const [lx, lz] of [[-0.20, -0.18], [0.20, -0.18], [-0.20, 0.18], [0.20, 0.18]]) {
    const leg = new THREE.Mesh(legGeo, woodMat);
    leg.position.set(lx, 0.20, lz); leg.castShadow = true; chair.add(leg);
  }
  const postGeo = new THREE.CylinderGeometry(0.022, 0.022, 0.54, 10);
  for (const lx of [-0.20, 0.20]) {
    const post = new THREE.Mesh(postGeo, woodMat);
    post.position.set(lx, 0.68, -0.19); post.castShadow = true; chair.add(post);
  }
  const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.045), padMat);
  backrest.position.set(0, 0.84, -0.19); backrest.castShadow = true; chair.add(backrest);
  const topBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.42, 6, 12), woodMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 0.955, -0.19); chair.add(topBar);
  chair.visible = false;
  group.add(chair);

  // 2) ผนังสำหรับดันผนัง (wall_push — กึ่งโปร่งแสงพร้อมกรอบขอบชัดเจน ไม่บังตัวละครแม้วนดู 360°)
  const wallFront = new THREE.Group();
  const wfPanel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.85, 0.08), wallMat);
  wfPanel.position.set(0, 0.925, 0.64); wfPanel.receiveShadow = true; wallFront.add(wfPanel);
  const wfTop = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 0.10), wallFrameMat);
  wfTop.position.set(0, 1.85, 0.64); wallFront.add(wfTop);
  const wfBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.10), wallFrameMat);
  wfBase.position.set(0, 0.04, 0.64); wallFront.add(wfBase);
  wallFront.visible = false;
  group.add(wallFront);

  // 3) ผนังพร้อมราวจับด้านข้าง (สำหรับเดินถอยหลัง เดินต่อเท้า เดินส้นเท้า เดินปลายเท้า)
  const wallSide = new THREE.Group();
  const wsPanel = new THREE.Mesh(new THREE.BoxGeometry(0.10, 1.8, 3.2), wallMat);
  wsPanel.position.set(-0.52, 0.9, 0); wsPanel.receiveShadow = true; wallSide.add(wsPanel);
  const wsRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.1, 12), railMat);
  wsRail.rotation.x = Math.PI / 2;
  wsRail.position.set(-0.42, 0.95, 0); wallSide.add(wsRail);
  wallSide.visible = false;
  group.add(wallSide);

  // 4) ราวจับด้านหลัง (สำหรับเดินด้านข้าง)
  const wallBack = new THREE.Group();
  const wbPanel = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.7, 0.10), wallMat);
  wbPanel.position.set(0, 0.85, -0.52); wbPanel.receiveShadow = true; wallBack.add(wbPanel);
  const wbRail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.7, 12), railMat);
  wbRail.rotation.z = Math.PI / 2;
  wbRail.position.set(0, 0.95, -0.42); wallBack.add(wbRail);
  wallBack.visible = false;
  group.add(wallBack);

  // 5) เสาคล้อง + ยางยืดออกกำลังกาย 2 เส้นที่ยืดหดจริงตามตำแหน่งมือ!
  const bandGroup = new THREE.Group();
  const anchorPost = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 1.65, 14), railMat);
  anchorPost.position.set(0, 0.825, 0.96); anchorPost.castShadow = true; bandGroup.add(anchorPost);
  const anchorRing = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.015, 8, 16), bandMat);
  anchorRing.rotation.x = Math.PI / 2;
  anchorRing.position.set(0, 1.06, 0.96); bandGroup.add(anchorRing);
  const makeBandStrand = () => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 8), bandMat);
    bandGroup.add(m);
    return m;
  };
  const bandL = makeBandStrand();
  const bandR = makeBandStrand();
  bandGroup.visible = false;
  group.add(bandGroup);

  // 6) กรวย 2 จุด + เส้นเลข 8 บนพื้น (สำหรับ figure8 และ up_go_practice)
  const makeConeMesh = () => {
    const c = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 16), coneMat);
    body.position.y = 0.14; body.castShadow = true; c.add(body);
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.055, 16), whiteMat);
    stripe.position.y = 0.13; c.add(stripe);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.022, 0.24), coneMat);
    base.position.y = 0.011; c.add(base);
    return c;
  };
  const conesFig8 = new THREE.Group();
  const c1 = makeConeMesh(); c1.position.set(-0.78, 0, 0); conesFig8.add(c1);
  const c2 = makeConeMesh(); c2.position.set(0.78, 0, 0); conesFig8.add(c2);
  // เส้นทางเลข 8 เรืองแสงบนพื้น
  const f8Pts = [];
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const x = Math.sin(a) * 1.28;
    const z = Math.sin(a) * Math.cos(a) * 1.15;
    f8Pts.push(new THREE.Vector3(x, 0.012, z));
  }
  const f8Tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(f8Pts, true), 96, 0.022, 6, true), trackMat);
  conesFig8.add(f8Tube);
  conesFig8.visible = false;
  group.add(conesFig8);

  const singleCone = makeConeMesh();
  singleCone.position.set(0, 0, 1.05);
  singleCone.visible = false;
  group.add(singleCone);

  // 7) เส้นนำทางตรงบนพื้น (สำหรับเดิน เดินต่อเท้า เดินส้นเท้า เดินปลายเท้า)
  const pathLine = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 2.8), trackMat);
  pathLine.rotation.x = -Math.PI / 2;
  pathLine.position.y = 0.008;
  pathLine.visible = false;
  group.add(pathLine);

  group.traverse((o) => { if (o.isMesh && o.geometry) disposables.push(o.geometry); });

  const configure = (propType) => {
    chair.visible = false;
    wallFront.visible = false;
    wallSide.visible = false;
    wallBack.visible = false;
    bandGroup.visible = false;
    conesFig8.visible = false;
    singleCone.visible = false;
    pathLine.visible = false;

    if (propType === 'chair_sit' || propType === 'chair_bottle') {
      chair.visible = true;
      chair.position.set(0, 0, -0.05);
      chair.rotation.set(0, 0, 0);
    } else if (propType === 'chair_front') {
      chair.visible = true;
      chair.position.set(0, 0, 0.50);
      chair.rotation.set(0, 0, 0); // พนักอยู่ที่ z = 0.31 พอดีมือวางบนขอบพนัก
    } else if (propType === 'chair_side') {
      chair.visible = true;
      chair.position.set(-0.56, 0, 0.04);
      chair.rotation.set(0, -Math.PI / 2, 0); // พนักอยู่ที่ x = -0.37 พอดีมือซ้ายจับ
    } else if (propType === 'wall') {
      wallFront.visible = true;
    } else if (propType === 'wall_side') {
      wallSide.visible = true;
      pathLine.visible = true;
    } else if (propType === 'wall_back') {
      wallBack.visible = true;
    } else if (propType === 'band') {
      bandGroup.visible = true;
    } else if (propType === 'cones_2') {
      conesFig8.visible = true;
    } else if (propType === 'chair_and_cone') {
      chair.visible = true;
      chair.position.set(0, 0, -0.96);
      chair.rotation.set(0, 0, 0);
      singleCone.visible = true;
      singleCone.position.set(0, 0, 1.05);
      pathLine.visible = true;
    } else if (propType === 'path_line') {
      pathLine.visible = true;
    }
  };

  const anchorWorld = new THREE.Vector3(0, 1.06, 0.96);
  const tmpHand = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const dirVec = new THREE.Vector3();

  const updateBand = (leftHandObj, rightHandObj) => {
    if (!bandGroup.visible) return;
    const stretch = (mesh, handObj) => {
      handObj.getWorldPosition(tmpHand);
      dirVec.subVectors(tmpHand, anchorWorld);
      const len = Math.max(0.05, dirVec.length());
      mesh.position.copy(anchorWorld).addScaledVector(dirVec, 0.5);
      mesh.scale.set(1, len, 1);
      mesh.quaternion.setFromUnitVectors(upVec, dirVec.normalize());
    };
    stretch(bandL, leftHandObj);
    stretch(bandR, rightHandObj);
  };

  return {
    group,
    configure,
    updateBand,
    dispose() { for (const d of disposables) { try { d.dispose?.(); } catch { /* ignore */ } } },
  };
}

// ---------- Helpers จังหวะเคลื่อนไหวนุ่มนวล (Smooth Biomechanical Curves) ----------
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };
/** คลื่นขึ้น-ค้าง-ลง แบบ 1 รอบ (t ในช่วง 0..1) */
function pulseHold(t, upA = 0.14, upB = 0.38, downA = 0.64, downB = 0.92) {
  if (t < upA) return 0;
  if (t < upB) return smooth((t - upA) / (upB - upA));
  if (t < downA) return 1;
  if (t < downB) return 1 - smooth((t - downA) / (downB - downA));
  return 0;
}

function defaultState() {
  return {
    rootX: 0, rootY: 0, rootZ: 0, rootYaw: 0,
    hipsY: 0.91, hipsRotX: 0, hipsRotY: 0, hipsRotZ: 0,
    spineX: 0, spineY: 0, spineZ: 0,
    neckX: 0, neckY: 0, neckZ: 0, headZOff: 0,
    lSh: [0.04, 0, -0.14], lEl: [-0.14, 0, 0],
    rSh: [0.04, 0, 0.14], rEl: [-0.14, 0, 0],
    lHip: [0, 0, -0.03], lKnee: [0.04, 0, 0], lAnk: [-0.04, 0, 0],
    rHip: [0, 0, 0.03], rKnee: [0.04, 0, 0], rAnk: [-0.04, 0, 0],
  };
}

function applySeatedBase(st) {
  st.hipsY = 0.49;
  st.lHip = [-1.52, 0, -0.05];
  st.rHip = [-1.52, 0, 0.05];
  st.lKnee = [1.52, 0, 0];
  st.rKnee = [1.52, 0, 0];
  st.lAnk = [0, 0, 0];
  st.rAnk = [0, 0, 0];
  st.lSh = [-0.28, 0, -0.14];
  st.lEl = [-0.62, 0, 0];
  st.rSh = [-0.28, 0, 0.14];
  st.rEl = [-0.62, 0, 0];
}

function applyChairHoldFront(st) {
  st.lSh = [-0.52, 0.06, -0.08];
  st.lEl = [-0.42, 0, 0];
  st.rSh = [-0.52, -0.06, 0.08];
  st.rEl = [-0.42, 0, 0];
}

function applyChairHoldLeft(st) {
  st.lSh = [-0.16, 0, -0.46];
  st.lEl = [-0.42, 0, 0];
  st.rSh = [0.06, 0, 0.16];
  st.rEl = [-0.16, 0, 0];
}

// ---------- แอนิเมชัน 3D แยกเฉพาะทุกท่าครบทั้ง 32 ท่า (ไม่ใช้ท่าซ้ำมั่ว!) ----------
function evaluateExercise(id, t) {
  const st = defaultState();
  const s1 = Math.sin(t * Math.PI * 2);
  const c1 = Math.cos(t * Math.PI * 2);
  const s2 = Math.sin(t * Math.PI * 4);
  const c2 = Math.cos(t * Math.PI * 4);

  switch (id) {
    // ===== 1) อบอุ่นร่างกาย (5 ท่า) =====
    case 'wu_0': {
      // หันศีรษะขวา (t: 0.2..0.55) แล้วซ้าย (t: 0.55..0.95)
      const turnR = pulseHold(t, 0.16, 0.30, 0.44, 0.54);
      const turnL = pulseHold(t, 0.56, 0.70, 0.84, 0.96);
      st.neckY = (turnL - turnR) * 0.86;
      st.spineX = Math.sin(t * Math.PI * 2) * 0.015;
      break;
    }
    case 'wu_1': {
      // เก็บคาง: เลื่อนคางถอยหลังตรงๆ (headZOff < 0) โดยตามองตรง
      const p = pulseHold(t, 0.20, 0.36, 0.68, 0.86);
      st.headZOff = 0.032 - p * 0.072;
      st.neckX = p * 0.07;
      break;
    }
    case 'wu_2': {
      // บิดลำตัวช้าๆ มือเท้าเอว
      const tr = pulseHold(t, 0.16, 0.32, 0.44, 0.54);
      const tl = pulseHold(t, 0.56, 0.72, 0.84, 0.96);
      st.lSh = [0.12, 0, -0.58]; st.lEl = [-0.1, 0, 1.15];
      st.rSh = [0.12, 0, 0.58]; st.rEl = [-0.1, 0, -1.15];
      st.spineY = (tl - tr) * 0.58;
      st.neckY = (tl - tr) * 0.22;
      break;
    }
    case 'wu_3': {
      // หมุนข้อเท้าในท่านั่ง (ยกเท้าขวาลอยแล้วหมุนวงกลม)
      applySeatedBase(st);
      const liftR = pulseHold(t, 0.06, 0.18, 0.78, 0.90);
      st.rHip = [-1.52 + liftR * 0.18, 0, 0.05];
      st.rKnee = [1.52 - liftR * 0.68, 0, 0];
      const ang = t * Math.PI * 6;
      st.rAnk = [Math.sin(ang) * 0.45 * liftR, Math.cos(ang) * 0.38 * liftR, Math.cos(ang) * 0.26 * liftR];
      break;
    }
    case 'wu_4': {
      // แอ่นหลังเล็กน้อยท่ายืน มือประคองหลังส่วนล่าง
      const p = pulseHold(t, 0.20, 0.38, 0.68, 0.88);
      st.lSh = [0.46, 0, -0.34]; st.lEl = [-0.28, 0, 0.78];
      st.rSh = [0.46, 0, 0.34]; st.rEl = [-0.28, 0, -0.78];
      st.spineX = -p * 0.26;
      st.neckX = p * 0.10; // ไม่แหงนคอเกินไป
      st.hipsRotX = -p * 0.08;
      st.rootZ = p * 0.04;
      break;
    }

    // ===== 2) STR พลังกล้ามเนื้อ (9 ท่า) =====
    case 'sit_to_stand': {
      // นั่ง -> โน้มตัว -> ลุกยืนตรง -> ค่อยๆ นั่งลงช้าๆ (4–5 วิ)
      let stand = 0, lean = 0;
      if (t < 0.14) { stand = 0; lean = 0; }
      else if (t < 0.28) { const u = smooth((t - 0.14) / 0.14); stand = u * 0.16; lean = u; }
      else if (t < 0.48) { const u = smooth((t - 0.28) / 0.20); stand = 0.16 + u * 0.84; lean = 1 - u; }
      else if (t < 0.60) { stand = 1; lean = 0; }
      else if (t < 0.94) { const u = smooth((t - 0.60) / 0.34); stand = 1 - u; lean = Math.sin(u * Math.PI) * 0.82; }
      const sit = 1 - stand;
      st.hipsY = 0.91 - sit * 0.42;
      st.rootZ = stand * 0.22;
      st.spineX = lean * 0.46;
      st.neckX = -lean * 0.28;
      st.lHip = [-sit * 1.52 - lean * 0.12, 0, -0.06];
      st.rHip = [-sit * 1.52 - lean * 0.12, 0, 0.06];
      st.lKnee = [sit * 1.52 + lean * 0.18, 0, 0];
      st.rKnee = [sit * 1.52 + lean * 0.18, 0, 0];
      st.lAnk = [-lean * 0.14, 0, 0];
      st.rAnk = [-lean * 0.14, 0, 0];
      st.lSh = [-lean * 0.85 - sit * 0.24, 0, -0.14];
      st.rSh = [-lean * 0.85 - sit * 0.24, 0, 0.14];
      st.lEl = [-0.35 - sit * 0.3, 0, 0];
      st.rEl = [-0.35 - sit * 0.3, 0, 0];
      break;
    }
    case 'knee_ext': {
      // เหยียดเข่าท่านั่ง (ขาขวาเหยียดตรงขนานพื้น ค้าง 2 วิ ลงช้าๆ)
      applySeatedBase(st);
      const p = pulseHold(t, 0.18, 0.38, 0.62, 0.92);
      st.rKnee = [1.52 * (1 - p) + 0.04, 0, 0];
      st.rAnk = [-p * 0.28, 0, 0]; // กระดกปลายเท้าเข้าหาตัวเล็กน้อย
      break;
    }
    case 'knee_flex': {
      // งอเข่าไปด้านหลัง ยืนจับพนักเก้าอี้
      applyChairHoldFront(st);
      const p = pulseHold(t, 0.18, 0.38, 0.62, 0.92);
      st.rHip = [p * 0.08, 0, 0.04];
      st.rKnee = [0.04 + p * 1.55, 0, 0];
      st.rAnk = [p * 0.25, 0, 0];
      break;
    }
    case 'hip_abd': {
      // กางขาด้านข้าง (ขาขวาออกด้านข้าง ลำตัวตั้งตรง!)
      applyChairHoldLeft(st);
      const p = pulseHold(t, 0.18, 0.38, 0.62, 0.92);
      st.rHip = [0, 0, 0.04 + p * 0.68];
      st.rKnee = [0.02, 0, 0];
      st.rAnk = [-p * 0.08, 0, 0];
      break;
    }
    case 'calf_raise': {
      // เขย่งปลายเท้า (ยกส้นเท้าขึ้นทั้ง 2 ข้าง มือวางประคองพนักเก้าอี้พอดี)
      applyChairHoldFront(st);
      const p = pulseHold(t, 0.18, 0.38, 0.62, 0.92);
      st.hipsY = 0.91 + p * 0.11;
      st.lAnk = [p * 0.56, 0, 0];
      st.rAnk = [p * 0.56, 0, 0];
      st.lSh = [-0.52 + p * 0.14, 0.06, -0.08];
      st.rSh = [-0.52 + p * 0.14, -0.06, 0.08];
      break;
    }
    case 'toe_raise': {
      // กระดกปลายเท้า (ยกปลายเท้าขึ้นยืนบนส้นเท้า)
      applyChairHoldFront(st);
      const p = pulseHold(t, 0.18, 0.38, 0.62, 0.92);
      st.lAnk = [-p * 0.54, 0, 0];
      st.rAnk = [-p * 0.54, 0, 0];
      st.hipsRotX = p * 0.05;
      break;
    }
    case 'wall_push': {
      // ดันผนัง: ยืนเอียงห่างผนัง มือวางผนัง งอศอกโน้มตัวเข้าแล้วดันกลับ
      const p = pulseHold(t, 0.18, 0.42, 0.58, 0.90);
      const lean = 0.18 + p * 0.24;
      st.rootZ = -0.10 + p * 0.16;
      st.hipsY = 0.89 - p * 0.04;
      st.hipsRotX = lean;
      st.lAnk = [-lean, 0, 0];
      st.rAnk = [-lean, 0, 0];
      st.lSh = [-1.42 + p * 0.62, 0, -0.22 - p * 0.46];
      st.rSh = [-1.42 + p * 0.62, 0, 0.22 + p * 0.46];
      st.lEl = [-0.14 - p * 1.18, 0, 0];
      st.rEl = [-0.14 - p * 1.18, 0, 0];
      st.neckX = -lean * 0.55;
      break;
    }
    case 'arm_curl': {
      // งอแขนยกขวดน้ำในท่านั่ง (ยกแขนขวาช้าๆ ค้างแล้วลดลงช้าๆ)
      applySeatedBase(st);
      const p = pulseHold(t, 0.18, 0.38, 0.60, 0.92);
      st.lSh = [-0.08, 0, -0.16]; st.lEl = [-0.35, 0, 0];
      st.rSh = [-0.06 - p * 0.12, 0, 0.18];
      st.rEl = [-0.16 - p * 1.98, 0, 0];
      break;
    }
    case 'band_row': {
      // ดึงยางยืดระดับอกเข้าหาเอวพร้อมบีบสะบัก
      const p = pulseHold(t, 0.18, 0.38, 0.62, 0.92);
      st.lSh = [-1.42 + p * 1.88, 0, -0.12 - p * 0.14];
      st.rSh = [-1.42 + p * 1.88, 0, 0.12 + p * 0.14];
      st.lEl = [-0.10 - p * 1.48, 0, 0];
      st.rEl = [-0.10 - p * 1.48, 0, 0];
      st.spineX = -p * 0.08;
      break;
    }

    // ===== 3) STA ความอึด (3 ท่า) =====
    case 'walk': {
      const ph = t * Math.PI * 4;
      const s = Math.sin(ph), c = Math.cos(ph);
      st.hipsY = 0.89 + Math.abs(s) * 0.045;
      st.spineX = 0.06;
      st.spineY = s * 0.14;
      st.lHip = [s * 0.48, 0, -0.03];
      st.rHip = [-s * 0.48, 0, 0.03];
      st.lKnee = [Math.max(0.06, -c * 0.58 + 0.24), 0, 0];
      st.rKnee = [Math.max(0.06, c * 0.58 + 0.24), 0, 0];
      st.lAnk = [-s * 0.24, 0, 0];
      st.rAnk = [s * 0.24, 0, 0];
      st.lSh = [-s * 0.46, 0, -0.14];
      st.rSh = [s * 0.46, 0, 0.14];
      st.lEl = [-0.36 - Math.max(0, s) * 0.3, 0, 0];
      st.rEl = [-0.36 - Math.max(0, -s) * 0.3, 0, 0];
      break;
    }
    case 'seated_march':
    case 'seat_aerobic': {
      // ย่ำเท้าท่านั่ง (สลับยกเข่าซ้าย-ขวา + แกว่งแขนเบาๆ)
      applySeatedBase(st);
      const liftR = Math.max(0, s2);
      const liftL = Math.max(0, -s2);
      st.rHip = [-1.52 - liftR * 0.38, 0, 0.05];
      st.lHip = [-1.52 - liftL * 0.38, 0, -0.05];
      st.rKnee = [1.52 + liftR * 0.22, 0, 0];
      st.lKnee = [1.52 + liftL * 0.22, 0, 0];
      st.lSh = [-0.22 - liftR * 0.34, 0, -0.16];
      st.rSh = [-0.22 - liftL * 0.34, 0, 0.16];
      st.lEl = [-0.72, 0, 0];
      st.rEl = [-0.72, 0, 0];
      break;
    }
    case 'march': {
      // ย่ำเท้าอยู่กับที่ข้างเก้าอี้
      applyChairHoldLeft(st);
      const liftR = Math.max(0, s2);
      const liftL = Math.max(0, -s2);
      st.hipsY = 0.90 + Math.abs(s2) * 0.025;
      st.rHip = [-liftR * 0.88, 0, 0.04];
      st.rKnee = [liftR * 1.15 + 0.05, 0, 0];
      st.lHip = [-liftL * 0.88, 0, -0.04];
      st.lKnee = [liftL * 1.15 + 0.05, 0, 0];
      st.rSh = [-liftL * 0.56 + liftR * 0.24, 0, 0.16];
      st.rEl = [-0.55, 0, 0];
      break;
    }

    // ===== 4) AGI ความคล่องแคล่ว (4 ท่า) =====
    case 'figure8': {
      // เดินวนรอบกรวย 2 จุดเป็นรูปเลข 8 จริงๆ พร้อมหันหน้าตามทิศทางเดิน!
      const a = t * Math.PI * 2;
      const x = Math.sin(a) * 1.28;
      const z = Math.sin(a) * Math.cos(a) * 1.15;
      const dx = Math.cos(a) * 1.28;
      const dz = Math.cos(2 * a) * 1.15;
      st.rootX = x;
      st.rootZ = z;
      st.rootYaw = Math.atan2(dx, dz);
      const ph = t * Math.PI * 12;
      const s = Math.sin(ph), c = Math.cos(ph);
      st.hipsY = 0.89 + Math.abs(s) * 0.04;
      st.lHip = [s * 0.42, 0, -0.03]; st.rHip = [-s * 0.42, 0, 0.03];
      st.lKnee = [Math.max(0.06, -c * 0.5 + 0.2), 0, 0];
      st.rKnee = [Math.max(0.06, c * 0.5 + 0.2), 0, 0];
      st.lSh = [-s * 0.36, 0, -0.14]; st.rSh = [s * 0.36, 0, 0.14];
      st.lEl = [-0.36, 0, 0]; st.rEl = [-0.36, 0, 0];
      break;
    }
    case 'side_walk': {
      // เดินด้านข้าง ซ้าย-ขวา ก้าวออกแล้วลากชิด (ไม่ไขว้ขา!)
      const dir = t < 0.5 ? 1 : -1;
      const lt = (t % 0.5) * 2; // 0..1 ต่อ 1 เที่ยว
      const stride = Math.sin(lt * Math.PI * 2);
      const open = Math.max(0, Math.sin(lt * Math.PI * 4));
      st.rootX = (t < 0.5 ? -0.65 + smooth(lt) * 1.3 : 0.65 - smooth(lt) * 1.3);
      st.hipsY = 0.90 + open * 0.025;
      st.lHip = [0, 0, -0.04 - open * 0.32];
      st.rHip = [0, 0, 0.04 + open * 0.32];
      st.lKnee = [0.08 + (dir < 0 ? open * 0.18 : 0), 0, 0];
      st.rKnee = [0.08 + (dir > 0 ? open * 0.18 : 0), 0, 0];
      st.lSh = [0.04, 0, -0.22 - open * 0.08];
      st.rSh = [0.04, 0, 0.22 + open * 0.08];
      st.spineZ = -stride * 0.03;
      break;
    }
    case 'back_walk': {
      // เดินถอยหลังช้าๆ ข้างราวจับผนัง มองตรงไปข้างหน้า (+Z)
      const ph = t * Math.PI * 4;
      const s = Math.sin(ph), c = Math.cos(ph);
      st.rootZ = 0.45 - t * 0.9;
      if (st.rootZ < -0.45) st.rootZ += 0.9;
      st.hipsY = 0.89 + Math.abs(s) * 0.03;
      st.lHip = [-s * 0.36, 0, -0.03];
      st.rHip = [s * 0.36, 0, 0.03];
      st.lKnee = [Math.max(0.06, c * 0.42 + 0.16), 0, 0];
      st.rKnee = [Math.max(0.06, -c * 0.42 + 0.16), 0, 0];
      st.lAnk = [s * 0.18, 0, 0]; st.rAnk = [-s * 0.18, 0, 0];
      st.lSh = [-0.26, 0, -0.50]; st.lEl = [-0.42, 0, 0]; // มือซ้ายแตะราวจับ
      st.rSh = [s * 0.26, 0, 0.16]; st.rEl = [-0.24, 0, 0];
      break;
    }
    case 'up_go_practice': {
      // ลุกจากเก้าอี้ (0..0.22) -> เดินไปกรวย (0.22..0.52) -> อ้อมหมุน 180° (0.52..0.66) -> เดินกลับ (0.66..0.84) -> หมุนนั่งลง (0.84..1.0)
      if (t < 0.20) {
        const u = smooth(t / 0.20);
        const sit = 1 - u;
        const lean = Math.sin(u * Math.PI) * 0.42;
        st.rootZ = -0.92 + u * 0.22;
        st.hipsY = 0.49 + u * 0.42;
        st.spineX = lean;
        st.lHip = [-sit * 1.52, 0, -0.05]; st.rHip = [-sit * 1.52, 0, 0.05];
        st.lKnee = [sit * 1.52, 0, 0]; st.rKnee = [sit * 1.52, 0, 0];
      } else if (t < 0.50) {
        const u = (t - 0.20) / 0.30;
        st.rootZ = -0.70 + u * 1.52;
        const ph = u * Math.PI * 6;
        const s = Math.sin(ph), c = Math.cos(ph);
        st.hipsY = 0.89 + Math.abs(s) * 0.04;
        st.lHip = [s * 0.44, 0, -0.03]; st.rHip = [-s * 0.44, 0, 0.03];
        st.lKnee = [Math.max(0.06, -c * 0.5 + 0.2), 0, 0]; st.rKnee = [Math.max(0.06, c * 0.5 + 0.2), 0, 0];
        st.lSh = [-s * 0.38, 0, -0.14]; st.rSh = [s * 0.38, 0, 0.14];
      } else if (t < 0.64) {
        const u = (t - 0.50) / 0.14;
        const ang = u * Math.PI;
        st.rootX = Math.sin(ang) * 0.36;
        st.rootZ = 0.82 + (1 - Math.cos(ang)) * 0.18;
        st.rootYaw = ang;
        const s = Math.sin(u * Math.PI * 4);
        st.lHip = [s * 0.28, 0, -0.03]; st.rHip = [-s * 0.28, 0, 0.03];
        st.lKnee = [0.22, 0, 0]; st.rKnee = [0.22, 0, 0];
      } else if (t < 0.84) {
        const u = (t - 0.64) / 0.20;
        st.rootZ = 0.82 - u * 1.52;
        st.rootYaw = Math.PI;
        const ph = u * Math.PI * 6;
        const s = Math.sin(ph), c = Math.cos(ph);
        st.hipsY = 0.89 + Math.abs(s) * 0.04;
        st.lHip = [s * 0.44, 0, -0.03]; st.rHip = [-s * 0.44, 0, 0.03];
        st.lKnee = [Math.max(0.06, -c * 0.5 + 0.2), 0, 0]; st.rKnee = [Math.max(0.06, c * 0.5 + 0.2), 0, 0];
        st.lSh = [-s * 0.38, 0, -0.14]; st.rSh = [s * 0.38, 0, 0.14];
      } else {
        const u = smooth((t - 0.84) / 0.16);
        const turnU = Math.min(1, u * 2);
        const sitU = Math.max(0, (u - 0.45) / 0.55);
        st.rootYaw = Math.PI * (1 - turnU);
        st.rootZ = -0.70 - sitU * 0.22;
        st.hipsY = 0.91 - sitU * 0.42;
        st.lHip = [-sitU * 1.52, 0, -0.05]; st.rHip = [-sitU * 1.52, 0, 0.05];
        st.lKnee = [sitU * 1.52, 0, 0]; st.rKnee = [sitU * 1.52, 0, 0];
      }
      break;
    }

    // ===== 5) BAL การทรงตัว (7 ท่า) =====
    case 'tandem_stand': {
      // ยืนต่อเท้าเป็นเส้นตรง (ส้นเท้าขวาชิดปลายเท้าซ้าย) ค้างนิ่งพร้อมทรงตัวเบาๆ
      applyChairHoldLeft(st);
      const swap = t > 0.78 ? smooth((t - 0.78) / 0.14) : 0;
      const frontAmt = 1 - swap * 2; // +1 เท้าขวานำ, -1 เท้าซ้ายนำ
      st.rHip = [-frontAmt * 0.22, 0, -0.09];
      st.lHip = [frontAmt * 0.22, 0, 0.09];
      st.rKnee = [0.06, 0, 0]; st.lKnee = [0.06, 0, 0];
      st.spineZ = Math.sin(t * Math.PI * 4) * 0.025;
      st.rSh = [0.04, 0, 0.24 + Math.sin(t * Math.PI * 4) * 0.04];
      break;
    }
    case 'tandem_walk': {
      // เดินต่อเท้าเป็นเส้นตรง ส้นเท้าชิดปลายเท้าทุกก้าว ข้างราวจับผนัง
      const ph = t * Math.PI * 4;
      const s = Math.sin(ph), c = Math.cos(ph);
      st.rootZ = -0.45 + t * 0.9;
      st.hipsY = 0.90 + Math.abs(s) * 0.025;
      st.lHip = [s * 0.30, 0, 0.09];
      st.rHip = [-s * 0.30, 0, -0.09];
      st.lKnee = [Math.max(0.05, -c * 0.38 + 0.14), 0, 0];
      st.rKnee = [Math.max(0.05, c * 0.38 + 0.14), 0, 0];
      st.lSh = [-0.22, 0, -0.48]; st.lEl = [-0.42, 0, 0];
      st.rSh = [0.04, 0, 0.26]; st.rEl = [-0.2, 0, 0];
      break;
    }
    case 'one_leg': {
      // ยืนขาเดียว ข้างเก้าอี้ ยกขาขวาขึ้นค้างไว้
      applyChairHoldLeft(st);
      const p = pulseHold(t, 0.18, 0.32, 0.74, 0.90);
      st.rootX = -p * 0.05; // ถ่ายน้ำหนักมาขาซ้ายที่ยืน
      st.rHip = [-p * 0.44, 0, 0.05];
      st.rKnee = [p * 0.92 + 0.04, 0, 0];
      st.rSh = [0.04, 0, 0.18 + p * 0.26];
      st.spineZ = Math.sin(t * Math.PI * 6) * 0.02 * p;
      break;
    }
    case 'knee_bend': {
      // ย่อเข่าตื้นๆ ส้นเท้าติดพื้น หลังตรง จับพนักเก้าอี้
      applyChairHoldFront(st);
      const p = pulseHold(t, 0.18, 0.40, 0.62, 0.92);
      st.hipsY = 0.91 - p * 0.16;
      st.rootZ = -p * 0.06;
      st.spineX = p * 0.20;
      st.neckX = -p * 0.14;
      st.lHip = [-p * 0.72, 0, -0.06];
      st.rHip = [-p * 0.72, 0, 0.06];
      st.lKnee = [p * 1.05 + 0.05, 0, 0];
      st.rKnee = [p * 1.05 + 0.05, 0, 0];
      st.lAnk = [-p * 0.34, 0, 0];
      st.rAnk = [-p * 0.34, 0, 0];
      break;
    }
    case 'heel_walk': {
      // เดินด้วยส้นเท้า (กระดกปลายเท้าค้างไว้ตลอด!)
      const ph = t * Math.PI * 4;
      const s = Math.sin(ph), c = Math.cos(ph);
      st.rootZ = -0.42 + t * 0.84;
      st.hipsY = 0.90 + Math.abs(s) * 0.02;
      st.lHip = [s * 0.28, 0, -0.03];
      st.rHip = [-s * 0.28, 0, 0.03];
      st.lKnee = [Math.max(0.04, -c * 0.28 + 0.12), 0, 0];
      st.rKnee = [Math.max(0.04, c * 0.28 + 0.12), 0, 0];
      st.lAnk = [-0.52, 0, 0]; // ปลายเท้ากระดกขึ้นชัดเจน!
      st.rAnk = [-0.52, 0, 0];
      st.lSh = [-0.22, 0, -0.48]; st.lEl = [-0.40, 0, 0];
      st.rSh = [s * 0.2, 0, 0.22];
      break;
    }
    case 'toe_walk': {
      // เดินด้วยปลายเท้า (เขย่งยกส้นเท้าค้างไว้ตลอด!)
      const ph = t * Math.PI * 4;
      const s = Math.sin(ph), c = Math.cos(ph);
      st.rootZ = -0.42 + t * 0.84;
      st.hipsY = 0.99 + Math.abs(s) * 0.02;
      st.lHip = [s * 0.28, 0, -0.03];
      st.rHip = [-s * 0.28, 0, 0.03];
      st.lKnee = [Math.max(0.04, -c * 0.30 + 0.12), 0, 0];
      st.rKnee = [Math.max(0.04, c * 0.30 + 0.12), 0, 0];
      st.lAnk = [0.54, 0, 0]; // เขย่งบนปลายเท้าชัดเจน!
      st.rAnk = [0.54, 0, 0];
      st.lSh = [-0.22, 0, -0.48]; st.lEl = [-0.40, 0, 0];
      st.rSh = [s * 0.2, 0, 0.22];
      break;
    }
    case 'heel_toe_back': {
      // เดินต่อเท้าถอยหลัง (ปลายเท้าชิดส้นเท้าเป็นเส้นตรง)
      const ph = t * Math.PI * 4;
      const s = Math.sin(ph), c = Math.cos(ph);
      st.rootZ = 0.45 - t * 0.9;
      st.hipsY = 0.90 + Math.abs(s) * 0.02;
      st.lHip = [-s * 0.28, 0, 0.09];
      st.rHip = [s * 0.28, 0, -0.09];
      st.lKnee = [Math.max(0.05, c * 0.34 + 0.14), 0, 0];
      st.rKnee = [Math.max(0.05, -c * 0.34 + 0.14), 0, 0];
      st.lSh = [-0.22, 0, -0.48]; st.lEl = [-0.42, 0, 0];
      st.rSh = [0.04, 0, 0.26];
      break;
    }

    // ===== 6) ท่านั่งเบาๆ ระดับ 0 (4 ท่า · seat_aerobic ใช้ร่วมด้านบนแล้ว) =====
    case 'seat_strength': {
      // ยกแขนสองข้างระดับอก + เหยียดขาตรงในท่านั่ง
      applySeatedBase(st);
      const p = pulseHold(t, 0.18, 0.38, 0.62, 0.92);
      st.rKnee = [1.52 * (1 - p) + 0.04, 0, 0];
      st.rAnk = [-p * 0.25, 0, 0];
      st.lSh = [-0.24 - p * 1.25, 0, -0.14];
      st.rSh = [-0.24 - p * 1.25, 0, 0.14];
      st.lEl = [-0.62 * (1 - p) - 0.12, 0, 0];
      st.rEl = [-0.62 * (1 - p) - 0.12, 0, 0];
      break;
    }
    case 'seat_balance': {
      // นั่งตัวตรงไม่เอนพิง ยกเท้าขวา-ซ้ายสลับกัน
      applySeatedBase(st);
      const liftR = pulseHold(t, 0.16, 0.30, 0.46, 0.56);
      const liftL = pulseHold(t, 0.58, 0.72, 0.86, 0.96);
      st.rHip = [-1.52 - liftR * 0.32, 0, 0.05];
      st.lHip = [-1.52 - liftL * 0.32, 0, -0.05];
      st.lSh = [-0.18, 0, -0.26]; st.lEl = [-0.72, 0, 0];
      st.rSh = [-0.18, 0, 0.26]; st.rEl = [-0.72, 0, 0];
      break;
    }
    case 'seat_stretch': {
      // หายใจลึกเปิดอก (0..0.32) -> เอียงคอยืดบ่าซ้าย-ขวา (0.32..1.0)
      applySeatedBase(st);
      const open = pulseHold(t, 0.04, 0.16, 0.26, 0.36);
      const tiltL = pulseHold(t, 0.36, 0.48, 0.60, 0.68);
      const tiltR = pulseHold(t, 0.68, 0.80, 0.92, 0.99);
      st.lSh = [-0.22 + open * 0.36, 0, -0.18 - open * 0.72];
      st.rSh = [-0.22 + open * 0.36, 0, 0.18 + open * 0.72];
      st.lEl = [-0.55 + open * 0.3, 0, 0];
      st.rEl = [-0.55 + open * 0.3, 0, 0];
      st.spineX = -open * 0.10;
      st.neckZ = (tiltL - tiltR) * 0.42;
      break;
    }
    default: {
      st.hipsY = 0.91 + s1 * 0.015;
    }
  }
  return st;
}

const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---------- ตัวเล่นคลิปแอนิเมชัน 3D สำหรับหน้าสาธิตท่าออกกำลังกาย ----------
export function mountExercise3D(container, guide, opts = {}) {
  if (!container || !guide || typeof window === 'undefined' || !window.WebGLRenderingContext) return null;

  let width = Math.max(220, container.clientWidth || 360);
  let height = Math.max(220, container.clientHeight || 280);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'ex3d-canvas';

  container.querySelector('.ex3d-canvas')?.remove();
  container.appendChild(renderer.domElement);
  container.classList.add('has-3d');

  const scene = new THREE.Scene();
  const envRT = createCoachEnv(renderer);
  scene.environment = envRT.texture;

  let currentGuide = guide;
  let camSpec = currentGuide.defaultCam || { yaw: 0.55, pitch: 0.16, dist: 4.55 };
  const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);

  // แสงสตูดิโอ 3 จุดสว่างสบายตา เห็นข้อต่อและเงาพื้นชัด
  const hemi = new THREE.HemisphereLight(0xfffdf6, 0x99b372, 0.88);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff9ee, 1.55);
  key.position.set(2.8, 4.8, 3.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -2.2; key.shadow.camera.right = 2.2;
  key.shadow.camera.top = 2.5; key.shadow.camera.bottom = -1.5;
  key.shadow.bias = -0.0005;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xe5f5c6, 0.78);
  rim.position.set(-2.6, 3.0, -2.6);
  scene.add(rim);

  // พื้นสตูดิโอรับเงา + วงกลมบอกพื้นที่ฝึก
  const extraDisposables = [];
  const floorShadow = new THREE.Mesh(
    new THREE.CircleGeometry(2.3, 48),
    new THREE.ShadowMaterial({ opacity: 0.22 }),
  );
  floorShadow.rotation.x = -Math.PI / 2;
  floorShadow.position.y = 0.002;
  floorShadow.receiveShadow = true;
  scene.add(floorShadow);
  extraDisposables.push(floorShadow.geometry, floorShadow.material);

  const floorDisc = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 48),
    new THREE.MeshStandardMaterial({ color: 0xe6efd6, roughness: 0.92, transparent: true, opacity: 0.72 }),
  );
  floorDisc.rotation.x = -Math.PI / 2;
  floorDisc.position.y = -0.002;
  floorDisc.receiveShadow = true;
  scene.add(floorDisc);
  extraDisposables.push(floorDisc.geometry, floorDisc.material);

  const rig = buildCoachRig();
  scene.add(rig.root);

  const props = buildProps();
  props.configure(guide.props);
  scene.add(props.group);

  // แสดงขวดน้ำเฉพาะท่า arm_curl
  const showBottle = guide.props === 'chair_bottle';
  rig.parts.rightArm.bottle.visible = showBottle;
  rig.parts.leftArm.bottle.visible = false;

  // กล้อง Orbit 360°
  let yaw = camSpec.yaw;
  let targetYaw = camSpec.yaw;
  let pitch = camSpec.pitch;
  let targetPitch = camSpec.pitch;
  let dist = camSpec.dist;
  let lookY = currentGuide.props === 'cones_2' ? 0.65 : 0.92;

  const updateCam = () => {
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch) * dist,
      lookY + Math.sin(pitch) * dist,
      Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    camera.lookAt(0, lookY, 0);
  };
  updateCam();

  let hostEl = container;
  let dragging = false, lx = 0, ly = 0, pid = null;
  const onDown = (e) => {
    if (e.target.closest('button')) return;
    dragging = true; lx = e.clientX; ly = e.clientY; pid = e.pointerId;
    try { hostEl.setPointerCapture(pid); } catch { /* ignore */ }
    hostEl.classList.add('is-dragging');
  };
  const onMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    lx = e.clientX; ly = e.clientY;
    targetYaw -= dx * 0.011;
    targetPitch = Math.max(-0.08, Math.min(0.68, targetPitch + dy * 0.005));
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    hostEl.classList.remove('is-dragging');
    if (pid !== null) { try { hostEl.releasePointerCapture(pid); } catch { /* ignore */ } pid = null; }
  };
  const bindHost = (el) => {
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  };
  const unbindHost = (el) => {
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onUp);
  };
  bindHost(hostEl);

  let ro = null;
  const onResize = () => {
    if (disposed) return;
    width = Math.max(220, hostEl.clientWidth || width);
    height = Math.max(220, hostEl.clientHeight || height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };
  if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(onResize); ro.observe(hostEl); }
  window.addEventListener('resize', onResize);

  let playing = opts.autoplay !== false;
  let speed = Number(opts.speed) || 1;
  let cycleLen = currentGuide.cycleSec || 5.6;
  let cycleTime = Number(opts.startProgress || 0) * cycleLen;
  let reps = 1;
  let lastStepIdx = -1;
  let lastNow = performance.now();
  let rafId = 0;
  let disposed = false;

  const applyPose = (st) => {
    const p = rig.parts;
    rig.root.position.set(st.rootX, st.rootY, st.rootZ);
    rig.root.rotation.y = st.rootYaw;
    p.hips.position.y = st.hipsY;
    p.hips.rotation.set(st.hipsRotX, st.hipsRotY, st.hipsRotZ);
    p.spine.rotation.set(st.spineX, st.spineY, st.spineZ);
    p.neck.rotation.set(st.neckX, st.neckY, st.neckZ);
    p.head.position.z = st.headZOff;
    p.leftArm.shoulder.rotation.set(...st.lSh);
    p.leftArm.elbow.rotation.set(...st.lEl);
    p.rightArm.shoulder.rotation.set(...st.rSh);
    p.rightArm.elbow.rotation.set(...st.rEl);
    p.leftLeg.hip.rotation.set(...st.lHip);
    p.leftLeg.knee.rotation.set(...st.lKnee);
    p.leftLeg.ankle.rotation.set(...st.lAnk);
    p.rightLeg.hip.rotation.set(...st.rHip);
    p.rightLeg.knee.rotation.set(...st.rKnee);
    p.rightLeg.ankle.rotation.set(...st.rAnk);
    rig.root.updateMatrixWorld(true);
    props.updateBand(p.leftArm.hand, p.rightArm.hand);
  };

  const emitPhase = (prog) => {
    let idx = 0;
    for (let i = 0; i < currentGuide.steps.length; i++) {
      if (prog >= currentGuide.steps[i].tStart) idx = i;
    }
    opts.onTick?.({ progress: prog, stepIndex: idx, stepChanged: idx !== lastStepIdx, reps });
    lastStepIdx = idx;
  };

  // เรนเดอร์เฟรมแรกทันที
  applyPose(evaluateExercise(currentGuide.id, (cycleTime % cycleLen) / cycleLen));
  emitPhase((cycleTime % cycleLen) / cycleLen);
  renderer.render(scene, camera);

  const loop = (now) => {
    if (disposed) return;
    rafId = requestAnimationFrame(loop);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;

    if (playing) {
      cycleTime += dt * speed;
      if (cycleTime >= cycleLen) {
        cycleTime -= cycleLen;
        reps += 1;
      }
    }
    const prog = (cycleTime % cycleLen) / cycleLen;
    applyPose(evaluateExercise(currentGuide.id, prog));
    emitPhase(prog);

    yaw = damp(yaw, targetYaw, 10, dt);
    pitch = damp(pitch, targetPitch, 10, dt);
    updateCam();
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(loop);

  const player = {
    setGuide(nextGuide, nextOpts = {}) {
      if (!nextGuide || disposed) return;
      currentGuide = nextGuide;
      camSpec = currentGuide.defaultCam || { yaw: 0.55, pitch: 0.16, dist: 4.55 };
      dist = camSpec.dist;
      lookY = currentGuide.props === 'cones_2' ? 0.65 : 0.92;
      yaw = targetYaw = camSpec.yaw;
      pitch = targetPitch = camSpec.pitch;
      cycleLen = currentGuide.cycleSec || 5.6;
      cycleTime = Number(nextOpts.startProgress || 0) * cycleLen;
      if (typeof nextOpts.autoplay === 'boolean') playing = nextOpts.autoplay;
      if (Number.isFinite(nextOpts.speed)) speed = nextOpts.speed;
      reps = 1;
      lastStepIdx = -1;
      props.configure(currentGuide.props);
      rig.parts.rightArm.bottle.visible = currentGuide.props === 'chair_bottle';
      rig.parts.leftArm.bottle.visible = false;
      updateCam();
      applyPose(evaluateExercise(currentGuide.id, (cycleTime % cycleLen) / cycleLen));
      emitPhase((cycleTime % cycleLen) / cycleLen);
      renderer.render(scene, camera);
    },
    attach(nextContainer) {
      if (!nextContainer || disposed) return;
      if (hostEl !== nextContainer) {
        unbindHost(hostEl);
        ro?.unobserve?.(hostEl);
        hostEl = nextContainer;
        bindHost(hostEl);
        ro?.observe?.(hostEl);
      }
      if (renderer.domElement.parentElement !== nextContainer) {
        nextContainer.querySelector('.ex3d-canvas')?.remove();
        nextContainer.appendChild(renderer.domElement);
      }
      nextContainer.classList.add('has-3d');
      onResize();
    },
    setPlaying(v) { playing = Boolean(v); return playing; },
    isPlaying() { return playing; },
    setSpeed(s) { speed = Math.max(0.25, Math.min(2, Number(s) || 1)); },
    rotateBy(rad) { targetYaw += rad; },
    setView(preset) {
      if (preset === 'front') { targetYaw = 0.08; targetPitch = 0.14; }
      else if (preset === 'side') { targetYaw = 1.28; targetPitch = 0.14; }
      else if (preset === 'back') { targetYaw = Math.PI; targetPitch = 0.16; }
      else { targetYaw = camSpec.yaw; targetPitch = camSpec.pitch; }
    },
    seekStep(idx) {
      const step = currentGuide.steps[idx];
      if (!step) return;
      const mid = (step.tStart + step.tEnd) * 0.5;
      cycleTime = mid * cycleLen;
      applyPose(evaluateExercise(currentGuide.id, mid));
      emitPhase(mid);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      activePlayers.delete(player);
      unbindHost(hostEl);
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      rig.dispose();
      props.dispose();
      envRT.dispose();
      for (const d of extraDisposables) { try { d.dispose?.(); } catch { /* ignore */ } }
      renderer.dispose();
      try { renderer.forceContextLoss?.(); } catch { /* ignore */ }
      renderer.domElement.remove();
      hostEl.classList.remove('has-3d', 'is-dragging');
    },
  };

  activePlayers.add(player);
  return player;
}
