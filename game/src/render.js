// The renderer: a chase camera behind the plane, drawing the valley with a simple
// perspective projection (scale = focal / depth). Sky, hills, pines and clouds give
// the terrain; the runway and the target rings sit on the course ahead; the plane is
// drawn in frame, banked with the stick; and the HUD carries altitude, speed and
// heading plus two lit instruments: an artificial horizon and a course progress bar.

import { COURSE, FONT, MONO, PALETTE, RING, VIEW } from './config.js';
import { groundHeightAt } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const cx = VIEW.width / 2;

  function project(plane, x, y, z) {
    const dz = z - plane.z;
    if (dz < 6) return null;
    const scale = VIEW.focal / dz;
    const camX = plane.x * 0.72;
    const camAlt = plane.altitude + 16;
    return {
      x: cx + (x - camX) * scale,
      y: VIEW.horizonY + (camAlt - y) * scale,
      scale,
      dz,
    };
  }

  function drawSky(plane) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.horizonY + 110);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.34, '#4b87c6');
    grad.addColorStop(0.58, PALETTE.skyMid);
    grad.addColorStop(0.8, '#a9d0ef');
    grad.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    // The sun, fixed high to the left of the course: a soft halo, then the disc.
    const halo = ctx.createRadialGradient(215, 96, 4, 215, 96, 104);
    halo.addColorStop(0, 'rgba(255,246,190,0.9)');
    halo.addColorStop(0.32, 'rgba(255,243,176,0.42)');
    halo.addColorStop(1, 'rgba(255,243,176,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(215, 96, 104, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(215, 96, 33, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.arc(204, 84, 11, 0, Math.PI * 2);
    ctx.fill();
    // Clouds drift with the course: a shaded belly, a lit body and a bright top.
    for (const cloud of plane.cloudsView) {
      const p = project(plane.state, cloud.x, cloud.y, cloud.z);
      if (!p || p.x < -220 || p.x > VIEW.width + 220) continue;
      const s = Math.max(6, cloud.size * p.scale);
      ctx.fillStyle = 'rgba(96,122,152,0.22)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + s * 0.17, s * 0.96, s * 0.3, 0, 0, Math.PI * 2);
      ctx.ellipse(p.x - s * 0.52, p.y + s * 0.24, s * 0.56, s * 0.2, 0, 0, Math.PI * 2);
      ctx.ellipse(p.x + s * 0.54, p.y + s * 0.24, s * 0.58, s * 0.21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.cloud;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, s, s * 0.34, 0, 0, Math.PI * 2);
      ctx.ellipse(p.x - s * 0.55, p.y + s * 0.08, s * 0.6, s * 0.24, 0, 0, Math.PI * 2);
      ctx.ellipse(p.x + s * 0.55, p.y + s * 0.08, s * 0.62, s * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.ellipse(p.x - s * 0.18, p.y - s * 0.13, s * 0.52, s * 0.16, 0, 0, Math.PI * 2);
      ctx.ellipse(p.x + s * 0.3, p.y - s * 0.09, s * 0.36, s * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawGround(plane) {
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, VIEW.horizonY, VIEW.width, VIEW.height - VIEW.horizonY);
    // Mown bands across the valley floor, one every 100 metres, scrolling with
    // speed: dark bands, pale hay bands and a faint warm tint in rotation.
    const firstBand = Math.floor(plane.state.z / 100) * 100;
    for (let i = 0; i < 16; i += 1) {
      const zNear = firstBand + i * 100;
      const nearL = project(plane.state, -900, 0, zNear);
      const farL = project(plane.state, -900, 0, zNear + 100);
      const nearR = project(plane.state, 900, 0, zNear);
      if (!nearL || !farL || !nearR) continue;
      if (i % 2 === 0 && i % 4 !== 0) continue;
      ctx.fillStyle = i % 4 === 0 ? 'rgba(226,242,178,0.13)' : PALETTE.groundDark;
      ctx.beginPath();
      ctx.moveTo(nearL.x, nearL.y);
      ctx.lineTo(nearR.x, nearR.y);
      ctx.lineTo(farL.x + (nearR.x - nearL.x), farL.y);
      ctx.lineTo(farL.x, farL.y);
      ctx.closePath();
      ctx.fill();
    }
    // The river that winds down the right side of the meadow, drawn as a ribbon
    // with a sun glint along its centre.
    const banks = [];
    for (let d = 40; d <= VIEW.viewDepth; d += 80) {
      const z = plane.state.z + d;
      const x = 150 + Math.sin(z * 0.004) * 55;
      const p = project(plane.state, x, 0, z);
      if (!p) continue;
      banks.push({ x: p.x, y: p.y, half: Math.max(1, 13 * p.scale) });
    }
    if (banks.length > 1) {
      ctx.fillStyle = PALETTE.river;
      ctx.beginPath();
      ctx.moveTo(banks[0].x - banks[0].half, banks[0].y);
      for (const b of banks) ctx.lineTo(b.x - b.half, b.y);
      for (let i = banks.length - 1; i >= 0; i -= 1) ctx.lineTo(banks[i].x + banks[i].half, banks[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      banks.forEach((b, i) => { if (i === 0) ctx.moveTo(b.x, b.y); else ctx.lineTo(b.x, b.y); });
      ctx.stroke();
    }
    // Two still lakes off the centreline, each with a bright sky reflection.
    for (const lake of [{ z: 2350, x: -238, rx: 150, ry: 34 }, { z: 4520, x: 248, rx: 185, ry: 42 }]) {
      const p = project(plane.state, lake.x, 0, lake.z);
      if (!p) continue;
      const rx = lake.rx * p.scale;
      const ry = lake.ry * p.scale;
      if (rx < 4) continue;
      ctx.fillStyle = PALETTE.river;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(p.x - rx * 0.18, p.y - ry * 0.22, rx * 0.55, ry * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawHillsAndPines(plane) {
    const items = [];
    for (const hill of plane.hillsView) items.push({ kind: 'hill', z: hill.z, hill });
    for (const pine of plane.pinesView) items.push({ kind: 'pine', z: pine.z, pine });
    items.sort((a, b) => b.z - a.z); // far first, near last
    for (const item of items) {
      if (item.kind === 'hill') {
        const { hill } = item;
        const x = hill.side * hill.offset;
        const base = project(plane.state, x, 0, hill.z);
        const peak = project(plane.state, x, hill.height, hill.z);
        if (!base || !peak) continue;
        const half = hill.width * base.scale * 0.5;
        ctx.fillStyle = hill.side < 0 ? PALETTE.farHill : PALETTE.nearHill;
        ctx.beginPath();
        ctx.moveTo(base.x - half, base.y);
        ctx.lineTo(peak.x, peak.y);
        ctx.lineTo(base.x + half, base.y);
        ctx.closePath();
        ctx.fill();
        // A shaded face on the sunless side, then distance haze over the whole
        // mountain so far peaks melt into the sky.
        ctx.fillStyle = 'rgba(28,46,58,0.22)';
        ctx.beginPath();
        ctx.moveTo(peak.x, peak.y);
        ctx.lineTo(base.x + half, base.y);
        ctx.lineTo(base.x + half * 0.18, base.y);
        ctx.closePath();
        ctx.fill();
        const haze = Math.min(0.55, Math.max(0.06, (peak.dz - 800) / 3000));
        ctx.fillStyle = `rgba(207,230,245,${haze.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(base.x - half, base.y);
        ctx.lineTo(peak.x, peak.y);
        ctx.lineTo(base.x + half, base.y);
        ctx.closePath();
        ctx.fill();
        // Snow cap with a notched lower edge.
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        const snowHalf = half * 0.24;
        const snowY = peak.y + (base.y - peak.y) * 0.17;
        ctx.beginPath();
        ctx.moveTo(peak.x - snowHalf, snowY);
        ctx.lineTo(peak.x - snowHalf * 0.4, snowY - (base.y - peak.y) * 0.035);
        ctx.lineTo(peak.x, peak.y);
        ctx.lineTo(peak.x + snowHalf * 0.45, snowY - (base.y - peak.y) * 0.05);
        ctx.lineTo(peak.x + snowHalf, snowY);
        ctx.lineTo(peak.x + snowHalf * 0.3, snowY + (base.y - peak.y) * 0.045);
        ctx.lineTo(peak.x - snowHalf * 0.25, snowY + (base.y - peak.y) * 0.04);
        ctx.closePath();
        ctx.fill();
      } else {
        const { pine } = item;
        const x = pine.side * pine.offset;
        const base = project(plane.state, x, groundHeightAt(x), pine.z);
        if (!base) continue;
        const h = pine.size * base.scale * 3.2;
        if (h < 3) continue;
        // A smaller companion pine beside each lone tree, so the woods read as
        // clusters rather than a row of identical triangles.
        ctx.fillStyle = '#274b2b';
        ctx.beginPath();
        ctx.moveTo(base.x + h * 0.16, base.y);
        ctx.lineTo(base.x + h * 0.42, base.y - h * 0.62);
        ctx.lineTo(base.x + h * 0.68, base.y);
        ctx.closePath();
        ctx.fill();
        // The main pine in three stacked tiers over a short trunk, lit on the
        // left and shaded on the right.
        ctx.strokeStyle = '#5a4630';
        ctx.lineWidth = Math.max(1, h * 0.045);
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(base.x, base.y - h * 0.14);
        ctx.stroke();
        const tiers = [
          { w: 0.36, top: 1, bot: 0.52, color: '#2c5231' },
          { w: 0.29, top: 0.78, bot: 0.34, color: '#356b3a' },
          { w: 0.21, top: 0.56, bot: 0.16, color: '#3d7a42' },
        ];
        for (const tier of tiers) {
          ctx.fillStyle = tier.color;
          ctx.beginPath();
          ctx.moveTo(base.x - h * tier.w, base.y - h * tier.bot);
          ctx.lineTo(base.x, base.y - h * tier.top);
          ctx.lineTo(base.x + h * tier.w, base.y - h * tier.bot);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(20,40,24,0.25)';
          ctx.beginPath();
          ctx.moveTo(base.x, base.y - h * tier.top);
          ctx.lineTo(base.x + h * tier.w, base.y - h * tier.bot);
          ctx.lineTo(base.x + h * tier.w * 0.3, base.y - h * tier.bot);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  function drawRunway(plane) {
    const near = project(plane.state, 0, 0, Math.max(COURSE.runwayStart, plane.state.z + 8));
    const far = project(plane.state, 0, 0, COURSE.runwayEnd);
    if (!far) return;
    const nearZ = Math.max(COURSE.runwayStart, plane.state.z + 8);
    const nl = project(plane.state, -26, 0, nearZ);
    const nr = project(plane.state, 26, 0, nearZ);
    const fl = project(plane.state, -26, 0, COURSE.runwayEnd);
    const fr = project(plane.state, 26, 0, COURSE.runwayEnd);
    if (!nl || !nr || !fl || !fr || !near) return;
    ctx.fillStyle = PALETTE.runway;
    ctx.beginPath();
    ctx.moveTo(nl.x, nl.y); ctx.lineTo(nr.x, nr.y); ctx.lineTo(fr.x, fr.y); ctx.lineTo(fl.x, fl.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.runwayEdge;
    ctx.lineWidth = Math.max(1, 3 * far.scale + 1);
    ctx.beginPath();
    ctx.moveTo(nl.x, nl.y); ctx.lineTo(fl.x, fl.y);
    ctx.moveTo(nr.x, nr.y); ctx.lineTo(fr.x, fr.y);
    ctx.stroke();
    // Centreline dashes and the threshold bar.
    ctx.fillStyle = PALETTE.runwayMark;
    for (let z = COURSE.runwayStart + 60; z < COURSE.runwayEnd - 40; z += 90) {
      const a = project(plane.state, 0, 0, z);
      const b = project(plane.state, 0, 0, z + 42);
      if (!a || !b) continue;
      ctx.fillRect(a.x - Math.max(1, 3 * a.scale), a.y, Math.max(2, 6 * a.scale), Math.max(1, b.y - a.y));
    }
    const t = project(plane.state, 0, 0, COURSE.runwayStart + 18);
    if (t) {
      // Threshold piano keys: six white bars across the strip.
      ctx.fillStyle = PALETTE.runwayEdge;
      for (const bx of [-20, -13.5, -7, 7, 13.5, 20]) {
        ctx.fillRect(t.x + (bx - 2.1) * t.scale, t.y - 2, 4.2 * t.scale, Math.max(2, 6 * t.scale));
      }
    }
    // Touchdown zone: pairs of white bars down the first stretch of the strip.
    ctx.fillStyle = 'rgba(245,245,240,0.85)';
    for (const dz of [180, 330, 480]) {
      const a = project(plane.state, 0, 0, COURSE.runwayStart + dz);
      const b = project(plane.state, 0, 0, COURSE.runwayStart + dz + 46);
      if (!a || !b) continue;
      for (const side of [-1, 1]) {
        ctx.fillRect(a.x + side * 10.5 * a.scale - 3 * a.scale, a.y, 6 * a.scale, Math.max(1, b.y - a.y));
      }
    }
    // Edge lights and inset centreline lights along the whole strip.
    for (let z = COURSE.runwayStart + 40; z < COURSE.runwayEnd; z += 120) {
      for (const sideX of [-27.5, 27.5]) {
        const lp = project(plane.state, sideX, 1.5, z);
        if (!lp) continue;
        const r = Math.min(9, Math.max(1.1, 3 * lp.scale));
        ctx.fillStyle = 'rgba(255,230,109,0.28)';
        ctx.beginPath(); ctx.arc(lp.x, lp.y, r * 2.1, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffe66d';
        ctx.beginPath(); ctx.arc(lp.x, lp.y, r, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (let z = COURSE.runwayStart + 110; z < COURSE.runwayEnd - 60; z += 150) {
      const lp = project(plane.state, 0, 1, z);
      if (!lp) continue;
      const r = Math.min(7, Math.max(0.9, 2.1 * lp.scale));
      ctx.fillStyle = 'rgba(255,247,174,0.3)';
      ctx.beginPath(); ctx.arc(lp.x, lp.y, r * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff7ae';
      ctx.beginPath(); ctx.arc(lp.x, lp.y, r, 0, Math.PI * 2); ctx.fill();
    }
    // PAPI lights beside the threshold: two white, two red on the glide path.
    const papiZ = COURSE.runwayStart + 90;
    const papiMid = project(plane.state, -38, 2, papiZ);
    if (papiMid) {
      ctx.fillStyle = 'rgba(20,24,30,0.65)';
      ctx.beginPath();
      ctx.ellipse(papiMid.x, papiMid.y, Math.min(26, Math.max(4, 17 * papiMid.scale)), Math.min(8, Math.max(2, 4.5 * papiMid.scale)), 0, 0, Math.PI * 2);
      ctx.fill();
      ['#ffffff', '#ffffff', '#ff3b30', '#ff3b30'].forEach((color, i) => {
        const lp = project(plane.state, -31 - i * 4.6, 2, papiZ);
        if (!lp) return;
        const r = Math.min(9, Math.max(1.2, 3.4 * lp.scale));
        ctx.fillStyle = color === '#ffffff' ? 'rgba(255,255,255,0.3)' : 'rgba(255,59,48,0.3)';
        ctx.beginPath(); ctx.arc(lp.x, lp.y, r * 1.9, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(lp.x, lp.y, r, 0, Math.PI * 2); ctx.fill();
      });
    }
    // Approach light system: a centreline row reaching out before the
    // threshold, with one crossbar, so final approach reads at a glance.
    for (let z = COURSE.runwayStart - 300; z < COURSE.runwayStart; z += 60) {
      const lp = project(plane.state, 0, 2, z);
      if (!lp) continue;
      const r = Math.min(9, Math.max(1, 3.4 * lp.scale));
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(lp.x, lp.y, r * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(lp.x, lp.y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (const bx of [-30, -15, 15, 30]) {
      const lp = project(plane.state, bx, 2, COURSE.runwayStart - 150);
      if (!lp) continue;
      const r = Math.min(9, Math.max(1, 3.2 * lp.scale));
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.beginPath(); ctx.arc(lp.x, lp.y, r * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(lp.x, lp.y, r, 0, Math.PI * 2); ctx.fill();
    }
    // Approach lights blink on both edges near the threshold.
    if (Math.floor(plane.timeNow * 2) % 2 === 0) {
      ctx.fillStyle = '#ffe66d';
      for (const sideX of [-30, 30]) {
        const lp = project(plane.state, sideX, 2, COURSE.runwayStart + 6);
        if (lp) { ctx.beginPath(); ctx.arc(lp.x, lp.y, Math.min(10, Math.max(2, 5 * lp.scale)), 0, Math.PI * 2); ctx.fill(); }
      }
    }
  }

  function drawRings(plane) {
    const sorted = [...plane.ringsView].sort((a, b) => b.z - a.z);
    for (const ring of sorted) {
      const p = project(plane.state, ring.x, ring.y, ring.z);
      if (!p) continue;
      const r = RING.radius * p.scale;
      if (r < 2) continue;
      // A wide soft halo first, so the ring glows against sky and hills alike.
      ctx.strokeStyle = ring.threaded ? 'rgba(123,227,130,0.3)' : 'rgba(255,140,80,0.28)';
      ctx.lineWidth = Math.max(4, 22 * p.scale);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = ring.threaded ? PALETTE.hudGood : PALETTE.ringGlow;
      ctx.lineWidth = Math.max(2, 11 * p.scale);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = ring.threaded ? '#3f9e4d' : PALETTE.ring;
      ctx.lineWidth = Math.max(1.4, 6 * p.scale);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.92, 0, 0, Math.PI * 2);
      ctx.stroke();
      // A bright inner rim and a short highlight arc on the upper left.
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = Math.max(1, 2 * p.scale);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 0.88, r * 0.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.92, 0, Math.PI * 1.05, Math.PI * 1.55);
      ctx.stroke();
    }
  }

  function drawPlaneShape(plane) {
    const s = plane.state;
    const px = cx + s.x * 0.28 - plane.camLean;
    const py = VIEW.horizonY + 218 + Math.sin(plane.timeNow * 2.1) * 3;
    // Ground shadow: tight and dark on the runway, wider and fainter as the
    // plane climbs away from the surface it falls on.
    const shadowAlpha = s.altitude <= 2 ? 0.34 : Math.max(0.07, 0.3 - s.altitude * 0.0011);
    const shadowW = 118 + Math.min(96, s.altitude * 0.45);
    const shadowY = py + (s.altitude <= 2 ? 30 : 52 + Math.min(48, s.altitude * 0.22));
    ctx.fillStyle = `rgba(18,32,22,${shadowAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(px, shadowY, shadowW, shadowW * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(s.bank * 0.85);
    // Shadow of the wings on the fuselage, then the airframe seen from behind.
    ctx.fillStyle = PALETTE.planeDark;
    ctx.beginPath(); // tailplane
    ctx.moveTo(-58, -34); ctx.lineTo(58, -34); ctx.lineTo(44, -22); ctx.lineTo(-44, -22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath(); // main wing
    ctx.moveTo(-118, 6); ctx.lineTo(118, 6); ctx.lineTo(96, 22); ctx.lineTo(-96, 22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeTrim;
    ctx.fillRect(-118, 6, 20, 16);
    ctx.fillRect(98, 6, 20, 16);
    // Wingtip navigation lights: red on the left, green on the right.
    for (const [nx, color, glow] of [[-118, '#ff453a', 'rgba(255,69,58,0.3)'], [118, '#35e065', 'rgba(53,224,101,0.3)']]) {
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(nx, 14, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(nx, 14, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = PALETTE.planeBody;
    ctx.beginPath(); // fuselage, nose away from the camera
    ctx.moveTo(-17, -58); ctx.lineTo(17, -58); ctx.lineTo(24, 26); ctx.lineTo(-24, 26);
    ctx.closePath(); ctx.fill();
    // Fuselage shading: a lit spine down the middle, a shadowed right flank.
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(-3.5, -56); ctx.lineTo(3.5, -56); ctx.lineTo(5, 22); ctx.lineTo(-5, 22);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(57,66,78,0.18)';
    ctx.beginPath();
    ctx.moveTo(6, -56); ctx.lineTo(17, -58); ctx.lineTo(24, 26); ctx.lineTo(8, 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = PALETTE.planeTrim; // vertical fin
    ctx.beginPath();
    ctx.moveTo(0, -88); ctx.lineTo(9, -52); ctx.lineTo(-9, -52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9fd8ef'; // canopy glass
    ctx.beginPath();
    ctx.ellipse(0, -34, 10, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; // canopy glint
    ctx.beginPath();
    ctx.ellipse(-3, -40, 3.4, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Propeller blur at the nose: a translucent disc with two blade streaks
    // sweeping through it, phased by the clock so it shimmers between frames.
    ctx.fillStyle = 'rgba(220,235,245,0.2)';
    ctx.beginPath();
    ctx.ellipse(0, -60, 37, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(0, -60);
    ctx.rotate(Math.sin(plane.timeNow * 34) * 0.16);
    ctx.fillStyle = 'rgba(57,66,78,0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 34, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; // tail light
    ctx.beginPath();
    ctx.arc(0, 27, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    // A fine rim and a soft top edge, so panels read as lit glass instruments.
    ctx.strokeStyle = 'rgba(234,246,255,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 1.5);
    ctx.lineTo(x + w - 10, y + 1.5);
    ctx.stroke();
  }

  function drawHud(plane, ui) {
    const s = plane.state;
    ctx.textBaseline = 'middle';
    // Altitude, top left.
    panel(18, 16, 218, 58);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('ALTITUDE', 32, 33);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `700 27px ${MONO}`;
    ctx.fillText(`${Math.max(0, Math.round(s.altitude))} m`, 32, 58);
    ctx.font = `600 14px ${MONO}`;
    ctx.fillStyle = s.sink > 1 ? PALETTE.hudBad : PALETTE.hudGood;
    ctx.fillText(`VS ${s.sink >= 0 ? '-' : '+'}${Math.abs(s.sink).toFixed(0)}`, 158, 58);
    // Heading, top centre: a short compass strip.
    panel(cx - 92, 16, 184, 58);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('HEADING', cx, 33);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `700 27px ${MONO}`;
    const hdg = Math.round((360 + Math.round(s.heading)) % 360);
    ctx.fillText(`${String(hdg).padStart(3, '0')}°`, cx, 58);
    // Speed and score, top right.
    panel(VIEW.width - 236, 16, 218, 58);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SPEED', VIEW.width - 222, 33);
    ctx.fillStyle = s.speed < 24 ? PALETTE.hudBad : PALETTE.hudText;
    ctx.font = `700 27px ${MONO}`;
    ctx.fillText(`${Math.round(s.speed * 3.6)} km/h`, VIEW.width - 222, 58);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `600 14px ${MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(`SCORE ${ui.score}`, VIEW.width - 32, 33);
    // Reticle.
    ctx.strokeStyle = 'rgba(234,246,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, VIEW.horizonY + 66, 13, 0, Math.PI * 2);
    ctx.moveTo(cx - 26, VIEW.horizonY + 66); ctx.lineTo(cx - 17, VIEW.horizonY + 66);
    ctx.moveTo(cx + 17, VIEW.horizonY + 66); ctx.lineTo(cx + 26, VIEW.horizonY + 66);
    ctx.stroke();
    drawHorizonGauge(s);
    drawCourseBar(plane, ui);
    if (ui.toast) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ui.toastAlpha));
      ctx.font = `800 40px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = ui.toastColor;
      ctx.fillText(ui.toast, cx, 128);
      ctx.globalAlpha = 1;
    }
    if (s.speed < 24 && ui.screen === SCREEN_PLAY) {
      ctx.font = `800 26px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.hudBad;
      if (Math.floor(plane.timeNow * 3) % 2 === 0) ctx.fillText('STALL — ADD POWER (SHIFT)', cx, 168);
    }
  }

  function drawHorizonGauge(s) {
    // Artificial horizon: a lit round instrument, bottom left, rolling with the bank.
    const gx = 84;
    const gy = VIEW.height - 84;
    ctx.save();
    panel(gx - 62, gy - 62, 124, 124);
    ctx.beginPath();
    ctx.arc(gx, gy, 48, 0, Math.PI * 2);
    ctx.clip();
    ctx.translate(gx, gy);
    ctx.rotate(-s.bank);
    const pitchShift = Math.max(-22, Math.min(22, s.sink * 1.1));
    ctx.fillStyle = '#3a7bd0';
    ctx.fillRect(-52, -52 + pitchShift + 0, 104, 52 - pitchShift + 52);
    ctx.fillStyle = '#3a7bd0';
    ctx.fillRect(-52, -60, 104, 60 + pitchShift);
    ctx.fillStyle = '#8a6642';
    ctx.fillRect(-52, pitchShift, 104, 60);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-52, pitchShift); ctx.lineTo(52, pitchShift);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = PALETTE.hudAccent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(gx - 26, gy); ctx.lineTo(gx - 8, gy);
    ctx.moveTo(gx + 8, gy); ctx.lineTo(gx + 26, gy);
    ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + 7);
    ctx.stroke();
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.font = `600 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('ATTITUDE', gx, gy + 56);
  }

  function drawCourseBar(plane, ui) {
    // Course progress: a runway strip with ring ticks, bottom centre.
    const w = 460;
    const x0 = cx - w / 2;
    const y = VIEW.height - 34;
    panel(x0 - 12, y - 16, w + 24, 32);
    ctx.fillStyle = 'rgba(234,246,255,0.25)';
    ctx.fillRect(x0, y - 3, w, 6);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.fillRect(x0, y - 3, w * plane.progressNow, 6);
    for (const ring of plane.ringsView) {
      const rx = x0 + (ring.z / COURSE.runwayEnd) * w;
      ctx.fillStyle = ring.threaded ? PALETTE.hudGood : PALETTE.ring;
      ctx.beginPath();
      ctx.arc(rx, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    const rwx = x0 + (COURSE.runwayStart / COURSE.runwayEnd) * w;
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillRect(rwx, y - 9, 3, 18);
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hudText;
    ctx.fillText(`RINGS ${ui.ringsThreaded}/${plane.ringsView.length}`, x0 - 24, y);
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.max(0, Math.round((COURSE.runwayStart - plane.state.z)))} m TO RUNWAY`, x0 + w + 24, y);
  }

  function drawBanner(title, lines, accent) {
    ctx.fillStyle = 'rgba(8,14,22,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(cx - 330, 196, 660, 96 + lines.length * 34);
    ctx.textAlign = 'center';
    ctx.fillStyle = accent;
    ctx.font = `800 46px ${FONT}`;
    ctx.fillText(title, cx, 248);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `500 21px ${FONT}`;
    lines.forEach((line, i) => ctx.fillText(line, cx, 300 + i * 34));
  }

  return {
    draw(world, ui) {
      const plane = {
        state: world.plane,
        hillsView: world.scenery.hills.filter((h) => h.z > world.plane.z - 40 && h.z < world.plane.z + VIEW.viewDepth),
        pinesView: world.scenery.pines.filter((p) => p.z > world.plane.z - 20 && p.z < world.plane.z + VIEW.viewDepth),
        cloudsView: world.scenery.clouds.filter((c) => c.z > world.plane.z - 40 && c.z < world.plane.z + VIEW.viewDepth),
        ringsView: world.rings,
        progressNow: world.progress,
        camLean: world.plane.x * 0.28,
        timeNow: ui.time,
      };
      drawSky(plane);
      drawGround(plane);
      drawHillsAndPines(plane);
      drawRunway(plane);
      drawRings(plane);
      drawPlaneShape(plane);
      if (ui.screen !== SCREEN_TITLE) drawHud(plane, ui);
      if (ui.screen === SCREEN_TITLE) {
        drawBanner('SKY HARBOR RUN', [
          'Thread the orange rings, then land on the runway.',
          'Arrows / WASD steer and climb · Shift boosts · Ctrl brakes',
          'Press Enter or click to take off',
          ui.best > 0 ? `Best score: ${ui.best}` : 'A complete flight takes about two minutes',
        ], PALETTE.hudAccent);
      } else if (ui.screen === SCREEN_PAUSED) {
        drawBanner('PAUSED', ['Press P or Esc to resume'], PALETTE.hudText);
      } else if (ui.screen === SCREEN_OVER) {
        drawBanner(ui.overTitle, ui.overLines, ui.overAccent);
      }
    },
  };
}
