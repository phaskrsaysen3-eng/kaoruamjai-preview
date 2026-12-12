// ก้าวรวมใจ — ตัววาดภาพประกอบท่าออกกำลังกายทีละขั้น (SVG คมชัด อ่านง่ายสำหรับผู้สูงอายุ)
// รองรับครบทั้ง 32 ท่า (ทุกท่ามีอุปกรณ์ประกอบจริง: เก้าอี้ ผนัง ขวดน้ำ ยางยืด กรวย เส้นทางเดิน และลูกศรบอกทิศทาง)

const C = {
  bgTop: '#F7FAF0',
  bgBot: '#EBF3DC',
  floor: '#C9D9AE',
  shadow: 'rgba(28, 38, 17, 0.12)',
  skin: '#FFD2B5',
  skinBack: '#EEB797',
  hair: '#543424',
  hoodie: '#FAF7EF',
  hoodieStroke: '#D5D0C0',
  teal: '#20544B',
  tealBack: '#153B34',
  shoe: '#FFFFFF',
  shoeStroke: '#20544B',
  gold: '#E5AB38',
  arrow: '#55840A',
  arrowWarm: '#C47E12',
  chairWood: '#A78B63',
  chairSeat: '#D8C5A3',
  wall: '#D7E2CE',
  wallEdge: '#A9BE99',
  bottle: '#52A8C9',
  band: '#3B7A6C',
  cone: '#E07A2F',
  halo: 'rgba(115, 166, 23, 0.24)',
};

const FLOOR_Y = 168;

// ---------- คำนวณพิกัดแขนขาแบบ 2D Kinematics ----------
function limbEnd(x, y, len, deg) {
  const r = (deg * Math.PI) / 180;
  return [x + Math.sin(r) * len, y + Math.cos(r) * len];
}

function drawCapsule(x1, y1, x2, y2, w, color) {
  return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
}

function drawShoe(ax, ay, footDeg, back = false, facing = 1) {
  // footDeg: 0 = เท้าราบพื้น, + = ปลายเท้ากระดกขึ้น, - = เขย่งปลายเท้า (ส้นยก)
  const rad = (footDeg * Math.PI) / 180;
  const dir = facing >= 0 ? 1 : -1;
  const dx = Math.cos(rad) * 18 * dir;
  const dy = -Math.sin(rad) * 18;
  const hx = ax - Math.cos(rad) * 5 * dir;
  const hy = ay + Math.sin(rad) * 5;
  const tx = ax + dx;
  const ty = ay + dy;
  const fill = back ? '#DCE3DF' : C.shoe;
  const trim = back ? C.tealBack : C.teal;
  return `<g>
    <line x1="${hx.toFixed(1)}" y1="${(hy + 2).toFixed(1)}" x2="${tx.toFixed(1)}" y2="${(ty + 2).toFixed(1)}" stroke="${trim}" stroke-width="11" stroke-linecap="round"/>
    <line x1="${(ax + 2 * dir).toFixed(1)}" y1="${(ay + 1).toFixed(1)}" x2="${tx.toFixed(1)}" y2="${(ty + 1).toFixed(1)}" stroke="${fill}" stroke-width="7.5" stroke-linecap="round"/>
  </g>`;
}

function drawChair(cx, seatY = 122, facing = 1, kind = 'sit') {
  // kind: 'sit' (หันพนักอยู่ด้านหลังตัวละคร), 'front' (พนักอยู่ข้างหน้าให้มือจับ), 'side' (เก้าอี้ด้านข้าง)
  const seatW = kind === 'side' ? 34 : 44;
  const xL = cx - seatW / 2;
  const xR = cx + seatW / 2;
  const backX = kind === 'front' ? (facing > 0 ? xL + 4 : xR - 4) : (facing > 0 ? xL + 4 : xR - 4);
  if (kind === 'side') {
    return `<g opacity="0.96">
      <line x1="${xL + 4}" y1="${seatY - 46}" x2="${xL + 4}" y2="${FLOOR_Y}" stroke="${C.chairWood}" stroke-width="6" stroke-linecap="round"/>
      <line x1="${xR - 4}" y1="${seatY - 46}" x2="${xR - 4}" y2="${FLOOR_Y}" stroke="${C.chairWood}" stroke-width="6" stroke-linecap="round"/>
      <rect x="${xL}" y="${seatY - 48}" width="${seatW}" height="12" rx="5" fill="${C.chairSeat}" stroke="${C.chairWood}" stroke-width="2.5"/>
      <rect x="${xL - 2}" y="${seatY}" width="${seatW + 4}" height="10" rx="4" fill="${C.chairSeat}" stroke="${C.chairWood}" stroke-width="2.5"/>
    </g>`;
  }
  return `<g opacity="0.96">
    <line x1="${xL + 5}" y1="${seatY + 6}" x2="${xL + 3}" y2="${FLOOR_Y}" stroke="${C.chairWood}" stroke-width="6" stroke-linecap="round"/>
    <line x1="${xR - 5}" y1="${seatY + 6}" x2="${xR - 3}" y2="${FLOOR_Y}" stroke="${C.chairWood}" stroke-width="6" stroke-linecap="round"/>
    <line x1="${backX}" y1="${seatY - 52}" x2="${backX}" y2="${seatY + 6}" stroke="${C.chairWood}" stroke-width="7.5" stroke-linecap="round"/>
    <rect x="${backX - 5}" y="${seatY - 52}" width="10" height="24" rx="4" fill="${C.chairSeat}" stroke="${C.chairWood}" stroke-width="2"/>
    <rect x="${xL}" y="${seatY}" width="${seatW}" height="10" rx="4.5" fill="${C.chairSeat}" stroke="${C.chairWood}" stroke-width="2.2"/>
  </g>`;
}

function drawWall(x, height = 148) {
  return `<g>
    <rect x="${x}" y="${FLOOR_Y - height}" width="18" height="${height}" rx="4" fill="${C.wall}" stroke="${C.wallEdge}" stroke-width="2"/>
    <line x1="${x}" y1="${FLOOR_Y - 12}" x2="${x + 18}" y2="${FLOOR_Y - 12}" stroke="${C.wallEdge}" stroke-width="2"/>
  </g>`;
}

function drawCone(x, y = FLOOR_Y) {
  return `<g>
    <ellipse cx="${x}" cy="${y}" rx="12" ry="3.5" fill="rgba(28,38,17,.14)"/>
    <polygon points="${x},${y - 24} ${x - 9},${y - 2} ${x + 9},${y - 2}" fill="${C.cone}" stroke="#B85B17" stroke-width="1.5" stroke-linejoin="round"/>
    <line x1="${x - 5.5}" y1="${y - 10}" x2="${x + 5.5}" y2="${y - 10}" stroke="#FFF8EB" stroke-width="3" stroke-linecap="round"/>
  </g>`;
}

// ---------- วาดตัวละครด้านข้าง (Side Profile — ชัดเจนมากสำหรับท่านั่ง ลุก คุกเข่า ดันผนัง เขย่งเท้า) ----------
function drawSideFigure(p) {
  const f = p.facing ?? 1; // 1 = หันขวา, -1 = หันซ้าย
  const hx = p.hx ?? 116;
  const hy = p.hy ?? 108; // สะโพก
  const torsoLen = 40;
  const tDeg = (p.torso ?? 0) * f;
  const [sx, sy] = [hx + Math.sin((tDeg * Math.PI) / 180) * torsoLen, hy - Math.cos((tDeg * Math.PI) / 180) * torsoLen];

  const headOffX = (p.headX ?? 0) * f;
  const headDeg = (p.head ?? 0) * f;
  const headX = sx + Math.sin(((tDeg + headDeg) * Math.PI) / 180) * 18 + headOffX;
  const headY = sy - Math.cos(((tDeg + headDeg) * Math.PI) / 180) * 18;

  // ขาหลัง (b) และ ขาหน้า (f)
  const legLen1 = 29, legLen2 = 28;
  const [bkx, bky] = limbEnd(hx, hy, legLen1, (p.bThigh ?? 0) * f);
  const [bax, bay] = limbEnd(bkx, bky, legLen2, (p.bShin ?? 0) * f);
  const [fkx, fky] = limbEnd(hx, hy, legLen1, (p.fThigh ?? 0) * f);
  const [fax, fay] = limbEnd(fkx, fky, legLen2, (p.fShin ?? 0) * f);

  // แขนหลัง (b) และ แขนหน้า (f)
  const armLen1 = 22, armLen2 = 20;
  const [bex, bey] = limbEnd(sx, sy + 5, armLen1, (p.bArm ?? 10) * f);
  const [bhx, bhy] = limbEnd(bex, bey, armLen2, (p.bFore ?? 15) * f);
  const [fex, fey] = limbEnd(sx, sy + 5, armLen1, (p.fArm ?? 12) * f);
  const [fhx, fhy] = limbEnd(fex, fey, armLen2, (p.fFore ?? 20) * f);

  const bottleSvg = p.bottle
    ? `<g transform="translate(${(fhx + 2 * f).toFixed(1)},${(fhy - 4).toFixed(1)}) rotate(${p.bottleRot ?? 0})">
        <rect x="-5" y="-11" width="10" height="19" rx="3.5" fill="${C.bottle}" stroke="#2A6D8A" stroke-width="1.6"/>
        <rect x="-3" y="-14" width="6" height="4" rx="1.2" fill="#E6F4F9" stroke="#2A6D8A" stroke-width="1.2"/>
       </g>` : '';

  const bandSvg = p.bandAnchor
    ? `<line x1="${p.bandAnchor[0]}" y1="${p.bandAnchor[1]}" x2="${fhx.toFixed(1)}" y2="${fhy.toFixed(1)}" stroke="${C.band}" stroke-width="4.5" stroke-linecap="round"/>
       <circle cx="${p.bandAnchor[0]}" cy="${p.bandAnchor[1]}" r="4.5" fill="${C.teal}"/>` : '';

  const halo = p.halo ? `<circle cx="${p.halo[0]}" cy="${p.halo[1]}" r="${p.halo[2] || 18}" fill="${C.halo}"/>` : '';

  return `<g>
    ${halo}
    ${bandSvg}
    <!-- แขนหลังและขาหลัง -->
    ${drawCapsule(sx, sy + 5, bex, bey, 9, '#DFDBD0')}
    ${drawCapsule(bex, bey, bhx, bhy, 8.5, '#DFDBD0')}
    <circle cx="${bhx.toFixed(1)}" cy="${bhy.toFixed(1)}" r="4.8" fill="${C.skinBack}"/>
    ${drawCapsule(hx, hy, bkx, bky, 12.5, C.tealBack)}
    ${drawCapsule(bkx, bky, bax, bay, 11, C.tealBack)}
    ${drawShoe(bax, bay, p.bFoot ?? 0, true, f)}

    <!-- ลำตัวเสื้อฮู้ดครีม + ขอบเอวและปกเขียวเข้ม -->
    ${drawCapsule(hx, hy - 2, sx, sy + 2, 23, C.hoodieStroke)}
    ${drawCapsule(hx, hy - 2, sx, sy + 2, 20, C.hoodie)}
    <circle cx="${hx.toFixed(1)}" cy="${(hy - 1).toFixed(1)}" r="10.5" fill="${C.teal}"/>
    <circle cx="${sx.toFixed(1)}" cy="${(sy + 4).toFixed(1)}" r="10" fill="${C.teal}"/>

    <!-- ขาหน้า -->
    ${drawCapsule(hx, hy, fkx, fky, 13.5, C.teal)}
    ${drawCapsule(fkx, fky, fax, fay, 11.8, C.teal)}
    ${drawShoe(fax, fay, p.fFoot ?? 0, false, f)}

    <!-- หัวและใบหน้าด้านข้าง -->
    <g transform="translate(${headX.toFixed(1)},${headY.toFixed(1)}) rotate(${headDeg})">
      <circle cx="0" cy="0" r="15.5" fill="${C.skin}" stroke="#E3B396" stroke-width="1.2"/>
      <path d="M ${(-15.5 * f).toFixed(1)} 2 C ${(-16 * f).toFixed(1)} -14, ${(8 * f).toFixed(1)} -18, ${(14 * f).toFixed(1)} -7 C ${(6 * f).toFixed(1)} -9, ${(-3 * f).toFixed(1)} -6, ${(-8 * f).toFixed(1)} 4 Z" fill="${C.hair}"/>
      <circle cx="${(7.5 * f).toFixed(1)}" cy="-0.5" r="2.3" fill="#3B2316"/>
      <path d="M ${(8.5 * f).toFixed(1)} 6 Q ${(11 * f).toFixed(1)} 7.5 ${(13 * f).toFixed(1)} 5.2" fill="none" stroke="#9B463B" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="${(4.5 * f).toFixed(1)}" cy="4" r="3" fill="rgba(240,120,108,0.34)"/>
    </g>

    <!-- แขนหน้า -->
    ${drawCapsule(sx, sy + 5, fex, fey, 10, C.hoodieStroke)}
    ${drawCapsule(sx, sy + 5, fex, fey, 8.2, C.hoodie)}
    ${drawCapsule(fex, fey, fhx, fhy, 9.2, C.hoodieStroke)}
    ${drawCapsule(fex, fey, fhx, fhy, 7.6, C.hoodie)}
    <circle cx="${fhx.toFixed(1)}" cy="${fhy.toFixed(1)}" r="5" fill="${C.skin}" stroke="#DDA88A" stroke-width="1"/>
    ${bottleSvg}
  </g>`;
}

// ---------- วาดตัวละครด้านหน้า (Front View — ชัดเจนมากสำหรับ กางขา ยืนขาเดียว เดินด้านข้าง หันคอ บิดเอว ยกขวดน้ำ) ----------
function drawFrontFigure(p) {
  const cx = p.cx ?? 120;
  const hy = p.hy ?? 108;
  const sy = hy - 38;
  const headX = cx + (p.headOffX ?? 0);
  const headY = sy - 19 + (p.headOffY ?? 0);
  const headTilt = p.headTilt ?? 0;
  const lookX = p.lookX ?? 0; // -5 มองซ้าย, +5 มองขวา

  const lHipX = cx - 9, rHipX = cx + 9;
  const [lkx, lky] = limbEnd(lHipX, hy, 29, p.lThigh ?? -4);
  const [lax, lay] = limbEnd(lkx, lky, 28, p.lShin ?? -2);
  const [rkx, rky] = limbEnd(rHipX, hy, 29, p.rThigh ?? 4);
  const [rax, ray] = limbEnd(rkx, rky, 28, p.rShin ?? 2);

  const lShX = cx - 15, rShX = cx + 15;
  const [lex, ley] = limbEnd(lShX, sy + 4, 21, p.lArm ?? -18);
  const [lhx, lhy] = limbEnd(lex, ley, 19, p.lFore ?? -10);
  const [rex, rey] = limbEnd(rShX, sy + 4, 21, p.rArm ?? 18);
  const [rhx, rhy] = limbEnd(rex, rey, 19, p.rFore ?? 10);

  const bottleL = p.bottleL
    ? `<rect x="${(lhx - 5).toFixed(1)}" y="${(lhy - 10).toFixed(1)}" width="10" height="17" rx="3.5" fill="${C.bottle}" stroke="#2A6D8A" stroke-width="1.6"/>` : '';
  const bottleR = p.bottleR
    ? `<rect x="${(rhx - 5).toFixed(1)}" y="${(rhy - 10).toFixed(1)}" width="10" height="17" rx="3.5" fill="${C.bottle}" stroke="#2A6D8A" stroke-width="1.6"/>` : '';

  const halo = p.halo ? `<circle cx="${p.halo[0]}" cy="${p.halo[1]}" r="${p.halo[2] || 18}" fill="${C.halo}"/>` : '';

  return `<g>
    ${halo}
    <!-- ขาซ้าย-ขวา -->
    ${drawCapsule(lHipX, hy, lkx, lky, 12.5, C.teal)}
    ${drawCapsule(lkx, lky, lax, lay, 11, C.teal)}
    <ellipse cx="${lax.toFixed(1)}" cy="${(lay + 3).toFixed(1)}" rx="9.5" ry="5" fill="${C.shoe}" stroke="${C.shoeStroke}" stroke-width="2.2"/>

    ${drawCapsule(rHipX, hy, rkx, rky, 12.5, C.teal)}
    ${drawCapsule(rkx, rky, rax, ray, 11, C.teal)}
    <ellipse cx="${rax.toFixed(1)}" cy="${(ray + 3).toFixed(1)}" rx="9.5" ry="5" fill="${C.shoe}" stroke="${C.shoeStroke}" stroke-width="2.2"/>

    <!-- แขนซ้าย-ขวา -->
    ${drawCapsule(lShX, sy + 4, lex, ley, 9.5, C.hoodieStroke)}
    ${drawCapsule(lShX, sy + 4, lex, ley, 7.6, C.hoodie)}
    ${drawCapsule(lex, ley, lhx, lhy, 9, C.hoodieStroke)}
    ${drawCapsule(lex, ley, lhx, lhy, 7.2, C.hoodie)}
    <circle cx="${lhx.toFixed(1)}" cy="${lhy.toFixed(1)}" r="4.8" fill="${C.skin}" stroke="#DDA88A" stroke-width="1"/>
    ${bottleL}

    ${drawCapsule(rShX, sy + 4, rex, rey, 9.5, C.hoodieStroke)}
    ${drawCapsule(rShX, sy + 4, rex, rey, 7.6, C.hoodie)}
    ${drawCapsule(rex, rey, rhx, rhy, 9, C.hoodieStroke)}
    ${drawCapsule(rex, rey, rhx, rhy, 7.2, C.hoodie)}
    <circle cx="${rhx.toFixed(1)}" cy="${rhy.toFixed(1)}" r="4.8" fill="${C.skin}" stroke="#DDA88A" stroke-width="1"/>
    ${bottleR}

    <!-- ลำตัวเสื้อฮู้ด -->
    <rect x="${(cx - 17).toFixed(1)}" y="${sy.toFixed(1)}" width="34" height="42" rx="13" fill="${C.hoodie}" stroke="${C.hoodieStroke}" stroke-width="2"/>
    <path d="M ${(cx - 16).toFixed(1)} ${(hy - 3).toFixed(1)} h 32 v 6 a 5 5 0 0 1 -5 5 h -22 a 5 5 0 0 1 -5 -5 z" fill="${C.teal}"/>
    <path d="M ${(cx - 12).toFixed(1)} ${(sy + 1).toFixed(1)} Q ${cx} ${(sy + 12).toFixed(1)} ${(cx + 12).toFixed(1)} ${(sy + 1).toFixed(1)}" fill="none" stroke="${C.teal}" stroke-width="5.5" stroke-linecap="round"/>
    <polygon points="${cx + 5},${sy + 17} ${cx + 7},${sy + 13} ${cx + 9},${sy + 16} ${cx + 11},${sy + 13} ${cx + 12},${sy + 17}" fill="${C.gold}"/>

    <!-- ศีรษะและใบหน้าตรง -->
    <g transform="translate(${headX.toFixed(1)},${headY.toFixed(1)}) rotate(${headTilt})">
      <circle cx="-15" cy="1" r="4" fill="${C.skin}"/>
      <circle cx="15" cy="1" r="4" fill="${C.skin}"/>
      <circle cx="0" cy="0" r="15.5" fill="${C.skin}" stroke="#E3B396" stroke-width="1.2"/>
      <path d="M -16 0 C -17 -16, 17 -16, 16 0 C 12 -6, 6 -4, 2 -8 C -3 -4, -10 -5, -16 0 Z" fill="${C.hair}"/>
      <circle cx="${(-5.2 + lookX).toFixed(1)}" cy="1" r="2.3" fill="#3B2316"/>
      <circle cx="${(5.2 + lookX).toFixed(1)}" cy="1" r="2.3" fill="#3B2316"/>
      <path d="M ${(-3.5 + lookX).toFixed(1)} 7 Q ${lookX.toFixed(1)} 10.5 ${(3.5 + lookX).toFixed(1)} 7" fill="none" stroke="#9B463B" stroke-width="1.8" stroke-linecap="round"/>
      <circle cx="${(-8.5 + lookX).toFixed(1)}" cy="4.5" r="2.8" fill="rgba(240,120,108,0.34)"/>
      <circle cx="${(8.5 + lookX).toFixed(1)}" cy="4.5" r="2.8" fill="rgba(240,120,108,0.34)"/>
    </g>
  </g>`;
}

// ---------- ลูกศรบอกทิศทางการเคลื่อนไหว ----------
function drawArrow(kind, uid) {
  const m = `marker-end="url(#ex-arr-${uid})"`;
  const mw = `marker-end="url(#ex-arr-w-${uid})"`;
  switch (kind) {
    case 'up': return `<path d="M 176 138 L 176 74" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'down': return `<path d="M 176 74 L 176 138" stroke="${C.arrowWarm}" stroke-width="4" stroke-linecap="round" fill="none" ${mw}/>`;
    case 'lean_up': return `<path d="M 152 104 Q 178 86 172 52" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'leg_up': return `<path d="M 156 154 Q 186 144 186 112" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'leg_down': return `<path d="M 186 116 Q 186 144 156 156" stroke="${C.arrowWarm}" stroke-width="4" stroke-linecap="round" fill="none" ${mw}/>`;
    case 'heel_back': return `<path d="M 96 156 Q 62 146 66 114" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'leg_out': return `<path d="M 150 150 Q 178 144 190 122" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'leg_in': return `<path d="M 188 124 Q 176 146 150 152" stroke="${C.arrowWarm}" stroke-width="4" stroke-linecap="round" fill="none" ${mw}/>`;
    case 'toe_up': return `<path d="M 164 162 Q 178 152 172 136" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'push_in': return `<path d="M 102 74 L 146 74" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'push_out': return `<path d="M 148 74 L 102 74" stroke="${C.arrowWarm}" stroke-width="4" stroke-linecap="round" fill="none" ${mw}/>`;
    case 'curl_up': return `<path d="M 178 118 Q 194 94 172 72" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'curl_down': return `<path d="M 172 72 Q 194 94 178 118" stroke="${C.arrowWarm}" stroke-width="4" stroke-linecap="round" fill="none" ${mw}/>`;
    case 'pull_back': return `<path d="M 132 76 L 82 76" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'forward': return `<path d="M 156 144 L 204 144" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'backward': return `<path d="M 92 144 L 44 144" stroke="${C.arrowWarm}" stroke-width="4" stroke-linecap="round" fill="none" ${mw}/>`;
    case 'u_turn': return `<path d="M 162 110 C 194 110, 194 74, 154 74" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'step_side': return `<path d="M 156 154 L 202 154" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'step_side_back': return `<path d="M 88 154 L 42 154" stroke="${C.arrowWarm}" stroke-width="4" stroke-linecap="round" fill="none" ${mw}/>`;
    case 'knee_alt': return `<path d="M 168 144 L 168 106" stroke="${C.arrow}" stroke-width="3.8" stroke-linecap="round" fill="none" ${m}/>`;
    case 'knee_lift': return `<path d="M 162 156 L 162 120" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'arm_leg_up': return `<path d="M 164 146 Q 194 128 190 92" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'lr_head': return `<path d="M 94 34 Q 120 22 146 34" stroke="${C.arrow}" stroke-width="3.5" stroke-linecap="round" fill="none" ${m}/>`;
    case 'head_right': return `<path d="M 100 32 Q 126 22 152 34" stroke="${C.arrow}" stroke-width="3.8" stroke-linecap="round" fill="none" ${m}/>`;
    case 'head_left': return `<path d="M 140 32 Q 114 22 88 34" stroke="${C.arrow}" stroke-width="3.8" stroke-linecap="round" fill="none" ${m}/>`;
    case 'chin_in': return `<path d="M 158 52 L 130 52" stroke="${C.arrow}" stroke-width="4" stroke-linecap="round" fill="none" ${m}/>`;
    case 'chin_out': return `<path d="M 130 52 L 158 52" stroke="${C.arrowWarm}" stroke-width="4" stroke-linecap="round" fill="none" ${mw}/>`;
    case 'twist_lr': return `<path d="M 80 86 Q 120 72 160 86" stroke="${C.arrow}" stroke-width="3.6" stroke-linecap="round" fill="none" ${m}/>`;
    case 'twist_right': return `<path d="M 86 86 Q 122 72 162 84" stroke="${C.arrow}" stroke-width="3.8" stroke-linecap="round" fill="none" ${m}/>`;
    case 'twist_left': return `<path d="M 154 86 Q 118 72 78 84" stroke="${C.arrow}" stroke-width="3.8" stroke-linecap="round" fill="none" ${m}/>`;
    case 'ankle_circle': return `<path d="M 166 132 A 16 16 0 1 1 154 156" stroke="${C.arrow}" stroke-width="3.6" stroke-linecap="round" fill="none" ${m}/>`;
    case 'arch_back': return `<path d="M 92 66 Q 74 88 86 114" stroke="${C.arrow}" stroke-width="3.8" stroke-linecap="round" fill="none" ${m}/>`;
    case 'return_upright': return `<path d="M 84 108 Q 74 84 94 64" stroke="${C.arrowWarm}" stroke-width="3.8" stroke-linecap="round" fill="none" ${mw}/>`;
    case 'feet_inline': return `<rect x="88" y="156" width="64" height="14" rx="7" fill="rgba(115,166,23,.18)" stroke="${C.arrow}" stroke-width="2" stroke-dasharray="4 3"/>`;
    case 'balance_hold': return `<circle cx="120" cy="40" r="10" fill="none" stroke="${C.arrow}" stroke-width="2.6" stroke-dasharray="4 3"/>`;
    case 'breath_expand': return `<path d="M 82 82 L 62 74 M 158 82 L 178 74" stroke="${C.arrow}" stroke-width="3.6" stroke-linecap="round" fill="none" ${m}/>`;
    case 'tilt_neck': return `<path d="M 96 34 Q 120 20 144 38" stroke="${C.arrow}" stroke-width="3.6" stroke-linecap="round" fill="none" ${m}/>`;
    default: return '';
  }
}

// ---------- ผังพิเศษสำหรับท่าเดินเลข 8 (เห็นเส้นทางเลข 8 + กรวย 2 จุดชัดเจนที่สุด) ----------
function drawFigure8Diagram(pose) {
  const dots = {
    fig8_start: [120, 96, 0],
    fig8_loop1: [70, 62, -25],
    fig8_loop2: [170, 128, 155],
  }[pose] || [120, 96, 0];
  return `<g>
    <!-- เส้นประรูปเลข 8 -->
    <path d="M 120 96 C 95 52, 42 52, 42 96 C 42 140, 95 140, 120 96 C 145 52, 198 52, 198 96 C 198 140, 145 140, 120 96" fill="none" stroke="${C.arrow}" stroke-width="4" stroke-dasharray="7 5" stroke-linecap="round"/>
    <!-- กรวย 2 จุดห่าง 2 เมตร -->
    ${drawCone(72, 108)}
    ${drawCone(168, 108)}
    <text x="120" y="160" text-anchor="middle" font-size="12" font-weight="700" fill="${C.teal}">วางจุดห่างกันประมาณ 2 เมตร</text>
    <!-- ตัวผู้เดินบนเส้นทาง -->
    <g transform="translate(${dots[0]},${dots[1]})">
      <circle cx="0" cy="0" r="15" fill="${C.halo}"/>
      <circle cx="0" cy="0" r="11" fill="${C.hoodie}" stroke="${C.teal}" stroke-width="3"/>
      <circle cx="0" cy="-2" r="6" fill="${C.hair}"/>
    </g>
  </g>`;
}

// ---------- ผังท่าทุกท่า (ครบทุก pose key ของทั้ง 32 ท่า) ----------
function renderPoseContent(pose, arrow, uid) {
  if (pose.startsWith('fig8_')) return drawFigure8Diagram(pose);

  let scene = '';
  switch (pose) {
    // อบอุ่นร่างกาย
    case 'wu_head_center': scene = drawFrontFigure({ lArm: -14, rArm: 14, halo: [120, 52, 22] }); break;
    case 'wu_head_right': scene = drawFrontFigure({ lookX: 5.5, lArm: -14, rArm: 14, halo: [120, 52, 22] }); break;
    case 'wu_head_left': scene = drawFrontFigure({ lookX: -5.5, lArm: -14, rArm: 14, halo: [120, 52, 22] }); break;
    case 'wu_chin_ready': scene = drawSideFigure({ headX: 6, bArm: 6, fArm: 8, halo: [122, 52, 20] }); break;
    case 'wu_chin_tuck': scene = drawSideFigure({ headX: -4, head: 4, bArm: 6, fArm: 8, halo: [114, 52, 20] }); break;
    case 'wu_twist_center': scene = drawFrontFigure({ lArm: -38, lFore: 25, rArm: 38, rFore: -25, halo: [120, 92, 22] }); break;
    case 'wu_twist_right': scene = drawFrontFigure({ headOffX: 4, lookX: 5, lArm: -28, lFore: 34, rArm: 44, rFore: -30, halo: [124, 92, 22] }); break;
    case 'wu_twist_left': scene = drawFrontFigure({ headOffX: -4, lookX: -5, lArm: -44, lFore: 30, rArm: 28, rFore: -34, halo: [116, 92, 22] }); break;
    case 'wu_ankle_ready':
      scene = drawChair(96, 134, 1, 'sit') + drawSideFigure({ hx: 102, hy: 131, bThigh: 86, bShin: 2, fThigh: 72, fShin: 24, fFoot: 0, fArm: 16, fFore: 40, halo: [148, 158, 18] }); break;
    case 'wu_ankle_spin':
      scene = drawChair(96, 134, 1, 'sit') + drawSideFigure({ hx: 102, hy: 131, bThigh: 86, bShin: 2, fThigh: 72, fShin: 28, fFoot: 28, fArm: 16, fFore: 40, halo: [152, 154, 20] }); break;
    case 'wu_ankle_other':
      scene = drawChair(96, 134, 1, 'sit') + drawSideFigure({ hx: 102, hy: 131, bThigh: 70, bShin: 28, bFoot: -22, fThigh: 86, fShin: 2, fArm: 16, fFore: 40, halo: [148, 158, 18] }); break;
    case 'wu_back_ready': scene = drawSideFigure({ torso: 0, fArm: -18, fFore: 14, bArm: -16, bFore: 12, halo: [114, 94, 20] }); break;
    case 'wu_back_arch': scene = drawSideFigure({ hx: 122, torso: -16, head: -6, fArm: -24, fFore: 12, bArm: -22, bFore: 10, halo: [112, 90, 22] }); break;

    // STR พลังกล้ามเนื้อ
    case 'sts_sit':
      scene = drawChair(90, 134, 1, 'sit') + drawSideFigure({ hx: 96, hy: 131, torso: 4, bThigh: 86, bShin: 2, fThigh: 86, fShin: 2, fArm: 22, fFore: 55, bArm: 22, bFore: 55 }); break;
    case 'sts_lean':
      scene = drawChair(90, 134, 1, 'sit') + drawSideFigure({ hx: 102, hy: 127, torso: 26, bThigh: 76, bShin: -8, fThigh: 76, fShin: -8, fArm: 42, fFore: 68, bArm: 40, bFore: 64, halo: [122, 132, 20] }); break;
    case 'sts_stand':
      scene = drawChair(84, 134, 1, 'sit') + drawSideFigure({ hx: 126, hy: 108, torso: 0, bThigh: 2, bShin: 0, fThigh: -2, fShin: 0, fArm: 10, fFore: 18, halo: [126, 124, 20] }); break;

    case 'knee_ext_sit':
      scene = drawChair(94, 134, 1, 'sit') + drawSideFigure({ hx: 100, hy: 131, bThigh: 86, bShin: 2, fThigh: 86, fShin: 2, fArm: 16, fFore: 30, halo: [136, 148, 18] }); break;
    case 'knee_ext_up':
      scene = drawChair(94, 134, 1, 'sit') + drawSideFigure({ hx: 100, hy: 131, bThigh: 86, bShin: 2, fThigh: 86, fShin: 82, fFoot: 18, fArm: 16, fFore: 30, halo: [152, 134, 22] }); break;

    case 'knee_flex_ready':
      scene = drawChair(156, 122, 1, 'front') + drawSideFigure({ hx: 108, hy: 108, fArm: 36, fFore: 62, bArm: 34, bFore: 58, halo: [104, 140, 18] }); break;
    case 'knee_flex_up':
      scene = drawChair(156, 122, 1, 'front') + drawSideFigure({ hx: 108, hy: 108, fThigh: -4, fShin: -82, fFoot: -12, fArm: 36, fFore: 62, bArm: 34, bFore: 58, halo: [88, 134, 22] }); break;

    case 'hip_abd_ready':
      scene = drawChair(76, 124, 1, 'side') + drawFrontFigure({ cx: 126, lArm: -38, lFore: -16, rArm: 16, rFore: 10, halo: [142, 134, 18] }); break;
    case 'hip_abd_out':
      scene = drawChair(76, 124, 1, 'side') + drawFrontFigure({ cx: 126, lArm: -38, lFore: -16, rArm: 22, rFore: 14, rThigh: 38, rShin: 36, halo: [156, 132, 22] }); break;

    case 'calf_ready':
      scene = drawChair(156, 122, 1, 'front') + drawSideFigure({ hx: 108, hy: 108, fArm: 36, fFore: 62, bArm: 34, bFore: 58, halo: [110, 160, 18] }); break;
    case 'calf_up':
      scene = drawChair(156, 122, 1, 'front') + drawSideFigure({ hx: 108, hy: 96, fFoot: -34, bFoot: -34, fArm: 28, fFore: 52, bArm: 26, bFore: 48, halo: [112, 152, 22] }); break;

    case 'toe_ready':
      scene = drawChair(156, 122, 1, 'front') + drawSideFigure({ hx: 108, hy: 108, fArm: 36, fFore: 62, bArm: 34, bFore: 58, halo: [116, 160, 18] }); break;
    case 'toe_up':
      scene = drawChair(156, 122, 1, 'front') + drawSideFigure({ hx: 108, hy: 108, fFoot: 34, bFoot: 34, fArm: 36, fFore: 62, bArm: 34, bFore: 58, halo: [120, 158, 22] }); break;

    case 'wall_ready':
      scene = drawWall(166) + drawSideFigure({ hx: 106, hy: 109, torso: 14, bThigh: -14, bShin: -12, fThigh: -14, fShin: -12, fArm: 78, fFore: 86, bArm: 76, bFore: 84, halo: [148, 76, 18] }); break;
    case 'wall_in':
      scene = drawWall(166) + drawSideFigure({ hx: 118, hy: 112, torso: 28, bThigh: -26, bShin: -22, fThigh: -26, fShin: -22, fArm: 36, fFore: 105, bArm: 34, bFore: 102, halo: [144, 78, 22] }); break;

    case 'curl_down':
      scene = drawChair(120, 124, 1, 'side') + drawFrontFigure({ cx: 120, hy: 116, lThigh: -12, lShin: -4, rThigh: 12, rShin: 4, lArm: -16, lFore: -8, rArm: 18, rFore: 10, bottleR: true, halo: [146, 114, 18] }); break;
    case 'curl_up':
      scene = drawChair(120, 124, 1, 'side') + drawFrontFigure({ cx: 120, hy: 116, lThigh: -12, lShin: -4, rThigh: 12, rShin: 4, lArm: -16, lFore: -8, rArm: 14, rFore: 146, bottleR: true, halo: [144, 82, 22] }); break;

    case 'band_ready':
      scene = drawWall(178) + drawSideFigure({ hx: 98, hy: 108, fArm: 78, fFore: 86, bArm: 74, bFore: 82, bandAnchor: [178, 80], halo: [130, 82, 18] }); break;
    case 'band_pull':
      scene = drawWall(178) + drawSideFigure({ hx: 98, hy: 108, fArm: -22, fFore: 78, bArm: -26, bFore: 74, bandAnchor: [178, 80], halo: [98, 82, 22] }); break;

    // STA ความอึด
    case 'walk_step_r':
      scene = drawSideFigure({ hx: 114, hy: 106, torso: 6, fThigh: 28, fShin: 16, fFoot: 14, bThigh: -22, bShin: -34, bFoot: -24, fArm: -22, fFore: 20, bArm: 32, bFore: 68 }); break;
    case 'walk_step_l':
      scene = drawSideFigure({ hx: 124, hy: 106, torso: 6, bThigh: 28, bShin: 16, bFoot: 14, fThigh: -22, fShin: -34, fFoot: -24, bArm: -22, bFore: 20, fArm: 32, fFore: 68 }); break;

    case 'seat_march_r':
      scene = drawChair(96, 134, 1, 'sit') + drawSideFigure({ hx: 102, hy: 131, bThigh: 86, bShin: 2, fThigh: 112, fShin: 12, fArm: -14, fFore: 34, bArm: 28, bFore: 68, halo: [134, 138, 18] }); break;
    case 'seat_march_l':
      scene = drawChair(96, 134, 1, 'sit') + drawSideFigure({ hx: 102, hy: 131, fThigh: 86, fShin: 2, bThigh: 112, bShin: 12, fArm: 28, fFore: 68, bArm: -14, bFore: 34, halo: [134, 138, 18] }); break;

    case 'march_r':
      scene = drawChair(76, 122, 1, 'side') + drawSideFigure({ hx: 122, hy: 108, fThigh: 68, fShin: -6, bThigh: 0, bShin: 0, fArm: -14, fFore: 22, bArm: 34, bFore: 72, halo: [146, 126, 20] }); break;
    case 'march_l':
      scene = drawChair(76, 122, 1, 'side') + drawSideFigure({ hx: 122, hy: 108, bThigh: 68, bShin: -6, fThigh: 0, fShin: 0, bArm: -14, bFore: 22, fArm: 34, fFore: 72, halo: [146, 126, 20] }); break;

    // AGI ความคล่องแคล่ว
    case 'side_ready':
      scene = drawFrontFigure({ cx: 106, lThigh: -3, lShin: -2, rThigh: 3, rShin: 2 }); break;
    case 'side_open':
      scene = drawFrontFigure({ cx: 122, lThigh: -22, lShin: -16, rThigh: 26, rShin: 22, halo: [146, 152, 20] }); break;
    case 'side_close':
      scene = drawFrontFigure({ cx: 138, lThigh: -4, lShin: -2, rThigh: 4, rShin: 2 }); break;

    case 'back_ready':
      scene = drawWall(176) + drawSideFigure({ hx: 132, hy: 108, fArm: 22, fFore: 54 }); break;
    case 'back_step1':
      scene = drawWall(176) + drawSideFigure({ hx: 116, hy: 108, bThigh: -26, bShin: -18, bFoot: -16, fThigh: 12, fShin: 8, fArm: 26, fFore: 60, halo: [96, 156, 18] }); break;
    case 'back_step2':
      scene = drawWall(176) + drawSideFigure({ hx: 104, hy: 108, fThigh: -26, fShin: -18, fFoot: -16, bThigh: 12, bShin: 8, fArm: 26, fFore: 60, halo: [86, 156, 18] }); break;

    case 'ug_stand':
      scene = drawChair(68, 122, 1, 'sit') + drawCone(190) + drawSideFigure({ hx: 82, hy: 112, torso: 22, bThigh: 66, bShin: -6, fThigh: 66, fShin: -6, fArm: 38, fFore: 62 }); break;
    case 'ug_walk':
      scene = drawChair(54, 122, 1, 'sit') + drawCone(192) + drawSideFigure({ hx: 126, hy: 106, torso: 6, fThigh: 24, fShin: 14, bThigh: -20, bShin: -26, fArm: -18, fFore: 18, bArm: 26, bFore: 58 }); break;
    case 'ug_turn':
      scene = drawChair(54, 122, 1, 'sit') + drawCone(192) + drawSideFigure({ hx: 158, hy: 107, facing: -1, torso: 4, fThigh: 18, fShin: 8, bThigh: -14, bShin: -18, fArm: -12, fFore: 18 }); break;
    case 'ug_sit':
      scene = drawChair(68, 122, 1, 'sit') + drawCone(190) + drawSideFigure({ hx: 78, hy: 117, torso: 12, bThigh: 82, bShin: 2, fThigh: 82, fShin: 2, fArm: 24, fFore: 52 }); break;

    // BAL การทรงตัว
    case 'tandem_setup':
    case 'tandem_hold':
      scene = drawChair(76, 122, 1, 'side') + drawSideFigure({ hx: 122, hy: 108, fThigh: 12, fShin: 4, bThigh: -12, bShin: -4, fArm: 14, fFore: 24, halo: [122, 162, 22] }); break;
    case 'tandem_swap':
      scene = drawChair(76, 122, 1, 'side') + drawSideFigure({ hx: 122, hy: 108, bThigh: 12, bShin: 4, fThigh: -12, fShin: -4, fArm: 14, fFore: 24, halo: [122, 162, 22] }); break;

    case 'twalk_1':
      scene = drawWall(182) + drawSideFigure({ hx: 104, hy: 108, fThigh: 12, fShin: 4, bThigh: -12, bShin: -4, fArm: 22, fFore: 46, halo: [108, 162, 20] }); break;
    case 'twalk_2':
      scene = drawWall(182) + drawSideFigure({ hx: 120, hy: 108, fThigh: 24, fShin: 4, bThigh: -8, bShin: -6, fArm: 24, fFore: 52, halo: [130, 160, 20] }); break;
    case 'twalk_3':
      scene = drawWall(182) + drawSideFigure({ hx: 134, hy: 108, bThigh: 12, bShin: 4, fThigh: -12, fShin: -4, fArm: 22, fFore: 46, halo: [138, 162, 20] }); break;

    case 'oneleg_ready':
      scene = drawChair(74, 124, 1, 'side') + drawFrontFigure({ cx: 126, lArm: -38, lFore: -16, rArm: 20, rFore: 12, halo: [138, 152, 18] }); break;
    case 'oneleg_hold':
      scene = drawChair(74, 124, 1, 'side') + drawFrontFigure({ cx: 126, lArm: -38, lFore: -16, rArm: 32, rFore: 24, rThigh: 24, rShin: -18, halo: [142, 140, 22] }); break;

    case 'kbend_ready':
      scene = drawChair(156, 122, 1, 'front') + drawSideFigure({ hx: 108, hy: 108, fArm: 36, fFore: 62, bArm: 34, bFore: 58, halo: [112, 134, 18] }); break;
    case 'kbend_low':
      scene = drawChair(156, 122, 1, 'front') + drawSideFigure({ hx: 102, hy: 120, torso: 14, fThigh: 36, fShin: -22, bThigh: 36, bShin: -22, fArm: 42, fFore: 66, bArm: 40, bFore: 62, halo: [118, 138, 22] }); break;

    case 'hwalk_ready':
      scene = drawWall(180) + drawSideFigure({ hx: 112, hy: 108, fFoot: 34, bFoot: 34, fArm: 24, fFore: 48, halo: [118, 160, 20] }); break;
    case 'hwalk_step':
      scene = drawWall(180) + drawSideFigure({ hx: 120, hy: 108, fThigh: 18, fShin: 12, fFoot: 36, bThigh: -14, bShin: -10, bFoot: 28, fArm: 22, fFore: 44, halo: [130, 158, 22] }); break;
    case 'hwalk_step2':
      scene = drawWall(180) + drawSideFigure({ hx: 132, hy: 108, bThigh: 18, bShin: 12, bFoot: 36, fThigh: -14, fShin: -10, fFoot: 28, fArm: 22, fFore: 44, halo: [140, 158, 22] }); break;

    case 'toewalk_ready':
      scene = drawWall(180) + drawSideFigure({ hx: 112, hy: 98, fFoot: -34, bFoot: -34, fArm: 22, fFore: 44, halo: [114, 154, 20] }); break;
    case 'toewalk_step':
      scene = drawWall(180) + drawSideFigure({ hx: 122, hy: 98, fThigh: 18, fShin: 10, fFoot: -34, bThigh: -16, bShin: -12, bFoot: -32, fArm: 22, fFore: 44, halo: [130, 152, 22] }); break;
    case 'toewalk_step2':
      scene = drawWall(180) + drawSideFigure({ hx: 134, hy: 98, bThigh: 18, bShin: 10, bFoot: -34, fThigh: -16, fShin: -12, fFoot: -32, fArm: 22, fFore: 44, halo: [140, 152, 22] }); break;

    case 'htb_1':
      scene = drawWall(182) + drawSideFigure({ hx: 134, hy: 108, fThigh: 10, fShin: 4, bThigh: -10, bShin: -4, fArm: 22, fFore: 46 }); break;
    case 'htb_2':
      scene = drawWall(182) + drawSideFigure({ hx: 120, hy: 108, bThigh: -22, bShin: -12, fThigh: 12, fShin: 6, fArm: 24, fFore: 50, halo: [104, 160, 20] }); break;
    case 'htb_3':
      scene = drawWall(182) + drawSideFigure({ hx: 108, hy: 108, fThigh: -22, fShin: -12, bThigh: 12, bShin: 6, fArm: 24, fFore: 50, halo: [94, 160, 20] }); break;

    // ท่านั่งเบาๆ ระดับ 0
    case 'seat_str_ready':
      scene = drawChair(94, 134, 1, 'sit') + drawSideFigure({ hx: 100, hy: 131, bThigh: 86, bShin: 2, fThigh: 86, fShin: 2, fArm: 14, fFore: 24 }); break;
    case 'seat_str_up':
      scene = drawChair(94, 134, 1, 'sit') + drawSideFigure({ hx: 100, hy: 131, bThigh: 86, bShin: 2, fThigh: 86, fShin: 80, fFoot: 16, fArm: 84, fFore: 88, bArm: 78, bFore: 82, halo: [148, 112, 22] }); break;

    case 'seat_bal_ready':
      scene = drawChair(120, 124, 1, 'side') + drawFrontFigure({ cx: 120, hy: 116, lThigh: -12, lShin: -4, rThigh: 12, rShin: 4, lArm: -20, lFore: 14, rArm: 20, rFore: -14 }); break;
    case 'seat_bal_r':
      scene = drawChair(120, 124, 1, 'side') + drawFrontFigure({ cx: 120, hy: 116, lThigh: -12, lShin: -4, rThigh: 28, rShin: -6, lArm: -22, lFore: 14, rArm: 22, rFore: -14, halo: [140, 142, 20] }); break;
    case 'seat_bal_l':
      scene = drawChair(120, 124, 1, 'side') + drawFrontFigure({ cx: 120, hy: 116, rThigh: 12, rShin: 4, lThigh: -28, lShin: 6, lArm: -22, lFore: 14, rArm: 22, rFore: -14, halo: [100, 142, 20] }); break;

    case 'seat_str_breathe':
      scene = drawChair(120, 124, 1, 'side') + drawFrontFigure({ cx: 120, hy: 116, lThigh: -12, lShin: -4, rThigh: 12, rShin: 4, lArm: -54, lFore: -42, rArm: 54, rFore: 42, halo: [120, 88, 22] }); break;
    case 'seat_str_neck_l':
      scene = drawChair(120, 124, 1, 'side') + drawFrontFigure({ cx: 120, hy: 116, headTilt: -22, headOffX: -4, lThigh: -12, lShin: -4, rThigh: 12, rShin: 4, lArm: -16, lFore: -8, rArm: 16, rFore: 8, halo: [126, 66, 18] }); break;
    case 'seat_str_neck_r':
      scene = drawChair(120, 124, 1, 'side') + drawFrontFigure({ cx: 120, hy: 116, headTilt: 22, headOffX: 4, lThigh: -12, lShin: -4, rThigh: 12, rShin: 4, lArm: -16, lFore: -8, rArm: 16, rFore: 8, halo: [114, 66, 18] }); break;

    default:
      scene = drawFrontFigure({});
  }

  return `${scene}${drawArrow(arrow, uid)}`;
}

let svgSeq = 0;
export function renderExerciseStepSvg(guide, stepIndex = 0, compact = false) {
  const step = guide?.steps?.[stepIndex] || guide?.steps?.[0];
  if (!step) return '';
  const uid = ++svgSeq;
  const body = renderPoseContent(step.pose, compact ? '' : step.arrow, uid);
  return `<svg class="ex-svg" viewBox="0 0 240 190" role="img" aria-label="${guide.name} — ${step.title}">
    <defs>
      <linearGradient id="exbg-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${C.bgTop}"/>
        <stop offset="100%" stop-color="${C.bgBot}"/>
      </linearGradient>
      <marker id="ex-arr-${uid}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${C.arrow}"/>
      </marker>
      <marker id="ex-arr-w-${uid}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
        <path d="M 1 1.5 L 8.5 5 L 1 8.5 z" fill="${C.arrowWarm}"/>
      </marker>
    </defs>
    <rect x="0" y="0" width="240" height="190" rx="18" fill="url(#exbg-${uid})"/>
    ${step.pose.startsWith('fig8_') ? '' : `<line x1="20" y1="${FLOOR_Y}" x2="220" y2="${FLOOR_Y}" stroke="${C.floor}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="120" cy="${FLOOR_Y + 2}" rx="64" ry="5" fill="${C.shadow}"/>`}
    ${body}
  </svg>`;
}

/** ภาพย่อหน้าการ์ดคลังท่า (เลือกขั้นที่ 2 ซึ่งเป็นจังหวะท่าที่เห็นชัดที่สุด) */
export function renderExerciseThumbSvg(guide) {
  const bestIdx = guide?.steps?.length > 1 ? 1 : 0;
  return renderExerciseStepSvg(guide, bestIdx, false);
}
