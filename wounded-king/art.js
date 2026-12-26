// All pictures are drawn here as small SVG strings: tile scenes, shields and sign icons.
(function (root) {
  const LIVE = { sky: '#d9ead8', sky2: '#93c4c0', far: '#83b393', mid: '#5c9463', near: '#3d7449', stone: '#f0e4c8', shade: '#c4ae88', roof: '#a8383c', roof2: '#7f2630', ink: '#1b2d31', water: '#3f90a8', foam: '#d5eef0', gold: '#e6b64c', leaf: '#4c8a4c', leaf2: '#2f6a40', trunk: '#6b4a35', bloom: '#f3b9bd' };
  const DEAD = { sky: '#d3ccbf', sky2: '#a8a094', far: '#9b9485', mid: '#81796b', near: '#665e52', stone: '#d2cabb', shade: '#a0988a', roof: '#74625c', roof2: '#594a46', ink: '#2c2a28', water: '#7d8486', foam: '#bfc0bd', gold: '#b9ab84', leaf: '#8b8371', leaf2: '#6f6759', trunk: '#564c43', bloom: '#a89f95' };

  const tower = (P, x, y, w, h, roof = true) => `<path fill="${P.stone}" d="M${x} ${y}h${w}v${h}h-${w}z"/><path fill="${P.shade}" d="M${x + w * 0.6} ${y}h${w * 0.4}v${h}h-${w * 0.4}z"/>` +
    (roof ? `<path fill="${P.roof}" d="M${x - 2} ${y}L${x + w / 2} ${y - w * 1.3}L${x + w + 2} ${y}z"/><path fill="${P.roof2}" d="M${x + w / 2} ${y - w * 1.3}L${x + w + 2} ${y}h-${w * 0.4 + 2}z"/>` : `<path fill="${P.stone}" d="M${x - 1} ${y - 4}h${w * 0.3}v4h-${w * 0.3}zM${x + w * 0.38} ${y - 4}h${w * 0.3}v4h-${w * 0.3}z"/><path fill="${P.shade}" d="M${x + w * 0.77} ${y - 4}h${w * 0.3}v4h-${w * 0.3}z"/>`);
  const tree = (P, x, y, s = 1) => `<path fill="${P.trunk}" d="M${x - 1.6 * s} ${y}h${3.2 * s}v${-10 * s}h${-3.2 * s}z"/><ellipse cx="${x}" cy="${y - 16 * s}" rx="${9 * s}" ry="${11 * s}" fill="${P.leaf}"/><path fill="${P.leaf2}" d="M${x + 1 * s} ${y - 27 * s}a${9 * s} ${11 * s} 0 0 1 0 ${22 * s}q${5 * s} ${-11 * s} 0 ${-22 * s}z"/>`;
  const sword = (P, x, y, h) => `<path fill="${P.foam}" d="M${x - 2} ${y}h4v${h}h-4z"/><path fill="${P.shade}" d="M${x} ${y}h2v${h}h-2z"/><path fill="${P.gold}" d="M${x - 9} ${y - 3}h18v4h-18zM${x - 1.5} ${y - 13}h3v10h-3z"/><circle cx="${x}" cy="${y - 14}" r="3" fill="${P.gold}"/>`;
  const waves = (P, y) => `<path fill="${P.water}" d="M0 ${y}h100v${100 - y}H0z"/><path stroke="${P.foam}" stroke-width="1.5" fill="none" opacity=".7" d="M8 ${y + 8}q5-4 10 0t10 0M58 ${y + 14}q5-4 10 0t10 0M24 ${y + 24}q5-4 10 0t10 0"/>`;
  const hull = P => `<path fill="${P.trunk}" d="M26 64h46q-3 13-12 14H38q-9-1-12-14z"/><path fill="${P.ink}" opacity=".25" d="M50 64h22q-3 13-12 14H50z"/><path fill="${P.trunk}" d="M48 26h2.5v38H48z"/><path fill="${P.stone}" d="M51 28q20 14 14 32H51z"/><path fill="${P.shade}" d="M47 32q-14 12-11 28h11z"/>`;

  const L = {
    castle: P => tower(P, 24, 44, 14, 32) + tower(P, 62, 44, 14, 32) + tower(P, 38, 54, 24, 22, false) + `<path fill="${P.ink}" d="M45 76v-9a5 5 0 0 1 10 0v9z"/>`,
    grail: P => `<circle cx="50" cy="30" r="21" fill="${P.gold}" opacity=".35"/><circle cx="50" cy="30" r="14" fill="${P.gold}" opacity=".5"/>` + tower(P, 18, 54, 12, 26) + tower(P, 70, 54, 12, 26) + tower(P, 32, 60, 36, 20, false) + `<path fill="${P.ink}" d="M44 80V70a6 6 0 0 1 12 0v10z"/><path fill="${P.gold}" d="M40 20h20q0 14-8 16v5h5v3H43v-3h5v-5q-8-2-8-16z"/><path fill="${P.stone}" d="M43 22h4q0 7 3 11-7-2-7-11z"/>`,
    chapel: P => `<path fill="${P.stone}" d="M34 48h32v30H34z"/><path fill="${P.shade}" d="M54 48h12v30H54z"/><path fill="${P.roof}" d="M29 50L50 26l21 24z"/><path fill="${P.roof2}" d="M50 26l21 24H54z"/><path fill="${P.ink}" d="M40 78V66a5 5 0 0 1 10 0v12z"/><circle cx="60" cy="58" r="3.5" fill="${P.gold}"/><path fill="${P.ink}" d="M49 12h2.4v14H49zM45 16h10v2.4H45z"/>`,
    hut: P => `<path fill="${P.stone}" d="M32 56h34v21H32z"/><path fill="${P.shade}" d="M54 56h12v21H54z"/><path fill="${P.trunk}" d="M25 58q12-24 25-26 13 2 24 26z"/><path fill="${P.ink}" opacity=".25" d="M50 32q13 2 24 26H55z"/><path fill="${P.ink}" d="M40 77V65h9v12z"/>` + tree(P, 80, 80, 0.9),
    ship: P => waves(P, 66) + hull(P),
    fountain: P => tree(P, 24, 74, 1.3) + `<ellipse cx="58" cy="76" rx="24" ry="7" fill="${P.shade}"/><ellipse cx="58" cy="73" rx="24" ry="7" fill="${P.stone}"/><ellipse cx="58" cy="73" rx="18" ry="4.6" fill="${P.water}"/><path fill="${P.stone}" d="M55 52h6v21h-6z"/><ellipse cx="58" cy="52" rx="10" ry="3.4" fill="${P.stone}"/><path stroke="${P.foam}" stroke-width="2" fill="none" d="M58 50V38M58 40q-9-3-11 11M58 40q9-3 11 11"/>`,
    lake: P => waves(P, 58) + `<path fill="${P.stone}" d="M46 70q1-14 3-18l5 1q-1 9 0 17z"/>` + sword(P, 51, 28, 0) + `<path fill="${P.foam}" d="M49 4h4v24h-4z"/><path fill="${P.shade}" d="M51 4h2v24h-2z"/><path fill="${P.gold}" d="M42 27h18v3.6H42zM49.5 30h3v11h-3z"/><circle cx="51" cy="48" r="4.6" fill="${P.stone}"/><ellipse cx="50" cy="71" rx="15" ry="3" fill="none" stroke="${P.foam}" stroke-width="1.4"/>`,
    mound: P => `<path fill="${P.leaf}" d="M12 80q8-40 38-42 30 2 38 42z"/><path fill="${P.leaf2}" d="M50 38q30 2 38 42H62q2-24-12-42z"/><path fill="${P.ink}" d="M38 80V66q0-10 10-10t10 10v14z"/><path fill="${P.stone}" d="M34 56l28-3v5l-28 3z"/><path fill="${P.trunk}" d="M71 52l3-1 7 28-3 1z"/><path fill="${P.foam}" d="M66 50q6-9 15-4l-4 11q-5-3-9-1z"/>`,
    tower: P => tower(P, 38, 34, 24, 44, false) + `<path stroke="${P.ink}" stroke-width="2" fill="none" d="M46 34l4 9-5 8 6 9-4 9"/><path fill="${P.shade}" d="M22 78l6-7 8 7zM64 78l5-9 12 9z"/><path fill="${P.ink}" d="M54 52h4v7h-4z"/>`,
    bridge: P => `<path fill="${P.water}" d="M0 62h100v38H0z"/><path fill="${P.mid}" d="M0 52h20l5 48H0zM100 52H80l-5 48h25z"/><path fill="${P.shade}" d="M14 52h8l3 14H14zM78 52h8v14H75z"/><path fill="${P.foam}" d="M14 50h66l8 2.4-8 2.4H14z"/><path fill="${P.shade}" d="M14 52.4h74l-8 2.4H14z"/><path fill="${P.gold}" d="M10 44h4v17h-4zM2 51h8v3H2z"/>`,
    sword: P => waves(P, 68) + `<path fill="${P.roof}" d="M28 58l10-8h28l8 8v18H28z"/><path fill="${P.roof2}" d="M58 58h16v18H58z"/>` + sword(P, 50, 30, 22),
    apple: P => waves(P, 76) + `<path fill="${P.trunk}" d="M47 78q3-18-3-30h9q-3 14 3 30z"/><circle cx="38" cy="40" r="15" fill="${P.leaf}"/><circle cx="60" cy="38" r="17" fill="${P.leaf2}"/><circle cx="49" cy="27" r="14" fill="${P.leaf}"/>` + [[34, 36], [44, 46], [48, 22], [58, 30], [66, 42], [56, 47], [40, 27]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${P.bloom}"/>`).join(''),
    tor: P => `<path fill="${P.leaf}" d="M4 82q24-6 34-32 6-9 14 0 14 28 44 32z"/><path fill="${P.leaf2}" d="M46 46q4 1 6 4 14 28 44 32H64q-6-20-18-36z"/>` + tower(P, 40, 28, 11, 20, false) + `<path stroke="${P.stone}" stroke-width="1.6" fill="none" opacity=".7" d="M24 74q24-3 34-11M34 62q12-1 17-7"/>`,
    forest: P => tree(P, 20, 70, 1.3) + tree(P, 76, 70, 1.4) + tree(P, 38, 76, 1.6) + tree(P, 60, 80, 1.7) + `<path fill="${P.stone}" opacity=".85" d="M46 100q8-14 3-22h5q6 10 2 22z"/>`,
    moor: P => `<path fill="${P.shade}" d="M0 74q30-10 56-4t44-4v34H0z"/><path stroke="${P.trunk}" stroke-width="3" fill="none" stroke-linecap="round" d="M60 74q-2-18 4-30M62 58l-11-10M63 52l12-9M64 46l-5-10"/><path fill="${P.ink}" d="M28 46q4-4 7 0 3-4 7 0-4-1-7 3-3-4-7-3z"/>`,
    stones: P => `<ellipse cx="50" cy="76" rx="38" ry="7" fill="${P.ink}" opacity=".18"/>` + [[18, 48, 10], [36, 40, 11], [56, 40, 11], [74, 48, 10]].map(([x, y, w]) => `<path fill="${P.stone}" d="M${x} 76V${y + 3}q${w / 2}-6 ${w} 0V76z"/><path fill="${P.shade}" d="M${x + w * 0.6} 76V${y - 0.6}q2 0 ${w * 0.4} 3.6V76z"/>`).join('') + `<path fill="${P.stone}" d="M34 34h36v7H34z"/><path fill="${P.shade}" d="M34 38h36v3H34z"/>`,
    hills: P => `<path fill="${P.leaf}" d="M0 78q22-34 46-6 16-30 54 2v26H0z"/><path fill="${P.leaf2}" d="M30 60q10 4 16 12 6-12 17-16-12 14-10 44H28q14-20 2-40z"/>` + [[22, 72], [70, 70], [80, 78]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.4" fill="${P.stone}"/><circle cx="${x + 5}" cy="${y - 1}" r="2" fill="${P.ink}"/>`).join(''),
  };
  let uid = 0;
  function scene(art, withered) {
    const P = withered ? DEAD : LIVE, g = 'g' + uid++;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${P.sky2}"/><stop offset=".7" stop-color="${P.sky}"/></linearGradient></defs><path fill="url(#${g})" d="M0 0h100v100H0z"/><path fill="${P.far}" d="M0 58q20-14 42-5 24-15 58 0v47H0z"/><path fill="${P.mid}" d="M0 70q34-12 60-3 22-6 40 0v33H0z"/>${L[art](P)}<path fill="${P.near}" d="M0 88q26-8 52-3t48-3v18H0z"/></svg>`;
  }

  const F = { plain: c => `<path fill="${c}" d="M0 0h100v116H0z"/>` };
  const cross = (x, y, s, c) => `<path fill="${c}" d="M${x - s} ${y - 3 * s}h${2 * s}v${2 * s}h${2 * s}v${2 * s}h-${2 * s}v${4 * s}h-${2 * s}v-${4 * s}h-${2 * s}v-${2 * s}h${2 * s}z"/>`;
  const star = (x, y, r, c, n = 5, k = 0.4) => `<path fill="${c}" d="M${Array.from({ length: n * 2 }, (_, i) => { const a = Math.PI * i / n - Math.PI / 2, q = i % 2 ? r * k : r; return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`; }).join('L')}z"/>`;
  const drop = (x, y, c) => `<path fill="${c}" d="M${x} ${y - 16}q12 16 12 23a12 12 0 0 1-24 0q0-7 12-23z"/>`;
  const ARMS = {
    percival: F.plain('#6b3f8f') + cross(30, 32, 5, '#f0c75e') + cross(70, 32, 5, '#f0c75e') + cross(50, 72, 6.5, '#f0c75e'),
    gawain: F.plain('#c22f38') + `<path fill="none" stroke="#f0c75e" stroke-width="6" stroke-linejoin="round" d="M50 17L70 80 17 41H83L30 80z"/>`,
    morgan: F.plain('#23222b') + `<path fill="#e7e3ea" d="M22 34q10-9 20-2 6 5 8 14 14-4 32 2-9 3-12 9 6 2 9 8-14 3-22-1-3 12-13 16l2 10h-5l-2-9-6 9h-6l7-13q-12-8-11-25 0-9-10-12z"/><circle cx="33" cy="37" r="2.4" fill="#23222b"/>`,
    merlin: F.plain('#24559a') + star(50, 50, 30, '#f7f0dc', 8, 0.42) + star(22, 22, 7, '#f7f0dc') + star(80, 24, 6, '#f7f0dc'),
    dindrane: F.plain('#f6efdf') + drop(32, 38, '#b3262e') + drop(68, 38, '#b3262e') + drop(50, 78, '#b3262e'),
    palamedes: F.plain('#f6efdf') + Array.from({ length: 24 }, (_, i) => { const x = i % 4, y = i >> 2; return (x + y) % 2 ? '' : `<path fill="#23222b" d="M${x * 25} ${y * 20}h25v20h-25z"/>`; }).join(''),
    dagonet: F.plain('#efb93f') + `<path fill="#1f7a74" d="M50 0h50v58H50zM0 58h50v58H0z"/><path fill="#fff7e2" stroke="#1b2d31" stroke-width="3" d="M50 30q16 2 17 24l6 10H27l6-10q1-22 17-24z"/><circle cx="50" cy="69" r="6" fill="#1b2d31"/>`,
    ragnelle: F.plain('#1c6b66') + [0, 72, 144, 216, 288].map(a => `<circle cx="50" cy="29" r="16" fill="#f0a3ad" transform="rotate(${a} 50 50)"/>`).join('') + `<circle cx="50" cy="50" r="11" fill="#f0c75e"/>`,
  };
  let sid = 0;
  const shield = (id, cls = '') => { const c = 's' + sid++; return `<svg class="shield ${cls}" viewBox="-4 -4 108 124" aria-hidden="true"><defs><clipPath id="${c}"><path d="M2 2H98V50C98 84 74 104 50 114 26 104 2 84 2 50z"/></clipPath></defs><g clip-path="url(#${c})">${ARMS[id]}<path fill="#fff" opacity=".13" d="M0 0h50v116H0z"/></g><path fill="none" stroke="#14292e" stroke-width="6" d="M2 2H98V50C98 84 74 104 50 114 26 104 2 84 2 50z"/></svg>`; };

  const ICON = {
    sword: '<path d="M11 2h2l1 2v11h-4V4zM6 15h12v2.4H6zM10.8 17.4h2.4V21h-2.4z"/><circle cx="12" cy="21.6" r="1.7"/>',
    candle: '<path d="M12 1.5q4 4.4 4 7a4 4 0 0 1-8 0q0-2.6 4-7zM8.5 13h7v7h-7zM5.5 20h13v2.6h-13z"/>',
    cup: '<path d="M5 3h14q0 9-5.6 10.6V18H17v3H7v-3h3.6v-4.4Q5 12 5 3z"/>',
    vision: '<path d="M12 5c5 0 8.5 4 10 7-1.5 3-5 7-10 7S3.5 15 2 12c1.5-3 5-7 10-7z"/><circle cx="12" cy="12" r="3.6" fill="var(--hole,#14292e)"/>',
    search: '<path d="M10 3a7 7 0 1 1 0 14 7 7 0 0 1 0-14zm0 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM15 16.5l1.8-1.8 5 5-1.8 1.8z"/>',
    trial: '<path d="M12 2l9 4v6c0 5-4 8.5-9 10-5-1.5-9-5-9-10V6zm-1.3 5v6.6h2.6V7zm0 8.4V18h2.6v-2.6z"/>',
    vigor: '<path d="M12 21C5 15.5 2 12 2 8.2A5 5 0 0 1 12 6a5 5 0 0 1 10 2.2c0 3.8-3 7.3-10 12.8z"/>',
    riddle: '<path d="M12 2a7 7 0 0 1 7 7c0 4-4 5-5 7.5h-3.5C10.5 12 15 11.5 15 9a3 3 0 0 0-6 0H5.5A6.6 6.6 0 0 1 12 2zM10.4 18.5H14V22h-3.6z"/>',
  };
  const icon = (k, label) => `<svg class="i i-${k}" viewBox="0 0 24 24" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${ICON[k]}</svg>`;
  const flower = dead => dead
    ? `<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 29q1-10-3-15" stroke="#8d857a" stroke-width="2" fill="none"/><path d="M9 14q-6-1-6 5 5 1 6-5z" fill="#8d857a"/></svg>`
    : `<svg viewBox="0 0 24 30" aria-hidden="true"><path d="M12 29V14" stroke="#5c9463" stroke-width="2.4"/><path d="M12 25q-7 1-8-5 7 0 8 5zM12 23q6 0 8-5-7 0-8 5z" fill="#5c9463"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="12" cy="5" r="3.6" fill="#f7e6d0" transform="rotate(${a} 12 9.5)"/>`).join('')}<circle cx="12" cy="9.5" r="2.6" fill="#e6b64c"/></svg>`;
  root.WK_ART = { scene, shield, icon, flower };
})(typeof self !== 'undefined' ? self : this);
