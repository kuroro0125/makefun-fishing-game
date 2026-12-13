// Procedural fish drawing: distinct silhouettes per species.shape, hue + rarity markings.
export function drawFish(ctx, species, x, y, scale = 1, flip = false, alpha = 1, opts = {}) {
  const hue = species && Number.isFinite(species.hue) ? species.hue : 200;
  const rarity = species ? species.rarity : 'common';
  const shape = (species && species.shape) || 'fish';
  const sil = !!(opts && opts.silhouette);
  const L = 120 * scale, H = 44 * scale;
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;
  const c = {
    body: sil ? '#22363f' : `hsl(${hue},62%,${rarity === 'legendary' ? 58 : 48}%)`,
    dark: sil ? '#16262e' : `hsl(${hue},65%,30%)`,
    light: sil ? '#2e4a55' : `hsl(${hue},75%,78%)`,
    accent: sil ? '#22363f' : `hsl(${(hue + 40) % 360},80%,62%)`,
  };
  const grad = (y0, y1) => {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, c.dark); g.addColorStop(0.45, c.body); g.addColorStop(1, c.light);
    return g;
  };
  const eye = (ex, ey, r) => {
    if (sil) return;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#10222a';
    ctx.beginPath(); ctx.arc(ex + r * 0.3, ey, r * 0.52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ex + r * 0.5, ey - r * 0.35, r * 0.2, 0, Math.PI * 2); ctx.fill();
  };
  const spots = (n, spreadX, spreadY, r) => {
    if (sil) return;
    ctx.fillStyle = rarity === 'legendary' ? 'rgba(255,230,140,0.95)'
      : rarity === 'epic' ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.45)';
    for (let i = 0; i < n; i++) {
      const sx = -spreadX / 2 + (n === 1 ? spreadX / 2 : spreadX * i / (n - 1));
      const sy = Math.sin(i * 2.3) * spreadY;
      ctx.beginPath(); ctx.arc(sx, sy, r * (0.7 + 0.3 * Math.sin(i * 1.7) ** 2), 0, Math.PI * 2); ctx.fill();
    }
  };
  const stripes = (n, x0, dx, yTop, yBot) => {
    if (sil || rarity === 'common') return;
    ctx.strokeStyle = rarity === 'legendary' ? 'rgba(255,214,90,0.95)' : 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 3.6 * scale; ctx.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + i * dx, yTop);
      ctx.quadraticCurveTo(x0 + i * dx + 7 * scale, (yTop + yBot) / 2, x0 + i * dx, yBot);
      ctx.stroke();
    }
  };

  if (shape === 'ray') {
    // diamond wings, whip tail trailing left, eyes on top
    ctx.strokeStyle = c.dark; ctx.lineWidth = 3.4 * scale; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-L * 0.28, H * 0.1);
    ctx.quadraticCurveTo(-L * 0.55, H * 0.34, -L * 0.78, H * 0.62); ctx.stroke();
    ctx.fillStyle = grad(-H * 0.75, H * 0.75);
    ctx.beginPath();
    ctx.moveTo(L * 0.52, 0);
    ctx.quadraticCurveTo(L * 0.1, -H * 0.85, -L * 0.34, -H * 0.5);
    ctx.quadraticCurveTo(-L * 0.44, 0, -L * 0.34, H * 0.5);
    ctx.quadraticCurveTo(L * 0.1, H * 0.85, L * 0.52, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(L * 0.08, H * 0.2, L * 0.3, H * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    spots(6, L * 0.55, H * 0.34, 3.4 * scale);
    eye(L * 0.34, -H * 0.22, 5.5 * scale); eye(L * 0.34, H * 0.22, 5.5 * scale);
  } else if (shape === 'eel') {
    // long sine ribbon with a continuous fin fringe
    const wave = (yy, amp) => {
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const px = -L * 0.62 + (i / 24) * L * 1.14;
        const py = yy + Math.sin(i / 24 * Math.PI * 2.6) * amp;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
    };
    ctx.strokeStyle = c.dark; ctx.lineWidth = H * 0.52; ctx.lineCap = 'round';
    wave(0, H * 0.3); ctx.stroke();
    ctx.strokeStyle = grad(-H * 0.4, H * 0.4); ctx.lineWidth = H * 0.4;
    wave(0, H * 0.3); ctx.stroke();
    ctx.strokeStyle = c.light; ctx.lineWidth = H * 0.13;
    wave(H * 0.1, H * 0.3); ctx.stroke();
    spots(7, L * 0.85, H * 0.2, 2.8 * scale);
    eye(L * 0.42, H * 0.12, 5 * scale);
    if (!sil) {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.2 * scale;
      ctx.beginPath(); ctx.arc(L * 0.5, H * 0.3, 4.5 * scale, 0.4, 2.2); ctx.stroke();
    }
  } else if (shape === 'squid') {
    // pointed mantle to the right, fin wings, tentacle bundle to the left
    ctx.strokeStyle = c.body; ctx.lineWidth = 5 * scale; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const off = (i - 2.5) * H * 0.16;
      ctx.beginPath(); ctx.moveTo(-L * 0.08, off * 0.5);
      ctx.quadraticCurveTo(-L * 0.42, off * 1.5, -L * 0.66, off * 1.9 + Math.sin(i * 2.1) * H * 0.12);
      ctx.stroke();
    }
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(L * 0.3, -H * 0.34); ctx.quadraticCurveTo(L * 0.62, -H * 0.72, L * 0.72, -H * 0.2);
    ctx.quadraticCurveTo(L * 0.5, -H * 0.1, L * 0.3, -H * 0.05); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(L * 0.3, H * 0.34); ctx.quadraticCurveTo(L * 0.62, H * 0.72, L * 0.72, H * 0.2);
    ctx.quadraticCurveTo(L * 0.5, H * 0.1, L * 0.3, H * 0.05); ctx.closePath(); ctx.fill();
    ctx.fillStyle = grad(-H * 0.55, H * 0.55);
    ctx.beginPath();
    ctx.moveTo(-L * 0.12, -H * 0.42);
    ctx.quadraticCurveTo(L * 0.34, -H * 0.58, L * 0.7, 0);
    ctx.quadraticCurveTo(L * 0.34, H * 0.58, -L * 0.12, H * 0.42);
    ctx.quadraticCurveTo(-L * 0.2, 0, -L * 0.12, -H * 0.42);
    ctx.fill();
    stripes(3, L * 0.12, L * 0.16, -H * 0.42, H * 0.42);
    spots(5, L * 0.4, H * 0.24, 2.8 * scale);
    eye(-L * 0.02, -H * 0.2, 6.5 * scale);
  } else if (shape === 'round') {
    // near-disc body (sunfish / puffer), small tail and stubby fins
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(-L * 0.34, 0); ctx.lineTo(-L * 0.52, -H * 0.34);
    ctx.quadraticCurveTo(-L * 0.44, 0, -L * 0.52, H * 0.34); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.05, -H * 0.72); ctx.quadraticCurveTo(L * 0.16, -H * 1.15, L * 0.3, -H * 0.66);
    ctx.quadraticCurveTo(L * 0.08, -H * 0.5, -L * 0.05, -H * 0.72); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.05, H * 0.72); ctx.quadraticCurveTo(L * 0.16, H * 1.15, L * 0.3, H * 0.66);
    ctx.quadraticCurveTo(L * 0.08, H * 0.5, -L * 0.05, H * 0.72); ctx.fill();
    ctx.fillStyle = grad(-H * 0.85, H * 0.85);
    ctx.beginPath(); ctx.ellipse(L * 0.02, 0, L * 0.4, H * 0.86, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.ellipse(L * 0.08, H * 0.34, L * 0.26, H * 0.34, 0, 0, Math.PI * 2); ctx.fill();
    spots(8, L * 0.5, H * 0.5, 3.6 * scale);
    eye(L * 0.26, -H * 0.3, 6 * scale);
    if (!sil) {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.6 * scale;
      ctx.beginPath(); ctx.arc(L * 0.4, H * 0.08, 5 * scale, 0, Math.PI * 2); ctx.stroke();
    }
  } else if (shape === 'long') {
    // slim pike/gar: elongated body, beak snout, fins set far back
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(-L * 0.44, 0); ctx.lineTo(-L * 0.66, -H * 0.5);
    ctx.quadraticCurveTo(-L * 0.56, 0, -L * 0.66, H * 0.5); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.34, -H * 0.2); ctx.quadraticCurveTo(-L * 0.16, -H * 0.72, -L * 0.02, -H * 0.18);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.34, H * 0.2); ctx.quadraticCurveTo(-L * 0.16, H * 0.72, -L * 0.02, H * 0.18);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = grad(-H * 0.3, H * 0.3);
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, 0);
    ctx.quadraticCurveTo(-L * 0.05, -H * 0.34, L * 0.3, -H * 0.2);
    ctx.lineTo(L * 0.72, -H * 0.03); ctx.lineTo(L * 0.72, H * 0.05);
    ctx.lineTo(L * 0.3, H * 0.22);
    ctx.quadraticCurveTo(-L * 0.05, H * 0.34, -L * 0.5, 0);
    ctx.fill();
    spots(8, L * 0.75, H * 0.13, 2.7 * scale);
    eye(L * 0.34, -H * 0.1, 5 * scale);
    if (!sil) {
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2 * scale;
      ctx.beginPath(); ctx.moveTo(L * 0.36, H * 0.04); ctx.lineTo(L * 0.7, H * 0.01); ctx.stroke();
    }
  } else if (shape === 'catfish') {
    // broad flat head, long barbels, tapering body, adipose hump
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(-L * 0.42, 0); ctx.lineTo(-L * 0.64, -H * 0.55);
    ctx.quadraticCurveTo(-L * 0.52, 0, -L * 0.64, H * 0.55); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.12, -H * 0.4); ctx.quadraticCurveTo(L * 0.08, -H * 0.95, L * 0.26, -H * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = grad(-H * 0.55, H * 0.55);
    ctx.beginPath();
    ctx.moveTo(-L * 0.48, 0);
    ctx.quadraticCurveTo(-L * 0.1, -H * 0.5, L * 0.28, -H * 0.52);
    ctx.quadraticCurveTo(L * 0.56, -H * 0.4, L * 0.56, 0);
    ctx.quadraticCurveTo(L * 0.56, H * 0.42, L * 0.26, H * 0.52);
    ctx.quadraticCurveTo(-L * 0.12, H * 0.5, -L * 0.48, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.beginPath(); ctx.ellipse(L * 0.12, H * 0.26, L * 0.3, H * 0.16, 0, 0, Math.PI * 2); ctx.fill();
    spots(6, L * 0.6, H * 0.26, 3 * scale);
    // barbels sweeping back from the mouth
    ctx.strokeStyle = c.dark; ctx.lineWidth = 2.6 * scale; ctx.lineCap = 'round';
    [[-0.34, -1.15], [-0.12, -0.95], [0.14, 0.95], [0.36, 1.2]].forEach(([dy, sweep]) => {
      ctx.beginPath(); ctx.moveTo(L * 0.54, H * dy);
      ctx.quadraticCurveTo(L * 0.78, H * dy * 1.6, L * (0.54 + sweep * 0.28), H * (dy * 2.1));
      ctx.stroke();
    });
    eye(L * 0.38, -H * 0.24, 4.6 * scale);
    if (!sil) {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.6 * scale;
      ctx.beginPath(); ctx.arc(L * 0.52, H * 0.1, 6 * scale, 0.5, 2.6); ctx.stroke();
    }
  } else if (shape === 'seahorse') {
    // upright S-curve: coronet, tubular snout, belly, curled tail
    ctx.strokeStyle = grad(-H, H); ctx.lineCap = 'round';
    ctx.lineWidth = H * 0.42;
    ctx.beginPath();
    ctx.moveTo(L * 0.1, -H * 0.78);
    ctx.quadraticCurveTo(-L * 0.06, -H * 0.3, L * 0.02, H * 0.08);
    ctx.quadraticCurveTo(L * 0.1, H * 0.48, -L * 0.06, H * 0.78);
    ctx.stroke();
    ctx.lineWidth = H * 0.3;
    ctx.beginPath();
    ctx.moveTo(-L * 0.06, H * 0.78);
    ctx.quadraticCurveTo(-L * 0.3, H * 1.02, -L * 0.34, H * 0.72);
    ctx.quadraticCurveTo(-L * 0.36, H * 0.48, -L * 0.18, H * 0.52);
    ctx.stroke();
    // belly bulge + dorsal fin flutter
    ctx.fillStyle = c.body;
    ctx.beginPath(); ctx.ellipse(L * 0.13, H * 0.22, L * 0.13, H * 0.34, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.accent;
    ctx.beginPath();
    ctx.moveTo(-L * 0.08, -H * 0.05);
    ctx.quadraticCurveTo(-L * 0.34, -H * 0.3, -L * 0.3, H * 0.22);
    ctx.quadraticCurveTo(-L * 0.16, H * 0.18, -L * 0.08, H * 0.12);
    ctx.closePath(); ctx.fill();
    // head + snout + coronet spikes
    ctx.fillStyle = c.body;
    ctx.beginPath(); ctx.ellipse(L * 0.14, -H * 0.82, L * 0.13, H * 0.3, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = c.body; ctx.lineWidth = H * 0.17;
    ctx.beginPath(); ctx.moveTo(L * 0.2, -H * 0.78); ctx.lineTo(L * 0.46, -H * 0.72); ctx.stroke();
    ctx.fillStyle = c.dark;
    for (let i = 0; i < 4; i++) {
      const bx = L * (0.02 + i * 0.055), by = -H * (1.02 + Math.sin(i * 1.4) * 0.08);
      ctx.beginPath(); ctx.moveTo(bx, by + H * 0.16); ctx.lineTo(bx + L * 0.03, by - H * 0.14);
      ctx.lineTo(bx + L * 0.06, by + H * 0.16); ctx.closePath(); ctx.fill();
    }
    // ring ridges down the trunk
    if (!sil) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2.4 * scale;
      for (let i = 0; i < 5; i++) {
        const ry = -H * 0.42 + i * H * 0.26;
        ctx.beginPath(); ctx.moveTo(-L * 0.06, ry); ctx.quadraticCurveTo(L * 0.1, ry + H * 0.08, L * 0.16, ry); ctx.stroke();
      }
    }
    eye(L * 0.17, -H * 0.9, 4.6 * scale);
  } else {
    // classic fish: forked tail, dorsal fin, rarity markings
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(-L * 0.42, 0);
    ctx.lineTo(-L * 0.68, -H * 0.62);
    ctx.quadraticCurveTo(-L * 0.55, 0, -L * 0.68, H * 0.62);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-L * 0.18, -H * 0.38);
    ctx.quadraticCurveTo(L * 0.02, -H * 0.95, L * 0.22, -H * 0.36);
    ctx.quadraticCurveTo(0, -H * 0.2, -L * 0.18, -H * 0.38);
    ctx.fill();
    const bodyPath = () => {
      ctx.beginPath();
      ctx.moveTo(-L * 0.48, 0);
      ctx.quadraticCurveTo(-L * 0.1, -H * 0.62, L * 0.34, -H * 0.34);
      ctx.quadraticCurveTo(L * 0.55, -H * 0.1, L * 0.55, 0);
      ctx.quadraticCurveTo(L * 0.55, H * 0.14, L * 0.32, H * 0.38);
      ctx.quadraticCurveTo(-L * 0.12, H * 0.6, -L * 0.48, 0);
    };
    ctx.fillStyle = grad(-H / 2, H / 2);
    bodyPath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(L * 0.05, H * 0.22, L * 0.3, H * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    bodyPath(); ctx.clip();
    if (rarity === 'uncommon' || rarity === 'rare') spots(5, L * 0.6, H * 0.14, 4.6 * scale);
    else if (rarity === 'epic' || rarity === 'legendary') {
      stripes(4, -L * 0.3, L * 0.17, -H * 0.55, H * 0.55);
      if (rarity === 'legendary') spots(7, L * 0.72, H * 0.25, 3.2 * scale);
    } else if (!sil) {
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 3 * scale;
      ctx.beginPath(); ctx.moveTo(-L * 0.05, -H * 0.5);
      ctx.quadraticCurveTo(L * 0.08, 0, -L * 0.05, H * 0.5); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = c.dark;
    ctx.beginPath();
    ctx.moveTo(L * 0.12, H * 0.18);
    ctx.quadraticCurveTo(-L * 0.05, H * 0.62, L * 0.2, H * 0.5);
    ctx.quadraticCurveTo(L * 0.24, H * 0.3, L * 0.12, H * 0.18);
    ctx.fill();
    if (!sil) {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2.5 * scale;
      ctx.beginPath(); ctx.moveTo(L * 0.3, -H * 0.34);
      ctx.quadraticCurveTo(L * 0.2, 0, L * 0.3, H * 0.36); ctx.stroke();
    }
    eye(L * 0.4, -H * 0.12, 6.5 * scale);
    if (!sil) {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2.5 * scale;
      ctx.beginPath(); ctx.arc(L * 0.5, H * 0.08, 5 * scale, 0.3, 2.4); ctx.stroke();
    }
  }
  ctx.restore();
}
