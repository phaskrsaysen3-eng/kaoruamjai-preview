// ก้าวรวมใจ — ตัวละคร 3D สไตล์ฟิกเกอร์ (Three.js, self-hosted ทำงานออฟไลน์ได้ 100%)
// รองรับ 2 โหมด:
//   1. mode: 'walk'     — ฉากกำลังเดิน ขยับแขนขาเต็มรูปแบบตามจังหวะก้าว พร้อมหมุนดูมุมข้างได้
//   2. mode: 'showcase' — ฉากหน้าตัวละคร หมุนดูรอบตัว 360° (ลากนิ้ว/เมาส์ หรือกดปุ่มซ้าย-ขวา) + เปลี่ยนท่าทางได้ครบทุกท่า

import * as THREE from './vendor/three.module.min.js';

const PALETTE = {
  skin: 0xffc9a9,
  skinEar: 0xec9e89,
  hairMain: 0x543424,
  hairDark: 0x40261a,
  hairHi: 0x6b4430,
  hoodieCream: 0xf7f2e6,
  hoodiePocket: 0xece5d4,
  teal: 0x20544b,
  tealDark: 0x163d36,
  gold: 0xe7ad36,
  shoeWhite: 0xfbfcf9,
  shoeSole: 0xd9e0db,
  bookCover: 0x55840a,
  bookPage: 0xfffdf5,
};

const STAGE_PED = {
  1: { top: 0xdbe6c2, rim: 0xb7cc8f, glow: 0x73a617 },
  2: { top: 0xd8e5be, rim: 0xaac47c, glow: 0x55840a },
  3: { top: 0xe6d6b8, rim: 0xc9b080, glow: 0xb88b2e },
  4: { top: 0xd4dfd8, rim: 0x9cb8ac, glow: 0x3b7a6c },
  5: { top: 0xf2e3b4, rim: 0xd6b252, glow: 0xe5ab38 },
};

const activeInstances = new Set();

export function disposeAllChar3D() {
  for (const inst of [...activeInstances]) {
    try { inst.dispose(); } catch { /* ignore */ }
  }
  activeInstances.clear();
}

export function isWebGLAvailable() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch {
    return false;
  }
}

// ---------- สร้าง Studio Softbox Environment แบบ Procedural (ไม่พึ่งไฟล์ HDR ภายนอก) ----------
function createStudioEnv(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xeef4e3);

  const panelGeo = new THREE.PlaneGeometry(1, 1);
  const addPanel = (color, intensity, pos, scale, rot) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide });
    const m = new THREE.Mesh(panelGeo, mat);
    m.position.set(...pos);
    m.scale.set(...scale);
    m.rotation.set(...rot);
    envScene.add(m);
  };
  // Softbox ด้านบน + ซ้าย + ขวา + Rim ด้านหลัง
  addPanel(0xfffdf6, 2.2, [0, 6, 1], [8, 8, 1], [Math.PI / 2, 0, 0]);
  addPanel(0xfff5e4, 1.5, [6, 2.5, 3], [6, 5, 1], [0, -Math.PI / 2.6, 0]);
  addPanel(0xdff1e9, 1.2, [-6, 2, 2], [6, 5, 1], [0, Math.PI / 2.6, 0]);
  addPanel(0xd7eda8, 1.6, [0, 3, -6], [7, 4, 1], [0, 0, 0]);
  addPanel(0xc8d8b0, 0.7, [0, -5, 0], [10, 10, 1], [-Math.PI / 2, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.02);
  panelGeo.dispose();
  envScene.traverse((o) => { if (o.isMesh) o.material.dispose(); });
  pmrem.dispose();
  return rt;
}

// ---------- วาดใบหน้าตัวละคร 2D ความละเอียดสูงลง CanvasTexture (เปลี่ยนสีหน้า + กะพริบตาได้) ----------
function drawFaceCanvas(canvas, expr = 'smile') {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // พื้นผิวสีเนื้ออุ่นละมุน (สมจริงไม่ซีดใต้แสง ACESFilmic)
  ctx.fillStyle = '#FFC9A9';
  ctx.fillRect(0, 0, w, h);

  // จุดศูนย์กลางใบหน้า (วางดวงตากลมโตช่วงครึ่งล่างของหัวแบบสัดส่วนจิบิ main.png)
  const cx = w * 0.5;
  const eyeY = h * 0.545;
  const eyeDx = w * 0.068;

  // แก้มชมพูระเรื่อ (airbrushed blush)
  const drawBlush = (x, y, rx, ry, alpha) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    g.addColorStop(0, `rgba(240, 114, 102, ${alpha})`);
    g.addColorStop(1, 'rgba(240, 114, 102, 0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  const blushAlpha = expr === 'cute' || expr === 'happy' ? 0.58 : 0.44;
  drawBlush(cx - eyeDx * 1.24, eyeY + h * 0.068, w * 0.048, h * 0.040, blushAlpha);
  drawBlush(cx + eyeDx * 1.24, eyeY + h * 0.068, w * 0.048, h * 0.040, blushAlpha);

  // คิ้ว
  const drawBrow = (side) => {
    const x = cx + side * eyeDx;
    const by = eyeY - h * 0.088;
    ctx.strokeStyle = '#4A2C1D';
    ctx.lineWidth = Math.max(7, w * 0.0085);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (expr === 'angry') {
      ctx.moveTo(x - side * w * 0.025, by + h * 0.015);
      ctx.quadraticCurveTo(x, by - h * 0.005, x + side * w * 0.028, by - h * 0.014);
    } else if (expr === 'sad') {
      ctx.moveTo(x - side * w * 0.024, by - h * 0.012);
      ctx.quadraticCurveTo(x, by - h * 0.004, x + side * w * 0.026, by + h * 0.014);
    } else if (expr === 'think') {
      const lift = side > 0 ? -h * 0.012 : h * 0.004;
      ctx.moveTo(x - w * 0.024, by + lift);
      ctx.quadraticCurveTo(x, by - h * 0.016 + lift, x + w * 0.024, by + lift);
    } else {
      ctx.moveTo(x - w * 0.024, by + h * 0.004);
      ctx.quadraticCurveTo(x, by - h * 0.016, x + w * 0.024, by + h * 0.004);
    }
    ctx.stroke();
  };
  drawBrow(-1);
  drawBrow(1);

  // ตา
  const drawEye = (side) => {
    const x = cx + side * eyeDx;
    const y = eyeY;

    if (expr === 'happy') {
      // ตายิ้มหยี ^ ^ แบบรูป happy.png
      ctx.strokeStyle = '#331E15';
      ctx.lineWidth = w * 0.011;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + h * 0.014, w * 0.028, Math.PI * 1.14, Math.PI * 1.86);
      ctx.stroke();
      return;
    }

    if (expr === 'sleep' || expr === 'blink') {
      // หลับตา / กะพริบตา
      ctx.strokeStyle = '#382217';
      ctx.lineWidth = w * 0.0085;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y - h * 0.006, w * 0.026, Math.PI * 0.16, Math.PI * 0.84);
      ctx.stroke();
      return;
    }

    const rx = w * 0.042;
    const ry = h * 0.074;

    // ตาขาว
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // ม่านตาสีน้ำตาลเข้มอุ่น (ไล่เฉดแบบอนิเมะน่ารัก)
    const lookX = expr === 'think' ? w * 0.008 : 0;
    const lookY = expr === 'think' ? -h * 0.008 : 0;
    const irisX = x + lookX;
    const irisY = y + h * 0.003 + lookY;
    const irx = rx * 0.78;
    const iry = ry * 0.84;

    const grad = ctx.createLinearGradient(irisX, irisY - iry, irisX, irisY + iry);
    grad.addColorStop(0, '#2B160E');
    grad.addColorStop(0.55, '#4A2819');
    grad.addColorStop(1, '#78462C');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(irisX, irisY, irx, iry, 0, 0, Math.PI * 2);
    ctx.fill();

    // รูม่านตา
    ctx.fillStyle = '#1E0E08';
    ctx.beginPath();
    ctx.ellipse(irisX, irisY - iry * 0.05, irx * 0.5, iry * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();

    // แสงสะท้อนในตา (Catchlight 2 จุด)
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(irisX - irx * 0.34, irisY - iry * 0.34, irx * 0.28, iry * 0.24, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(irisX + irx * 0.3, irisY + iry * 0.32, irx * 0.14, 0, Math.PI * 2);
    ctx.fill();

    // ขอบขนตาบนหนาโค้งสวย
    ctx.strokeStyle = '#2B1810';
    ctx.lineWidth = w * 0.0095;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 1.03, ry * 1.01, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // ขอบตาล่างบางๆ
    ctx.strokeStyle = 'rgba(74,44,29,0.45)';
    ctx.lineWidth = w * 0.0032;
    ctx.beginPath();
    ctx.ellipse(x, y, rx * 0.96, ry * 0.98, 0, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();
  };
  drawEye(-1);
  drawEye(1);

  // ปาก
  const my = eyeY + h * 0.095;
  if (expr === 'smile' || expr === 'happy' || expr === 'walk') {
    const mw = expr === 'happy' ? w * 0.037 : w * 0.032;
    const mh = expr === 'happy' ? h * 0.052 : h * 0.044;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - mw, my - mh * 0.28);
    ctx.quadraticCurveTo(cx, my - mh * 0.42, cx + mw, my - mh * 0.28);
    ctx.quadraticCurveTo(cx + mw * 0.82, my + mh * 0.95, cx, my + mh * 0.95);
    ctx.quadraticCurveTo(cx - mw * 0.82, my + mh * 0.95, cx - mw, my - mh * 0.28);
    ctx.closePath();
    ctx.fillStyle = '#C9564B';
    ctx.fill();
    ctx.clip();

    // ลิ้นสีชมพูอุ่น
    ctx.fillStyle = '#F38B7E';
    ctx.beginPath();
    ctx.ellipse(cx, my + mh * 0.72, mw * 0.72, mh * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // ฟันขาวบางด้านบน
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(cx - mw * 0.78, my - mh * 0.4, mw * 1.56, mh * 0.26);
    ctx.restore();

    // เส้นขอบปาก
    ctx.strokeStyle = '#6B2E26';
    ctx.lineWidth = w * 0.0042;
    ctx.beginPath();
    ctx.moveTo(cx - mw, my - mh * 0.28);
    ctx.quadraticCurveTo(cx, my - mh * 0.42, cx + mw, my - mh * 0.28);
    ctx.quadraticCurveTo(cx + mw * 0.82, my + mh * 0.95, cx, my + mh * 0.95);
    ctx.quadraticCurveTo(cx - mw * 0.82, my + mh * 0.95, cx - mw, my - mh * 0.28);
    ctx.stroke();
  } else if (expr === 'sleep') {
    ctx.fillStyle = '#E0867B';
    ctx.beginPath();
    ctx.ellipse(cx, my + h * 0.008, w * 0.011, h * 0.014, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expr === 'cute') {
    // ปากแมวน่ารัก :3
    ctx.strokeStyle = '#5E2E26';
    ctx.lineWidth = w * 0.0055;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.022, my + h * 0.004);
    ctx.quadraticCurveTo(cx - w * 0.01, my + h * 0.022, cx, my + h * 0.004);
    ctx.quadraticCurveTo(cx + w * 0.01, my + h * 0.022, cx + w * 0.022, my + h * 0.004);
    ctx.stroke();
  } else if (expr === 'sad' || expr === 'angry') {
    ctx.strokeStyle = '#5E2E26';
    ctx.lineWidth = w * 0.0058;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.02, my + h * 0.015);
    ctx.quadraticCurveTo(cx, my - h * 0.006, cx + w * 0.02, my + h * 0.015);
    ctx.stroke();
  } else {
    // think / calm smile
    ctx.strokeStyle = '#5E2E26';
    ctx.lineWidth = w * 0.0055;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.018, my + h * 0.006);
    ctx.quadraticCurveTo(cx, my + h * 0.018, cx + w * 0.02, my + h * 0.002);
    ctx.stroke();
  }
}

// ---------- Helper สร้างปอยผมทรงเรียวยาวโค้งแนบศีรษะ (สไตล์ฟิกเกอร์ Nendoroid เรียบเนียนไม่เป็นปุ่ม) ----------
function makeHairLockGeo(length = 0.34, width = 0.13, depth = 0.055, curveZ = 0.075, bendX = 0) {
  const geo = new THREE.SphereGeometry(1, 14, 16);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i); // -1 = ปลายผมเรียวด้านล่าง, +1 = โคนผมซ่อนในกระหม่อมด้านบน
    let z = pos.getZ(i);
    const t = (y + 1) * 0.5; // 0 = tip (bottom), 1 = root (top)
    // ปลายผมเรียวแหลมมน โคนผมแบนเนียนกลืนเข้าทรงผมหลัก
    const wProf = Math.pow(t, 0.58) * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.92 + 0.06);
    const dProf = Math.pow(t, 0.65) * Math.sin(t * Math.PI * 0.88 + 0.08);
    x = x * width * wProf + Math.pow(1 - t, 1.7) * bendX;
    z = z * depth * dProf - Math.pow(1 - t, 1.85) * curveZ;
    y = (t - 0.5) * length;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeCrownGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.048, -0.032);
  s.lineTo(-0.056, 0.022);
  s.lineTo(-0.022, -0.002);
  s.lineTo(0, 0.036);
  s.lineTo(0.022, -0.002);
  s.lineTo(0.056, 0.022);
  s.lineTo(0.048, -0.032);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004, bevelSegments: 2 });
  geo.center();
  return geo;
}

function makeSneaker(mats, side) {
  const shoe = new THREE.Group();

  // พื้นรองเท้ายางหนาโค้งมน
  const soleGeo = new THREE.CapsuleGeometry(0.095, 0.135, 10, 18);
  soleGeo.rotateX(Math.PI / 2);
  soleGeo.scale(1.06, 0.44, 1.04);
  const sole = new THREE.Mesh(soleGeo, mats.shoeSole);
  sole.position.set(0, 0.042, 0.032);
  sole.castShadow = true;
  sole.receiveShadow = true;
  shoe.add(sole);

  // ตัวรองเท้าสีขาว
  const vampGeo = new THREE.CapsuleGeometry(0.088, 0.115, 10, 18);
  vampGeo.rotateX(Math.PI / 2);
  vampGeo.scale(1.02, 0.78, 1.0);
  const vamp = new THREE.Mesh(vampGeo, mats.shoeWhite);
  vamp.position.set(0, 0.092, 0.028);
  vamp.castShadow = true;
  shoe.add(vamp);

  // หัวรองเท้าทรงมนอ้วนสไตล์ฟิกเกอร์
  const toe = new THREE.Mesh(new THREE.SphereGeometry(0.092, 18, 14), mats.shoeWhite);
  toe.scale.set(1.02, 0.72, 1.05);
  toe.position.set(0, 0.088, 0.105);
  toe.castShadow = true;
  shoe.add(toe);

  // ส้นและขอบข้อเท้าสีเขียวเข้ม (แบบรองเท้าใน main.png)
  const heelGeo = new THREE.CylinderGeometry(0.082, 0.094, 0.115, 18, 1, false, Math.PI * 0.48, Math.PI * 1.04);
  const heel = new THREE.Mesh(heelGeo, mats.teal);
  heel.position.set(0, 0.108, -0.022);
  heel.castShadow = true;
  shoe.add(heel);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.024, 10, 20), mats.teal);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.16, -0.018);
  shoe.add(collar);

  // ลิ้นรองเท้าสีขาว + เชือกรองเท้า 3 เส้น
  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.068, 0.024), mats.shoeWhite);
  tongue.position.set(0, 0.155, 0.048);
  tongue.rotation.x = -0.35;
  shoe.add(tongue);

  for (let i = 0; i < 3; i++) {
    const lace = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.068, 4, 8), mats.shoeWhite);
    lace.rotation.z = Math.PI / 2;
    lace.position.set(0, 0.132 - i * 0.012, 0.056 + i * 0.024);
    shoe.add(lace);
  }

  // แถบข้างรองเท้าสีเขียวเข้มเล็กๆ
  const accent = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.04, 0.075), mats.teal);
  accent.position.set(side * 0.088, 0.092, -0.005);
  shoe.add(accent);

  return shoe;
}

// ---------- ประกอบร่างตัวละครผู้ชาย 3D ครบทุกข้อต่อ ----------
function buildBoyRig(stageNum = 3) {
  const disposables = [];
  const track = (obj) => { disposables.push(obj); return obj; };

  const faceCanvas = document.createElement('canvas');
  faceCanvas.width = 1024;
  faceCanvas.height = 512;
  drawFaceCanvas(faceCanvas, 'smile');
  const faceTex = track(new THREE.CanvasTexture(faceCanvas));
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 4;

  const mats = {
    skin: track(new THREE.MeshStandardMaterial({ color: PALETTE.skin, roughness: 0.56, metalness: 0.02 })),
    skinEar: track(new THREE.MeshStandardMaterial({ color: PALETTE.skinEar, roughness: 0.62, metalness: 0.01 })),
    face: track(new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.48, metalness: 0.02 })),
    hairMain: track(new THREE.MeshStandardMaterial({ color: PALETTE.hairMain, roughness: 0.62, metalness: 0.04 })),
    hairDark: track(new THREE.MeshStandardMaterial({ color: PALETTE.hairDark, roughness: 0.68, metalness: 0.03 })),
    hairHi: track(new THREE.MeshStandardMaterial({ color: PALETTE.hairHi, roughness: 0.55, metalness: 0.05 })),
    cream: track(new THREE.MeshStandardMaterial({ color: PALETTE.hoodieCream, roughness: 0.72, metalness: 0.02 })),
    pocket: track(new THREE.MeshStandardMaterial({ color: PALETTE.hoodiePocket, roughness: 0.76, metalness: 0.02 })),
    teal: track(new THREE.MeshStandardMaterial({ color: PALETTE.teal, roughness: 0.66, metalness: 0.03 })),
    tealDark: track(new THREE.MeshStandardMaterial({ color: PALETTE.tealDark, roughness: 0.7, metalness: 0.03 })),
    gold: track(new THREE.MeshStandardMaterial({ color: PALETTE.gold, roughness: 0.3, metalness: 0.65 })),
    shoeWhite: track(new THREE.MeshStandardMaterial({ color: PALETTE.shoeWhite, roughness: 0.45, metalness: 0.03 })),
    shoeSole: track(new THREE.MeshStandardMaterial({ color: PALETTE.shoeSole, roughness: 0.75, metalness: 0.02 })),
    bookCover: track(new THREE.MeshStandardMaterial({ color: PALETTE.bookCover, roughness: 0.55, metalness: 0.05 })),
    bookPage: track(new THREE.MeshStandardMaterial({ color: PALETTE.bookPage, roughness: 0.85, metalness: 0.0 })),
  };

  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.set(0, 0.55, 0);
  root.add(hips);

  // สะโพกกางเกงเชื่อมขาซ้าย-ขวา (กันช่องว่างเวลาหมุน 360° หรือก้าวกว้าง)
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.245, 22, 16), mats.teal);
  pelvis.scale.set(1.12, 0.72, 0.92);
  pelvis.position.set(0, 0.02, 0);
  pelvis.castShadow = true;
  hips.add(pelvis);

  // ---------- ลำตัว (เสื้อฮู้ดครีม-เขียวเข้ม + กระเป๋าหน้า + ฮู้ดหลัง + มงกุฎทอง) ----------
  const torso = new THREE.Group();
  torso.position.set(0, 0.06, 0);
  hips.add(torso);

  // ขอบเอวเสื้อฮู้ดสีเขียวเข้ม
  const hemBand = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.285, 0.095, 26), mats.tealDark);
  hemBand.scale.set(1.06, 1, 0.88);
  hemBand.position.set(0, 0.04, 0);
  hemBand.castShadow = true;
  torso.add(hemBand);

  // ตัวเสื้อฮู้ดทรงอ้วนกลมสไตล์ฟิกเกอร์ (LatheGeometry)
  const bodyPts = [
    new THREE.Vector2(0.01, 0.06),
    new THREE.Vector2(0.295, 0.07),
    new THREE.Vector2(0.328, 0.16),
    new THREE.Vector2(0.315, 0.30),
    new THREE.Vector2(0.278, 0.44),
    new THREE.Vector2(0.228, 0.53),
    new THREE.Vector2(0.135, 0.57),
    new THREE.Vector2(0.01, 0.58),
  ];
  const bodyGeo = new THREE.LatheGeometry(bodyPts, 32);
  bodyGeo.scale(1.04, 1, 0.88);
  const bodyMesh = new THREE.Mesh(bodyGeo, mats.cream);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  torso.add(bodyMesh);

  // กระเป๋าจิงโจ้ด้านหน้าเสื้อฮู้ด
  const pocketGeo = new THREE.BoxGeometry(0.30, 0.165, 0.065, 4, 4, 2);
  const pPos = pocketGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const px = pPos.getX(i);
    const py = pPos.getY(i);
    const pz = pPos.getZ(i);
    const topPinch = py > 0 ? 0.78 : 1.02;
    const curveZ = -Math.pow(px / 0.18, 2) * 0.032;
    pPos.setXYZ(i, px * topPinch, py, pz + curveZ);
  }
  pocketGeo.computeVertexNormals();
  const pocket = new THREE.Mesh(pocketGeo, mats.pocket);
  pocket.position.set(0, 0.19, 0.255);
  pocket.castShadow = true;
  torso.add(pocket);

  // ปกฮู้ดรอบคอสีเขียวเข้ม + ชิ้นฮู้ดพับด้านหลัง (สวยทุกมุม 360°)
  const hoodCollar = new THREE.Mesh(new THREE.TorusGeometry(0.195, 0.064, 14, 28), mats.teal);
  hoodCollar.rotation.x = Math.PI / 2 + 0.12;
  hoodCollar.scale.set(1.08, 0.96, 1.0);
  hoodCollar.position.set(0, 0.535, -0.01);
  hoodCollar.castShadow = true;
  torso.add(hoodCollar);

  const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.225, 22, 16), mats.teal);
  hoodBack.scale.set(1.12, 0.88, 0.72);
  hoodBack.position.set(0, 0.44, -0.195);
  hoodBack.rotation.x = 0.24;
  hoodBack.castShadow = true;
  torso.add(hoodBack);

  // แผ่นไหล่แร็กแลนสีเขียวเข้มด้านบน
  const yokeGeo = new THREE.SphereGeometry(0.278, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.34);
  yokeGeo.scale(1.08, 0.84, 0.92);
  const yoke = new THREE.Mesh(yokeGeo, mats.teal);
  yoke.position.set(0, 0.355, -0.015);
  torso.add(yoke);

  // เชือกดึงฮู้ด 2 เส้น + ปมเชือกด้านหน้า
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.072, 0.505, 0.185),
      new THREE.Vector3(side * 0.082, 0.415, 0.258),
      new THREE.Vector3(side * 0.080, 0.325, 0.278),
    ]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.014, 8, false), mats.tealDark);
    cord.castShadow = true;
    torso.add(cord);

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), mats.tealDark);
    knot.position.set(side * 0.080, 0.318, 0.278);
    torso.add(knot);
  }

  // มงกุฎทอง 3 มิติที่อกซ้าย (เอกลักษณ์ของตัวละครก้าวรวมใจ!)
  const crown = new THREE.Mesh(makeCrownGeo(), mats.gold);
  crown.position.set(0.145, 0.365, 0.258);
  crown.rotation.y = 0.42;
  crown.rotation.x = -0.12;
  torso.add(crown);

  // ---------- คอ + ศีรษะ + หน้า + ผมฟู 3 มิติ ----------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.59, 0.01);
  torso.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.115, 0.12, 18), mats.skin);
  neck.position.set(0, 0.03, 0);
  headGroup.add(neck);

  // ปั้นรูปทรงหัวจิบิ (แก้มยุ้ยนิดๆ คางมนละมุน)
  // phiStart = -Math.PI/2 ทำให้ u=0.5 ตรงกับ +Z (หน้าตรงเป๊ะ) และรอยต่อ UV ซ่อนใต้ผมด้านหลัง
  const headGeo = new THREE.SphereGeometry(0.455, 48, 36, -Math.PI / 2, Math.PI * 2);
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    let z = hPos.getZ(i);
    // แก้มป่องน่ารักช่วงล่าง + คางมนเล็กน้อย
    const cheek = Math.exp(-Math.pow((y + 0.11) / 0.19, 2));
    x *= 1.04 + cheek * 0.065;
    z *= 0.98 + (z > 0 ? cheek * 0.03 : 0);
    if (y < -0.26) y = -0.26 + (y + 0.26) * 0.84;
    hPos.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();
  const headMesh = new THREE.Mesh(headGeo, mats.face);
  headMesh.position.set(0, 0.455, 0);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // จมูกกลมเล็กน่ารัก
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.023, 12, 10), mats.skin);
  nose.scale.set(1.1, 0.85, 0.78);
  nose.position.set(0, 0.365, 0.445);
  headGroup.add(nose);

  // หู 2 ข้างพร้อมร่องหูสีชมพูอุ่น (โผล่ออกมาข้างหน้าชัดเจนเหมือน main.png)
  for (const side of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(side * 0.472, 0.365, 0.045);
    earGroup.rotation.y = side * 0.22;
    earGroup.rotation.z = -side * 0.14;
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.094, 16, 14), mats.skin);
    ear.scale.set(0.64, 1.08, 0.88);
    ear.castShadow = true;
    earGroup.add(ear);
    const earIn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), mats.skinEar);
    earIn.scale.set(0.5, 0.9, 0.6);
    earIn.position.set(side * 0.015, -0.005, 0.030);
    earGroup.add(earIn);
    headGroup.add(earGroup);
  }

  // ---------- ผมสีน้ำตาลฟูเรียบเนียนสไตล์ฟิกเกอร์ (เปิดหน้าชัดเจน สวยรอบ 360°) ----------
  const hairGroup = new THREE.Group();
  hairGroup.position.set(0, 0.455, 0);
  headGroup.add(hairGroup);

  // ทรงผมหลักอวบมนด้านบน-ข้าง-หลัง (กลมกลืนไร้ปุ่ม)
  const capGeo = new THREE.SphereGeometry(0.505, 42, 32, 0, Math.PI * 2, 0, Math.PI * 0.52);
  capGeo.scale(1.08, 1.03, 1.06);
  const cap = new THREE.Mesh(capGeo, mats.hairMain);
  cap.rotation.x = -0.34;
  cap.position.set(0, 0.085, -0.045);
  cap.castShadow = true;
  hairGroup.add(cap);

  // ผมด้านหลังปิดท้ายทอยเรียบโค้งสวยเวลาหมุน 180° (ไม่ทะลุใต้คาง)
  const backMass = new THREE.Mesh(new THREE.SphereGeometry(0.47, 32, 24), mats.hairMain);
  backMass.scale.set(1.06, 0.92, 0.78);
  backMass.position.set(0, 0.04, -0.185);
  backMass.castShadow = true;
  hairGroup.add(backMass);

  // Helper วางช่อผมโค้งแนบศีรษะ
  const addLock = (len, w, d, curveZ, bendX, pos, rot, mat = mats.hairMain, parent = hairGroup) => {
    const m = new THREE.Mesh(makeHairLockGeo(len, w, d, curveZ, bendX), mat);
    m.position.set(...pos);
    m.rotation.set(...rot);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  // หน้าม้าปาดลงเหนือคิ้ว (โคนซ่อนกลมกลืนในทรงผมหลัก ปลายผมพลิ้วลงเหนือคิ้วแบบ main.png)
  addLock(0.32, 0.13, 0.068, 0.075, -0.05, [-0.27, 0.17, 0.42], [0.22, -0.52, -0.22], mats.hairMain);
  addLock(0.34, 0.14, 0.072, 0.085, -0.06, [-0.14, 0.19, 0.475], [0.20, -0.24, -0.14], mats.hairMain);
  addLock(0.32, 0.135, 0.070, 0.085, -0.05, [-0.01, 0.20, 0.49], [0.18, 0.02, -0.12], mats.hairMain);
  addLock(0.28, 0.11, 0.064, 0.08, 0.05, [0.17, 0.21, 0.465], [0.20, 0.30, 0.18], mats.hairMain);
  addLock(0.32, 0.13, 0.068, 0.075, 0.05, [0.29, 0.17, 0.415], [0.22, 0.54, 0.22], mats.hairMain);

  // จอนและช่อผมข้างกรอบหน้า 2 ฝั่ง (เปิดใบหูด้านหน้าให้เห็นชัด)
  for (const side of [-1, 1]) {
    addLock(0.34, 0.125, 0.065, 0.07, side * 0.04, [side * 0.43, 0.15, 0.25], [0.14, side * 0.92, side * 0.16], mats.hairMain);
    addLock(0.42, 0.145, 0.072, 0.06, side * 0.03, [side * 0.49, 0.09, -0.07], [0.06, side * 1.52, side * 0.12], mats.hairMain);
    addLock(0.42, 0.145, 0.072, 0.06, side * 0.02, [side * 0.42, 0.05, -0.27], [-0.06, side * 2.04, side * 0.10], mats.hairMain);
  }

  // ช่อผมท้ายทอยด้านหลังโค้งเรียงสวยรอบ 360°
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.38;
    const x = Math.sin(a) * 0.44;
    const z = -Math.cos(a) * 0.46;
    addLock(0.40, 0.15, 0.072, 0.06, -i * 0.02, [x, 0.04, z], [-0.12, Math.PI - a, -i * 0.04], mats.hairMain);
  }

  // ปอยผมกระดกน่ารักบนหัว (ขยับตามแรงกระเด้งตอนเดิน!)
  const ahoge = new THREE.Group();
  ahoge.position.set(0.02, 0.56, -0.02);
  hairGroup.add(ahoge);
  const wispy1 = new THREE.Mesh(makeHairLockGeo(0.22, 0.068, 0.042, 0.075, 0.04), mats.hairMain);
  wispy1.position.set(-0.02, 0.02, 0.01);
  wispy1.rotation.set(0.22, 0.15, 2.48);
  ahoge.add(wispy1);
  const wispy2 = new THREE.Mesh(makeHairLockGeo(0.17, 0.055, 0.036, 0.06, -0.03), mats.hairMain);
  wispy2.position.set(0.05, 0.01, -0.02);
  wispy2.rotation.set(-0.18, -0.25, -2.38);
  ahoge.add(wispy2);

  // ---------- แขน 2 ข้าง (ไหล่เขียวเข้ม + แขนครีม + ข้อมือเขียวเข้ม + มือกลมมีนิ้วโป้ง) ----------
  function buildArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.315, 0.455, 0);
    torso.add(shoulder);

    // หัวไหล่สีเขียวเข้ม
    const capS = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 14), mats.teal);
    capS.scale.set(1.05, 1.0, 0.96);
    capS.castShadow = true;
    shoulder.add(capS);

    // ต้นแขน (ด้านนอกเขียวเข้ม ด้านในครีม)
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.086, 0.125, 8, 16), mats.cream);
    upper.position.set(side * 0.015, -0.105, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const outerStripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.135, 6, 12), mats.teal);
    outerStripe.position.set(side * 0.048, -0.095, -0.01);
    shoulder.add(outerStripe);

    const elbow = new THREE.Group();
    elbow.position.set(side * 0.018, -0.205, 0);
    shoulder.add(elbow);

    // ปลายแขนครีม
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.115, 8, 16), mats.cream);
    fore.position.set(0, -0.082, 0);
    fore.castShadow = true;
    elbow.add(fore);

    // ขอบแขนเสื้อเขียวเข้มหนา
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.082, 0.068, 16), mats.teal);
    cuff.position.set(0, -0.165, 0);
    cuff.castShadow = true;
    elbow.add(cuff);

    // มือจิบิกลมนุ่มพร้อมนิ้วโป้ง
    const hand = new THREE.Group();
    hand.position.set(0, -0.232, 0.008);
    elbow.add(hand);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 14), mats.skin);
    palm.scale.set(0.95, 1.06, 0.88);
    palm.castShadow = true;
    hand.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.036, 6, 10), mats.skin);
    thumb.position.set(-side * 0.056, 0.012, 0.032);
    thumb.rotation.z = side * 0.65;
    thumb.rotation.x = 0.25;
    hand.add(thumb);

    return { shoulder, elbow, hand };
  }
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // ---------- หนังสือจิ๋ว 3D (โผล่เฉพาะท่า 'read') ----------
  const book = new THREE.Group();
  book.position.set(0, 0.24, 0.42);
  book.rotation.x = -0.52;
  book.visible = false;
  const coverL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.018), mats.bookCover);
  coverL.position.set(-0.085, 0, 0);
  coverL.rotation.y = 0.24;
  const coverR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.018), mats.bookCover);
  coverR.position.set(0.085, 0, 0);
  coverR.rotation.y = -0.24;
  const pageL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, 0.014), mats.bookPage);
  pageL.position.set(-0.082, 0, 0.014);
  pageL.rotation.y = 0.24;
  const pageR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.20, 0.014), mats.bookPage);
  pageR.position.set(0.082, 0, 0.014);
  pageR.rotation.y = -0.24;
  book.add(coverL, coverR, pageL, pageR);
  torso.add(book);

  // ---------- ขา 2 ข้าง (กางเกงวอร์มเขียวเข้ม + ข้อเท้า + รองเท้าผ้าใบขาว-เขียว) ----------
  function buildLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, -0.02, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.135, 8, 16), mats.teal);
    thigh.position.set(0, -0.10, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.215, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.125, 8, 16), mats.teal);
    shin.position.set(0, -0.085, 0);
    shin.castShadow = true;
    knee.add(shin);

    // ขาจั๊มพ์กางเกง
    const ankleCuff = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.024, 10, 18), mats.tealDark);
    ankleCuff.rotation.x = Math.PI / 2;
    ankleCuff.position.set(0, -0.165, 0);
    knee.add(ankleCuff);

    const ankle = new THREE.Group();
    ankle.position.set(0, -0.315, 0);
    knee.add(ankle);

    const shoe = makeSneaker(mats, side);
    ankle.add(shoe);

    return { hip, knee, ankle };
  }
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // ---------- แท่นยืน / ลู่เดิน (ขึ้นอยู่กับ stage) ----------
  const pedColor = STAGE_PED[stageNum] || STAGE_PED[3];
  const pedGroup = new THREE.Group();

  const pedBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.76, 0.84, 0.11, 48),
    track(new THREE.MeshStandardMaterial({ color: pedColor.top, roughness: 0.72, metalness: 0.04 })),
  );
  pedBase.position.y = -0.058;
  pedBase.receiveShadow = true;
  pedGroup.add(pedBase);

  const pedRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.026, 12, 52),
    track(new THREE.MeshStandardMaterial({
      color: pedColor.rim,
      emissive: new THREE.Color(pedColor.glow),
      emissiveIntensity: stageNum >= 5 ? 0.35 : 0.08,
      roughness: stageNum >= 5 ? 0.32 : 0.55,
      metalness: stageNum >= 5 ? 0.55 : 0.1,
    })),
  );
  pedRim.rotation.x = Math.PI / 2;
  pedRim.position.y = -0.005;
  pedGroup.add(pedRim);

  // เปลี่ยนสีหน้า (วาดซ้ำเฉพาะตอนเปลี่ยน expression จริงๆ)
  let currentExpr = 'smile';
  const setExpression = (expr) => {
    if (expr === currentExpr) return;
    currentExpr = expr;
    drawFaceCanvas(faceCanvas, expr);
    faceTex.needsUpdate = true;
  };

  // เก็บ Geometry ทั้งหมดเพื่อ dispose สะอาดเมื่อปิดฉาก
  root.traverse((o) => { if (o.isMesh && o.geometry) disposables.push(o.geometry); });
  pedGroup.traverse((o) => { if (o.isMesh && o.geometry) disposables.push(o.geometry); });

  return {
    root,
    pedGroup,
    parts: { hips, torso, headGroup, ahoge, leftArm, rightArm, leftLeg, rightLeg, book },
    setExpression,
    dispose() {
      for (const d of disposables) {
        try { d.dispose?.(); } catch { /* ignore */ }
      }
    },
  };
}

// ---------- เป้าหมายท่าทาง 3D สำหรับทุก pose ----------
// หมายเหตุแกนหมุนแขน (กฏมือขวา Three.js):
//   leftArm  (ฝั่ง -X): rot.z ลบ = กางออกด้านนอก, rot.z บวก = หุบเข้าลำตัว
//   rightArm (ฝั่ง +X): rot.z บวก = กางออกด้านนอก, rot.z ลบ = หุบเข้าลำตัว
//   rot.x ลบ = ยกแขน/งอศอกไปด้านหน้า (+Z)
function computePoseTargets(pose, t, walkState, pokeT) {
  const target = {
    hipsY: 0.55,
    hipsRotX: 0,
    hipsRotY: 0,
    hipsRotZ: 0,
    torsoRotX: 0,
    torsoRotY: 0,
    torsoRotZ: 0,
    headRotX: 0,
    headRotY: 0,
    headRotZ: 0,
    ahogeRotX: 0,
    lShoulder: [0.05, 0, -0.26],
    lElbow: [-0.22, 0, 0],
    rShoulder: [0.05, 0, 0.26],
    rElbow: [-0.22, 0, 0],
    lHip: [0, 0, -0.05],
    lKnee: [0.04, 0, 0],
    lAnkle: [-0.04, 0, 0],
    rHip: [0, 0, 0.05],
    rKnee: [0.04, 0, 0],
    rAnkle: [-0.04, 0, 0],
    expr: 'smile',
    showBook: false,
  };

  const breath = Math.sin(t * 2.2);

  if (pose === 'walk' || pose === 'run') {
    const paused = walkState?.paused;
    if (paused) {
      target.hipsY = 0.55 + breath * 0.012;
      target.headRotZ = Math.sin(t * 1.4) * 0.05;
      target.lShoulder = [-0.28, 0, -0.34];
      target.lElbow = [-0.45, 0, 0];
      target.rShoulder = [0.06, 0, 0.28];
      target.rElbow = [-0.24, 0, 0];
      target.expr = 'smile';
      return target;
    }

    const phase = walkState ? walkState.phase : t * 7.2;
    const stride = walkState?.relaxed ? 0.52 : 0.78;
    const bounceAmp = walkState?.relaxed ? 0.055 : 0.095;
    const s = Math.sin(phase);
    const c = Math.cos(phase);

    // จังหวะเดิน/วิ่งเหยาะเต็มรูปแบบแบบโมเดล 3D (ขยับแขนขากว้างสดใส)
    target.hipsY = 0.53 + Math.abs(s) * bounceAmp;
    target.hipsRotY = -s * 0.16;
    target.hipsRotZ = c * 0.045;
    target.torsoRotX = walkState?.relaxed ? 0.08 : 0.15;
    target.torsoRotY = s * 0.22;
    target.headRotX = -0.06 + Math.abs(c) * 0.045;
    target.headRotY = -s * 0.09;
    target.headRotZ = -c * 0.04;
    target.ahogeRotX = -0.18 - Math.abs(s) * 0.28;

    // ขาซ้าย-ขวา ก้าวสลับพร้อมงอเข่าและกระดกปลายรองเท้า
    const lSwing = s * stride;
    const rSwing = -s * stride;
    target.lHip = [lSwing, 0, -0.04];
    target.rHip = [rSwing, 0, 0.04];
    target.lKnee = [Math.max(0.08, -c * 0.92 + 0.34), 0, 0];
    target.rKnee = [Math.max(0.08, c * 0.92 + 0.34), 0, 0];
    target.lAnkle = [-lSwing * 0.38 - Math.max(0, c * 0.22), 0, 0];
    target.rAnkle = [-rSwing * 0.38 - Math.max(0, -c * 0.22), 0, 0];

    // แขนกางออกด้านข้างและแกว่งสลับกับขาอย่างกระฉับกระเฉง
    const armAmp = walkState?.relaxed ? 0.56 : 0.84;
    target.lShoulder = [-s * armAmp + 0.06, 0, -0.26];
    target.rShoulder = [s * armAmp + 0.06, 0, 0.26];
    target.lElbow = [-0.74 - Math.max(0, s) * 0.42, 0, 0];
    target.rElbow = [-0.74 - Math.max(0, -s) * 0.42, 0, 0];
    target.expr = walkState?.reached ? 'happy' : 'walk';
    return target;
  }

  // โหมดยืนโชว์ตัว (Showcase) — หายใจนุ่มนวลและแยกแอนิเมชันตามท่า
  target.hipsY = 0.55 + breath * 0.012;
  target.torsoRotX = breath * 0.018;
  target.ahogeRotX = breath * 0.06;

  switch (pose) {
    case 'greet': {
      const wave = Math.sin(t * 7.0);
      target.lShoulder = [-0.25, 0, -2.32 + wave * 0.28];
      target.lElbow = [-0.42 + wave * 0.16, 0, 0];
      target.rShoulder = [0.08, 0, 0.30];
      target.rElbow = [-0.25, 0, 0];
      target.headRotZ = 0.10 - wave * 0.04;
      target.torsoRotZ = 0.04;
      target.expr = 'smile';
      break;
    }
    case 'happy': {
      const hop = Math.max(0, Math.sin(t * 5.6));
      target.hipsY = 0.55 + hop * 0.11;
      target.lShoulder = [-0.30, 0, -2.38 - Math.sin(t * 5.6) * 0.16];
      target.rShoulder = [-0.30, 0, 2.38 + Math.sin(t * 5.6) * 0.16];
      target.lElbow = [-0.34, 0, 0];
      target.rElbow = [-0.34, 0, 0];
      target.lHip = [-hop * 0.24, 0, -0.08];
      target.rHip = [hop * 0.14, 0, 0.08];
      target.lKnee = [hop * 0.42, 0, 0];
      target.headRotX = -0.06;
      target.ahogeRotX = -hop * 0.3;
      target.expr = 'happy';
      break;
    }
    case 'sleep': {
      const sway = Math.sin(t * 1.15);
      target.hipsY = 0.535 + sway * 0.008;
      target.headRotX = 0.18 + sway * 0.06;
      target.headRotZ = 0.16 + sway * 0.04;
      target.torsoRotX = 0.06;
      target.lShoulder = [0.12, 0, -0.20];
      target.rShoulder = [0.12, 0, 0.20];
      target.lElbow = [-0.32, 0, 0];
      target.rElbow = [-0.32, 0, 0];
      target.expr = 'sleep';
      break;
    }
    case 'think': {
      target.lShoulder = [-1.05, 0.35, -0.18];
      target.lElbow = [-1.35, 0, 0];
      target.rShoulder = [0.12, -0.15, 0.30];
      target.rElbow = [-0.38, 0, 0];
      target.headRotZ = 0.12 + Math.sin(t * 1.6) * 0.04;
      target.headRotX = -0.08;
      target.expr = 'think';
      break;
    }
    case 'cute': {
      const sway = Math.sin(t * 3.0);
      target.torsoRotZ = sway * 0.08;
      target.headRotZ = -sway * 0.12;
      target.lShoulder = [-0.85, 0.25, -0.62];
      target.rShoulder = [-0.85, -0.25, 0.62];
      target.lElbow = [-1.22, 0, 0];
      target.rElbow = [-1.22, 0, 0];
      target.expr = 'cute';
      break;
    }
    case 'sad': {
      target.headRotX = 0.16;
      target.headRotZ = 0.08;
      target.torsoRotX = 0.08;
      target.lShoulder = [0.16, 0, -0.18];
      target.rShoulder = [0.16, 0, 0.18];
      target.lElbow = [-0.2, 0, 0];
      target.rElbow = [-0.2, 0, 0];
      target.expr = 'sad';
      break;
    }
    case 'angry': {
      target.lShoulder = [-0.72, 0.45, 0.18];
      target.rShoulder = [-0.72, -0.45, -0.18];
      target.lElbow = [-1.18, 0, 0];
      target.rElbow = [-1.18, 0, 0];
      target.headRotY = Math.sin(t * 2.4) * 0.08;
      target.torsoRotX = -0.05;
      target.expr = 'angry';
      break;
    }
    case 'read': {
      target.showBook = true;
      target.lShoulder = [-0.85, 0.28, -0.15];
      target.rShoulder = [-0.85, -0.28, 0.15];
      target.lElbow = [-0.76, 0, 0];
      target.rElbow = [-0.76, 0, 0];
      target.headRotX = 0.22 + Math.sin(t * 1.4) * 0.04;
      target.expr = 'think';
      break;
    }
    case 'work': {
      const pump = Math.sin(t * 4.8);
      target.hipsY = 0.55 + Math.abs(pump) * 0.04;
      target.lShoulder = [-0.85 + pump * 0.55, 0, -0.34];
      target.rShoulder = [-0.85 - pump * 0.55, 0, 0.34];
      target.lElbow = [-1.15, 0, 0];
      target.rElbow = [-1.15, 0, 0];
      target.torsoRotY = -pump * 0.12;
      target.expr = 'happy';
      break;
    }
    case 'main':
    default: {
      // ท่ายืนยิ้มชูนิ้วโป้งด้านซ้ายของผู้ชม (มือขวาตัวละคร) เปิดมงกุฎทองชัดเจนเหมือน main.png
      target.lShoulder = [-0.72, -0.18, -0.82];
      target.lElbow = [-0.42, 0, 0];
      target.rShoulder = [0.06, 0, 0.34];
      target.rElbow = [-0.36, 0, 0];
      target.headRotZ = Math.sin(t * 1.2) * 0.04;
      target.headRotY = Math.sin(t * 0.9) * 0.06;
      target.lHip = [-0.04, 0, -0.08];
      target.rHip = [0.04, 0, 0.08];
      target.expr = 'smile';
      break;
    }
  }

  // แอนิเมชันกระโดดดีใจเวลาแตะที่ตัวละคร (poke)
  if (pokeT > 0) {
    const p = 1 - pokeT; // 0 -> 1
    const jump = Math.sin(p * Math.PI);
    target.hipsY += jump * 0.22;
    target.lShoulder = [-0.35, 0, -2.35];
    target.rShoulder = [-0.35, 0, 2.35];
    target.lElbow = [-0.35, 0, 0];
    target.rElbow = [-0.35, 0, 0];
    target.headRotX = -0.08;
    target.ahogeRotX = -jump * 0.4;
    target.expr = 'happy';
  }

  return target;
}

const damp = (cur, tgt, lambda, dt) => cur + (tgt - cur) * (1 - Math.exp(-lambda * dt));
const dampVec3 = (rot, arr, lambda, dt) => {
  rot.x = damp(rot.x, arr[0], lambda, dt);
  rot.y = damp(rot.y, arr[1], lambda, dt);
  rot.z = damp(rot.z, arr[2], lambda, dt);
};

// ---------- ตัวควบคุมหลัก: ติดตั้งฉาก 3D ลงใน container DOM ----------
export function mountChar3D(container, opts = {}) {
  if (!container || !isWebGLAvailable()) return null;

  const mode = opts.mode || 'showcase'; // 'walk' | 'showcase'
  let pose = opts.pose || (mode === 'walk' ? 'walk' : 'main');
  const stageNum = Number(opts.stage) || 3;
  const reducedMotion = Boolean(opts.reducedMotion);

  const width = Math.max(180, container.clientWidth || 360);
  const height = Math.max(180, container.clientHeight || (mode === 'walk' ? 280 : 340));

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
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'c3d-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');

  // ล้าง canvas เก่า (คง fallback ไว้ซ่อนเมื่อพร้อมแสดงผล)
  container.querySelector('.c3d-canvas')?.remove();
  container.appendChild(renderer.domElement);
  container.classList.add('has-3d');

  const scene = new THREE.Scene();
  const envRT = createStudioEnv(renderer);
  scene.environment = envRT.texture;

  const camera = new THREE.PerspectiveCamera(33, width / height, 0.1, 30);
  const camDist = mode === 'walk' ? 4.72 : 4.92;
  const camTargetY = mode === 'walk' ? 1.07 : 1.08;

  // แสงสตูดิโอ 3 ทิศทาง ให้โมเดลดูมีมิติแบบของเล่นไวนิล
  const hemi = new THREE.HemisphereLight(0xfffdf6, mode === 'walk' ? 0x5d8221 : 0x99b372, 0.85);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff8eb, 1.55);
  keyLight.position.set(2.4, 4.4, 3.4);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 12;
  keyLight.shadow.camera.left = -1.8;
  keyLight.shadow.camera.right = 1.8;
  keyLight.shadow.camera.top = 2.4;
  keyLight.shadow.camera.bottom = -1.2;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(mode === 'walk' ? 0xe4f7be : 0xfff0c7, 0.95);
  rimLight.position.set(-2.6, 2.8, -2.8);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0xe5f4ff, 0.42);
  fillLight.position.set(-2.2, 1.6, 2.2);
  scene.add(fillLight);

  // ตัวละคร 3D
  const rig = buildBoyRig(stageNum);
  scene.add(rig.root);

  // พื้นรับเงา + ลู่เดิน (โหมดเดิน) หรือ แท่นหมุน 360° (โหมดตัวละคร)
  const extraDisposables = [];
  const shadowFloor = new THREE.Mesh(
    new THREE.CircleGeometry(1.45, 48),
    new THREE.ShadowMaterial({ opacity: mode === 'walk' ? 0.28 : 0.20 }),
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.y = 0.002;
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);
  extraDisposables.push(shadowFloor.geometry, shadowFloor.material);

  const trackMarks = [];
  if (mode === 'walk') {
    // วงพื้นสตูดิโอโปร่ง + เส้นลู่เลื่อนไปด้านหลังตามจังหวะการเดิน
    const discGeo = new THREE.CircleGeometry(1.18, 48);
    const discMat = new THREE.MeshStandardMaterial({ color: 0x628f14, roughness: 0.92, metalness: 0.0, transparent: true, opacity: 0.36 });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = -0.002;
    disc.receiveShadow = true;
    scene.add(disc);
    extraDisposables.push(discGeo, discMat);

    const ringGeo = new THREE.RingGeometry(1.13, 1.19, 56);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xd9efaa, transparent: true, opacity: 0.42, side: THREE.DoubleSide });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.y = 0.001;
    scene.add(ringMesh);
    extraDisposables.push(ringGeo, ringMat);

    const dashGeo = new THREE.CapsuleGeometry(0.022, 0.22, 4, 8);
    dashGeo.rotateX(Math.PI / 2);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xeaf7cf, transparent: true, opacity: 0.42 });
    extraDisposables.push(dashGeo, dashMat);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(dashGeo, dashMat);
      const lane = i % 2 === 0 ? -0.52 : 0.52;
      m.position.set(lane, 0.006, -0.9 + (i / 6) * 1.8);
      scene.add(m);
      trackMarks.push(m);
    }
  } else {
    scene.add(rig.pedGroup);
  }

  // ---------- สถานะกล้อง 360° Orbit + แอนิเมชัน ----------
  const defaultYaw = mode === 'walk' ? 0.44 : (Number.isFinite(opts.initialYaw) ? opts.initialYaw : 0.18);
  const defaultPitch = mode === 'walk' ? 0.14 : 0.12;
  let yaw = defaultYaw;
  let targetYaw = defaultYaw;
  let pitch = defaultPitch;
  let targetPitch = defaultPitch;
  let autoSpin = Boolean(opts.autoSpin);
  let dragging = false;
  let draggedDist = 0;
  let lastX = 0;
  let lastY = 0;
  let pointerId = null;

  const walkState = {
    paused: Boolean(opts.paused),
    relaxed: Boolean(opts.relaxed),
    reached: Boolean(opts.reached),
    cadence: opts.cadence ?? (opts.relaxed ? 1.15 : 1.8),
    phase: 0,
  };

  let pokeT = 0;
  let blinkTimer = 2.6;
  let blinkDur = 0;
  let elapsed = 0;
  let lastNow = performance.now();
  let rafId = 0;
  let disposed = false;

  // อัปเดตตำแหน่งกล้องจาก yaw / pitch
  const updateCamera = () => {
    const x = Math.sin(yaw) * Math.cos(pitch) * camDist;
    const y = camTargetY + Math.sin(pitch) * camDist;
    const z = Math.cos(yaw) * Math.cos(pitch) * camDist;
    camera.position.set(x, y, z);
    camera.lookAt(0, camTargetY, 0);
  };
  updateCamera();

  // ---------- Pointer Orbit 360° (รองรับทั้งเมาส์และนิ้วสัมผัส + แยกแยะแตะกับลาก) ----------
  const onPointerDown = (e) => {
    if (e.target.closest('button')) return;
    dragging = true;
    draggedDist = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    pointerId = e.pointerId;
    autoSpin = false;
    opts.onAutoSpinChange?.(false);
    try { container.setPointerCapture(pointerId); } catch { /* ignore */ }
    container.classList.add('is-dragging');
  };

  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    draggedDist += Math.hypot(dx, dy);
    targetYaw -= dx * 0.0115;
    targetPitch = Math.max(-0.16, Math.min(0.48, targetPitch + dy * 0.0055));
  };

  const onPointerUp = () => {
    if (!dragging) return;
    dragging = false;
    container.classList.remove('is-dragging');
    if (pointerId !== null) {
      try { container.releasePointerCapture(pointerId); } catch { /* ignore */ }
      pointerId = null;
    }
    if (draggedDist < 7 && typeof opts.onTap === 'function') {
      opts.onTap();
    }
  };

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerUp);

  // ปรับขนาดอัตโนมัติเมื่อหน้าจอเปลี่ยนขนาด
  let ro = null;
  const onResize = () => {
    if (disposed) return;
    const nw = Math.max(180, container.clientWidth || width);
    const nh = Math.max(180, container.clientHeight || height);
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh, false);
  };
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(onResize);
    ro.observe(container);
  }
  window.addEventListener('resize', onResize);

  // ---------- Animation Loop 60 FPS ----------
  const animate = (now) => {
    if (disposed) return;
    rafId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    elapsed += dt;

    if (autoSpin && !dragging && !reducedMotion) {
      targetYaw += dt * 0.72;
    }

    // หน่วงการหมุนกล้องให้นุ่มลื่น (Damped Orbit)
    yaw = damp(yaw, targetYaw, 10, dt);
    pitch = damp(pitch, targetPitch, 10, dt);
    updateCamera();
    opts.onYawChange?.(yaw);

    // เดินลู่และจังหวะก้าว
    if ((mode === 'walk' || pose === 'run') && !walkState.paused && !reducedMotion) {
      const rate = mode === 'walk' ? walkState.cadence : 1.75;
      walkState.phase += dt * rate * Math.PI * 1.9;
      if (mode === 'walk') {
        const speed = rate * 1.15;
        for (const m of trackMarks) {
          m.position.z -= dt * speed;
          if (m.position.z < -0.95) m.position.z += 1.9;
          const distFade = Math.max(0, 1 - Math.abs(m.position.z) / 0.95);
          m.scale.setScalar(0.5 + distFade * 0.5);
        }
      }
    }

    if (pokeT > 0) pokeT = Math.max(0, pokeT - dt * 1.55);

    const targets = computePoseTargets(mode === 'walk' ? 'walk' : pose, reducedMotion ? 0 : elapsed, mode === 'walk' ? walkState : null, pokeT);
    const p = rig.parts;
    const speedK = mode === 'walk' ? 16 : 11;

    p.hips.position.y = damp(p.hips.position.y, targets.hipsY, speedK, dt);
    p.hips.rotation.x = damp(p.hips.rotation.x, targets.hipsRotX, speedK, dt);
    p.hips.rotation.y = damp(p.hips.rotation.y, targets.hipsRotY, speedK, dt);
    p.hips.rotation.z = damp(p.hips.rotation.z, targets.hipsRotZ, speedK, dt);

    p.torso.rotation.x = damp(p.torso.rotation.x, targets.torsoRotX, speedK, dt);
    p.torso.rotation.y = damp(p.torso.rotation.y, targets.torsoRotY, speedK, dt);
    p.torso.rotation.z = damp(p.torso.rotation.z, targets.torsoRotZ, speedK, dt);

    p.headGroup.rotation.x = damp(p.headGroup.rotation.x, targets.headRotX, speedK, dt);
    p.headGroup.rotation.y = damp(p.headGroup.rotation.y, targets.headRotY, speedK, dt);
    p.headGroup.rotation.z = damp(p.headGroup.rotation.z, targets.headRotZ, speedK, dt);
    p.ahoge.rotation.x = damp(p.ahoge.rotation.x, targets.ahogeRotX, speedK, dt);

    dampVec3(p.leftArm.shoulder.rotation, targets.lShoulder, speedK, dt);
    dampVec3(p.leftArm.elbow.rotation, targets.lElbow, speedK, dt);
    dampVec3(p.rightArm.shoulder.rotation, targets.rShoulder, speedK, dt);
    dampVec3(p.rightArm.elbow.rotation, targets.rElbow, speedK, dt);

    dampVec3(p.leftLeg.hip.rotation, targets.lHip, speedK, dt);
    dampVec3(p.leftLeg.knee.rotation, targets.lKnee, speedK, dt);
    dampVec3(p.leftLeg.ankle.rotation, targets.lAnkle, speedK, dt);
    dampVec3(p.rightLeg.hip.rotation, targets.rHip, speedK, dt);
    dampVec3(p.rightLeg.knee.rotation, targets.rKnee, speedK, dt);
    dampVec3(p.rightLeg.ankle.rotation, targets.rAnkle, speedK, dt);

    p.book.visible = Boolean(targets.showBook);

    // กะพริบตาอัตโนมัติให้ดูมีชีวิต
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinkDur = 0.13;
      blinkTimer = 2.6 + Math.random() * 2.6;
    }
    if (blinkDur > 0) {
      blinkDur -= dt;
      rig.setExpression(targets.expr === 'happy' || targets.expr === 'sleep' ? targets.expr : 'blink');
    } else {
      rig.setExpression(targets.expr);
    }

    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(animate);

  const instance = {
    setPose(nextPose) {
      pose = nextPose || 'main';
    },
    triggerPoke() {
      pokeT = 1.0;
    },
    rotateBy(deltaRad) {
      autoSpin = false;
      opts.onAutoSpinChange?.(false);
      targetYaw += deltaRad;
    },
    toggleAutoSpin() {
      autoSpin = !autoSpin;
      opts.onAutoSpinChange?.(autoSpin);
      return autoSpin;
    },
    resetView() {
      autoSpin = false;
      opts.onAutoSpinChange?.(false);
      targetYaw = defaultYaw;
      targetPitch = defaultPitch;
    },
    updateWalk(next = {}) {
      if (typeof next.paused === 'boolean') walkState.paused = next.paused;
      if (typeof next.relaxed === 'boolean') walkState.relaxed = next.relaxed;
      if (typeof next.reached === 'boolean') walkState.reached = next.reached;
      if (Number.isFinite(next.cadence)) walkState.cadence = next.cadence;
    },
    getYaw() {
      return yaw;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      activeInstances.delete(instance);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('resize', onResize);
      ro?.disconnect();
      rig.dispose();
      envRT.dispose();
      for (const d of extraDisposables) { try { d.dispose?.(); } catch { /* ignore */ } }
      renderer.dispose();
      renderer.domElement.remove();
      container.classList.remove('has-3d', 'is-dragging');
    },
  };

  activeInstances.add(instance);
  return instance;
}
