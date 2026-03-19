/* =============================================================
   TrigMaster — app.js  (Part 1: Core Engine + Navigation)
   Paste all parts together in order into one app.js file.
   ============================================================= */

"use strict";

// ─── UTILITY FUNCTIONS ───────────────────────────────────
const U = {
    rad: (deg) => deg * Math.PI / 180,
    deg: (rad) => rad * 180 / Math.PI,
    dist: (x1, y1, x2, y2) => Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2),
    round: (v, d = 1) => {
        const f = 10 ** d;
        return Math.round(v * f) / f;
    },
    clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
    lerp: (a, b, t) => a + (b - a) * t,

    // angle at vertex B in triangle A-B-C (radians)
    angleBetween(ax, ay, bx, by, cx, cy) {
        const v1x = ax - bx, v1y = ay - by;
        const v2x = cx - bx, v2y = cy - by;
        const dot = v1x * v2x + v1y * v2y;
        const cross = v1x * v2y - v1y * v2x;
        return Math.atan2(Math.abs(cross), dot);
    },

    // triangle area from 3 vertices
    triArea(x1, y1, x2, y2, x3, y3) {
        return Math.abs((x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2)) / 2);
    }
};

// ─── CANVAS HELPER ───────────────────────────────────────
class CanvasHelper {
    constructor(canvasId, minH = 400) {
        this.canvas = document.getElementById(canvasId);
        if (!this.canvas) return;
        this.ctx = this.canvas.getContext('2d');
        this.minH = minH;
        this.dpr = window.devicePixelRatio || 1;
        this._resize();
        this._resizeObserver = new ResizeObserver(() => this._resize());
        this._resizeObserver.observe(this.canvas.parentElement);
    }

    _resize() {
        const parent = this.canvas.parentElement;
        const w = parent.clientWidth;
        const h = Math.max(parent.clientHeight, this.minH);
        this.w = w;
        this.h = h;
        this.canvas.width = w * this.dpr;
        this.canvas.height = h * this.dpr;
        this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        if (this.onResize) this.onResize();
    }

    clear() {
        this.ctx.clearRect(0, 0, this.w, this.h);
    }

    // drawing helpers
    line(x1, y1, x2, y2, color = '#fff', width = 2) {
        const c = this.ctx;
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
    }

    dashedLine(x1, y1, x2, y2, color = '#555', width = 1, dash = [5, 5]) {
        const c = this.ctx;
        c.setLineDash(dash);
        this.line(x1, y1, x2, y2, color, width);
        c.setLineDash([]);
    }

    circle(x, y, r, fill, stroke, lineW = 2) {
        const c = this.ctx;
        c.beginPath();
        c.arc(x, y, r, 0, Math.PI * 2);
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (stroke) { c.strokeStyle = stroke; c.lineWidth = lineW; c.stroke(); }
    }

    polygon(pts, fill, stroke, lineW = 2) {
        const c = this.ctx;
        c.beginPath();
        c.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
        c.closePath();
        if (fill) { c.fillStyle = fill; c.fill(); }
        if (stroke) { c.strokeStyle = stroke; c.lineWidth = lineW; c.stroke(); }
    }

    text(str, x, y, color = '#fff', size = 14, align = 'center', bold = false) {
        const c = this.ctx;
        c.font = `${bold ? '700' : '400'} ${size}px 'Segoe UI', sans-serif`;
        c.fillStyle = color;
        c.textAlign = align;
        c.textBaseline = 'middle';
        c.fillText(str, x, y);
    }

    mathText(str, x, y, color = '#4FC3F7', size = 15) {
        const c = this.ctx;
        c.font = `700 ${size}px 'Cambria Math', 'Times New Roman', serif`;
        c.fillStyle = color;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(str, x, y);
    }

    arc(cx, cy, r, startAngle, endAngle, color = '#4FC3F7', width = 2) {
        const c = this.ctx;
        c.beginPath();
        c.arc(cx, cy, r, startAngle, endAngle);
        c.strokeStyle = color;
        c.lineWidth = width;
        c.stroke();
    }

    rightAngleMark(vx, vy, p1x, p1y, p2x, p2y, size = 15, color = '#888') {
        // Draw the small square at vertex v between segments v→p1 and v→p2
        const d1 = U.dist(vx, vy, p1x, p1y);
        const d2 = U.dist(vx, vy, p2x, p2y);
        const u1x = (p1x - vx) / d1, u1y = (p1y - vy) / d1;
        const u2x = (p2x - vx) / d2, u2y = (p2y - vy) / d2;
        const a = { x: vx + u1x * size, y: vy + u1y * size };
        const b = { x: a.x + u2x * size, y: a.y + u2y * size };
        const cc = { x: vx + u2x * size, y: vy + u2y * size };
        const ctx = this.ctx;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.lineTo(cc.x, cc.y);
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    angleArc(vx, vy, p1x, p1y, p2x, p2y, r = 25, color = '#4FC3F7', label = '') {
        const a1 = Math.atan2(p1y - vy, p1x - vx);
        const a2 = Math.atan2(p2y - vy, p2x - vx);
        // always draw the smaller arc
        let start = a1, end = a2;
        let diff = end - start;
        if (diff < -Math.PI) end += Math.PI * 2;
        else if (diff > Math.PI) start += Math.PI * 2;
        if (start > end) { const t = start; start = end; end = t; }
        this.arc(vx, vy, r, start, end, color, 2);
        if (label) {
            const mid = (start + end) / 2;
            const lx = vx + Math.cos(mid) * (r + 14);
            const ly = vy + Math.sin(mid) * (r + 14);
            this.mathText(label, lx, ly, color, 13);
        }
    }
}

// ─── DRAG HANDLER ────────────────────────────────────────
class DragHandler {
    constructor(canvas, points, radius = 14, onDrag = null) {
        this.canvas = canvas;
        this.points = points;       // array of {x, y, ...}
        this.radius = radius;
        this.onDrag = onDrag;
        this.active = -1;
        this._bind();
    }

    _getPos(e) {
        const r = this.canvas.getBoundingClientRect();
        const t = e.touches ? e.touches[0] : e;
        return { x: t.clientX - r.left, y: t.clientY - r.top };
    }

    _bind() {
        const down = (e) => {
            const p = this._getPos(e);
            for (let i = 0; i < this.points.length; i++) {
                if (this.points[i].locked) continue;
                if (U.dist(p.x, p.y, this.points[i].x, this.points[i].y) < this.radius + 6) {
                    this.active = i;
                    e.preventDefault();
                    return;
                }
            }
        };
        const move = (e) => {
            if (this.active < 0) return;
            e.preventDefault();
            const p = this._getPos(e);
            const pt = this.points[this.active];
            pt.x = U.clamp(p.x, 20, this.canvas.parentElement.clientWidth - 20);
            pt.y = U.clamp(p.y, 20, this.canvas.parentElement.clientHeight - 20);
            if (pt.constrain) pt.constrain(pt);
            if (this.onDrag) this.onDrag(this.active);
        };
        const up = () => { this.active = -1; };

        this.canvas.addEventListener('mousedown', down);
        this.canvas.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
        this.canvas.addEventListener('touchstart', down, { passive: false });
        this.canvas.addEventListener('touchmove', move, { passive: false });
        window.addEventListener('touchend', up);
    }
}

// ─── NAVIGATION ──────────────────────────────────────────
const NAV = {
    init() {
        const links = document.querySelectorAll('.nav-link');
        const sections = document.querySelectorAll('.section');
        const sidebar = document.getElementById('sidebar');
        const toggle = document.getElementById('menu-toggle');
        const overlay = document.getElementById('overlay');

        const showSection = (id) => {
            sections.forEach(s => s.classList.remove('active'));
            links.forEach(l => l.classList.remove('active'));
            const sec = document.getElementById('section-' + id);
            if (sec) sec.classList.add('active');
            links.forEach(l => { if (l.dataset.section === id) l.classList.add('active'); });
            // close mobile menu
            sidebar.classList.remove('open');
            toggle.classList.remove('open');
            overlay.classList.remove('show');
            // scroll to top
            window.scrollTo({ top: 0 });
            // fire resize so canvases adapt
            window.dispatchEvent(new Event('resize'));
        };

        links.forEach(l => l.addEventListener('click', () => showSection(l.dataset.section)));

        // home card links
        document.querySelectorAll('[data-goto]').forEach(el => {
            el.addEventListener('click', () => showSection(el.dataset.goto));
        });

        // mobile menu
        toggle.addEventListener('click', () => {
            sidebar.classList.toggle('open');
            toggle.classList.toggle('open');
            overlay.classList.toggle('show');
        });
        overlay.addEventListener('click', () => {
            sidebar.classList.remove('open');
            toggle.classList.remove('open');
            overlay.classList.remove('show');
        });
    }
};

// ─── DRAW VERTEX HANDLE ─────────────────────────────────
function drawHandle(ch, x, y, color, label = '') {
    ch.circle(x, y, 7, color, '#fff', 1.5);
    if (label) ch.text(label, x, y - 18, color, 14, 'center', true);
}

// ─── LABEL A SIDE AT MIDPOINT ────────────────────────────
function drawSideLabel(ch, x1, y1, x2, y2, label, color = '#fff', offset = 16) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    // perpendicular offset
    const nx = -dy / len * offset;
    const ny = dx / len * offset;
    ch.text(label, mx + nx, my + ny, color, 13, 'center', true);
}

// ─── APP INIT (called at bottom of final part) ──────────
// Each module will push its init into this array
const MODULES = [];

/* =============================================================
   TrigMaster — app.js  (Part 2: Pythagoras' Theorem)
   ============================================================= */

const PYTHAGORAS = {
    ch: null,
    drag: null,
    // Three vertices: right-angle at C (bottom-left), A (top-left), B (bottom-right)
    pts: [
        { x: 150, y: 100, color: '#FF7043', label: 'A' },   // 0 = A (top)
        { x: 420, y: 310, color: '#66BB6A', label: 'B' },   // 1 = B (right)
        { x: 150, y: 310, color: '#AB47BC', label: 'C', locked: true }  // 2 = C (right angle)
    ],

    init() {
        this.ch = new CanvasHelper('pythagoras-canvas', 400);
        if (!this.ch.canvas) return;

        // keep C at bottom-left, constrain A to be directly above C, B on same row as C
        this.pts[0].constrain = (p) => { p.x = this.pts[2].x; };
        this.pts[1].constrain = (p) => { p.y = this.pts[2].y; };

        this.drag = new DragHandler(this.ch.canvas, this.pts, 14, () => this.draw());

        // controls
        document.getElementById('pyth-show-squares')?.addEventListener('change', () => this.draw());
        document.getElementById('pyth-show-labels')?.addEventListener('change', () => this.draw());
        document.getElementById('pyth-reset')?.addEventListener('click', () => this.reset());
        document.getElementById('pyth-345')?.addEventListener('click', () => this.setTriple(3, 4, 5));
        document.getElementById('pyth-51213')?.addEventListener('click', () => this.setTriple(5, 12, 13));

        this.ch.onResize = () => this.draw();
        this.reset();
    },

    reset() {
        const w = this.ch.w, h = this.ch.h;
        const cx = w * 0.25, cy = h * 0.75;
        this.pts[2].x = cx; this.pts[2].y = cy;
        this.pts[0].x = cx; this.pts[0].y = h * 0.18;
        this.pts[1].x = w * 0.75; this.pts[1].y = cy;
        this.draw();
    },

    setTriple(a, b, c) {
        // a = vertical side (CA), b = horizontal side (CB), c = hypotenuse
        const w = this.ch.w, h = this.ch.h;
        const scale = Math.min(w, h) * 0.6 / c;
        const cx = w * 0.3, cy = h * 0.78;
        this.pts[2].x = cx;       this.pts[2].y = cy;
        this.pts[0].x = cx;       this.pts[0].y = cy - a * scale;
        this.pts[1].x = cx + b * scale; this.pts[1].y = cy;
        this.draw();
    },

    draw() {
        const ch = this.ch;
        const [A, B, C] = this.pts;
        ch.clear();

        const a = U.dist(C.x, C.y, A.x, A.y);  // side a = CA (vertical)
        const b = U.dist(C.x, C.y, B.x, B.y);  // side b = CB (horizontal)
        const c = U.dist(A.x, A.y, B.x, B.y);  // side c = AB (hypotenuse)

        const showSq = document.getElementById('pyth-show-squares')?.checked;
        const showLbl = document.getElementById('pyth-show-labels')?.checked;

        // ── Draw area squares ──
        if (showSq) {
            this._drawSquare(ch, C, A, 'rgba(255,112,67,0.12)', 'rgba(255,112,67,0.4)');
            this._drawSquare(ch, C, B, 'rgba(102,187,106,0.12)', 'rgba(102,187,106,0.4)');
            this._drawSquare(ch, A, B, 'rgba(171,71,188,0.12)', 'rgba(171,71,188,0.4)');
        }

        // ── Triangle fill ──
        ch.polygon([[A.x, A.y], [B.x, B.y], [C.x, C.y]], 'rgba(79,195,247,0.08)', '#4FC3F7', 2.5);

        // ── Right angle mark at C ──
        ch.rightAngleMark(C.x, C.y, A.x, A.y, B.x, B.y, 18, '#888');

        // ── Side labels ──
        if (showLbl) {
            const aLabel = 'a = ' + U.round(a / 30, 1);
            const bLabel = 'b = ' + U.round(b / 30, 1);
            const cLabel = 'c = ' + U.round(c / 30, 1);
            drawSideLabel(ch, C.x, C.y, A.x, A.y, aLabel, '#FF7043', -20);
            drawSideLabel(ch, C.x, C.y, B.x, B.y, bLabel, '#66BB6A', 20);
            drawSideLabel(ch, A.x, A.y, B.x, B.y, cLabel, '#AB47BC', -18);
        }

        // ── Vertex handles ──
        drawHandle(ch, A.x, A.y, A.color, 'A');
        drawHandle(ch, B.x, B.y, B.color, 'B');
        drawHandle(ch, C.x, C.y, C.color, 'C');

        // ── Area square labels ──
        if (showSq) {
            const aVal = (a / 30) ** 2;
            const bVal = (b / 30) ** 2;
            const cVal = (c / 30) ** 2;
            // positions for square area text (approximate centres)
            ch.mathText('a²=' + U.round(aVal, 1), C.x - a * 0.55, (C.y + A.y) / 2, '#FF7043', 12);
            ch.mathText('b²=' + U.round(bVal, 1), (C.x + B.x) / 2, C.y + b * 0.35, '#66BB6A', 12);
        }

        // ── Info panel ──
        this._updateInfo(a / 30, b / 30, c / 30);
    },

    _drawSquare(ch, p1, p2, fill, stroke) {
        // Draw a square on the outside of segment p1→p2
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        // perpendicular direction (outward from triangle)
        const nx = -dy, ny = dx;
        const pts = [
            [p1.x, p1.y],
            [p2.x, p2.y],
            [p2.x + nx, p2.y + ny],
            [p1.x + nx, p1.y + ny]
        ];
        ch.polygon(pts, fill, stroke, 1.5);
    },

    _updateInfo(a, b, c) {
        const el = document.getElementById('pyth-info');
        if (!el) return;
        const a2 = U.round(a * a, 2);
        const b2 = U.round(b * b, 2);
        const c2 = U.round(c * c, 2);
        const sum = U.round(a2 + b2, 2);
        const check = Math.abs(sum - c2) < 0.2;
        el.innerHTML = `
            <span class="lbl">a</span> <span class="val-a">${U.round(a,2)}</span> &nbsp;
            <span class="lbl">b</span> <span class="val-b">${U.round(b,2)}</span> &nbsp;
            <span class="lbl">c</span> <span class="val-c">${U.round(c,2)}</span><br>
            <span class="lbl">a²</span> <span class="eq">=</span> <span class="val-a">${a2}</span><br>
            <span class="lbl">b²</span> <span class="eq">=</span> <span class="val-b">${b2}</span><br>
            <span class="lbl">a² + b²</span> <span class="eq">=</span> <span class="val">${sum}</span><br>
            <span class="lbl">c²</span> <span class="eq">=</span> <span class="val-c">${c2}</span>
            <span style="color:${check ? '#66BB6A' : '#FF7043'}">&nbsp; ${check ? '✓ Equal!' : '≈ drag to right angle'}</span>
        `;

        // update formula display
        const f = document.getElementById('pyth-formula');
        if (f) f.textContent = `${U.round(a,1)}² + ${U.round(b,1)}² = ${U.round(c,1)}²`;
    }
};

MODULES.push(() => PYTHAGORAS.init());

/* =============================================================
   TrigMaster — app.js  (Part 3: Trig Ratios — SOH CAH TOA)
   ============================================================= */

const TRIGRATIOS = {
    ch: null,
    angle: 30,

    init() {
        this.ch = new CanvasHelper('trigratios-canvas', 400);
        if (!this.ch.canvas) return;

        const slider = document.getElementById('trig-angle-slider');
        if (slider) {
            slider.addEventListener('input', () => {
                this.angle = parseInt(slider.value);
                document.getElementById('trig-angle-val').textContent = this.angle;
                this.draw();
            });
        }

        // special angle buttons
        document.querySelectorAll('.sa-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.angle = parseInt(btn.dataset.sa);
                if (slider) slider.value = this.angle;
                document.getElementById('trig-angle-val').textContent = this.angle;
                this.draw();
            });
        });

        this.ch.onResize = () => this.draw();
        this.draw();
    },

    draw() {
        const ch = this.ch;
        ch.clear();

        const w = ch.w, h = ch.h;
        const margin = 60;
        const maxBase = w - margin * 2;
        const maxHeight = h - margin * 2;

        // Triangle with right angle at bottom-left
        // C = bottom-left (right angle)
        // B = bottom-right (adjacent end)
        // A = top-left (opposite end)
        const theta = U.rad(this.angle);

        // decide a base length that fits
        const baseLen = Math.min(maxBase * 0.7, 300);
        const oppLen = baseLen * Math.tan(theta);

        // if opposite is too tall, scale down
        let scale = 1;
        if (oppLen > maxHeight * 0.85) {
            scale = (maxHeight * 0.85) / oppLen;
        }

        const adjLen = baseLen * scale;
        const oppLenScaled = oppLen * scale;
        const hypLen = Math.sqrt(adjLen * adjLen + oppLenScaled * oppLenScaled);

        // position triangle
        const cx = margin + 40;
        const cy = h - margin - 20;
        const bx = cx + adjLen;
        const by = cy;
        const ax = cx;
        const ay = cy - oppLenScaled;

        // ── Color-coded sides ──
        const colOpp = '#FF7043';   // opposite
        const colAdj = '#66BB6A';   // adjacent
        const colHyp = '#AB47BC';   // hypotenuse

        // ── Fill triangle ──
        ch.polygon([[ax, ay], [bx, by], [cx, cy]], 'rgba(79,195,247,0.06)', null);

        // ── Draw sides with colors ──
        ch.line(cx, cy, ax, ay, colOpp, 3);    // opposite
        ch.line(cx, cy, bx, by, colAdj, 3);    // adjacent
        ch.line(ax, ay, bx, by, colHyp, 3);    // hypotenuse

        // ── Right angle mark at C ──
        ch.rightAngleMark(cx, cy, ax, ay, bx, by, 16, '#888');

        // ── Angle arc at B (θ) ──
        ch.angleArc(bx, by, ax, ay, cx, cy, 30, '#4FC3F7', 'θ');

        // ── Side labels ──
        // Opposite (left side, CA)
        const oppLabel = 'Opp = ' + U.round(oppLenScaled / 30, 2);
        drawSideLabel(ch, cx, cy, ax, ay, oppLabel, colOpp, -28);

        // Adjacent (bottom side, CB)
        const adjLabel = 'Adj = ' + U.round(adjLen / 30, 2);
        drawSideLabel(ch, cx, cy, bx, by, adjLabel, colAdj, 22);

        // Hypotenuse (AB)
        const hypLabel = 'Hyp = ' + U.round(hypLen / 30, 2);
        drawSideLabel(ch, ax, ay, bx, by, hypLabel, colHyp, -22);

        // ── SOH CAH TOA visual bars on the right ──
        this._drawRatioBars(ch, w, h);

        // ── Vertex labels ──
        ch.text('C', cx - 16, cy + 16, '#888', 14, 'center', true);
        ch.text('B', bx + 16, by + 16, '#888', 14, 'center', true);
        ch.text('A', ax - 16, ay - 12, '#888', 14, 'center', true);
        ch.text('(right angle)', cx + 4, cy + 32, '#555', 10, 'left');

        // ── Title label in canvas ──
        ch.mathText('θ = ' + this.angle + '°', bx - 20, by - 50, '#4FC3F7', 16);

        // ── Update info panel ──
        this._updateInfo();
    },

    _drawRatioBars(ch, w, h) {
        const theta = U.rad(this.angle);
        const sinVal = Math.sin(theta);
        const cosVal = Math.cos(theta);
        const tanVal = Math.tan(theta);

        const barX = w - 110;
        const barW = 28;
        const maxBarH = 150;
        const baseY = h - 80;

        // Background labels
        ch.text('sin', barX - 40, baseY + 20, '#FF7043', 12, 'center', true);
        ch.text('cos', barX, baseY + 20, '#66BB6A', 12, 'center', true);
        ch.text('tan', barX + 40, baseY + 20, '#AB47BC', 12, 'center', true);

        // Reference line at 1.0
        ch.dashedLine(barX - 60, baseY - maxBarH, barX + 60, baseY - maxBarH, '#444', 1);
        ch.text('1.0', barX + 68, baseY - maxBarH, '#555', 10, 'left');

        // Base line
        ch.line(barX - 60, baseY, barX + 60, baseY, '#333', 1);

        // Sin bar
        const sinH = sinVal * maxBarH;
        ch.ctx.fillStyle = 'rgba(255,112,67,0.3)';
        ch.ctx.fillRect(barX - 40 - barW / 2, baseY - sinH, barW, sinH);
        ch.ctx.strokeStyle = '#FF7043';
        ch.ctx.lineWidth = 1.5;
        ch.ctx.strokeRect(barX - 40 - barW / 2, baseY - sinH, barW, sinH);
        ch.text(U.round(sinVal, 3), barX - 40, baseY - sinH - 12, '#FF7043', 11, 'center', true);

        // Cos bar
        const cosH = cosVal * maxBarH;
        ch.ctx.fillStyle = 'rgba(102,187,106,0.3)';
        ch.ctx.fillRect(barX - barW / 2, baseY - cosH, barW, cosH);
        ch.ctx.strokeStyle = '#66BB6A';
        ch.ctx.lineWidth = 1.5;
        ch.ctx.strokeRect(barX - barW / 2, baseY - cosH, barW, cosH);
        ch.text(U.round(cosVal, 3), barX, baseY - cosH - 12, '#66BB6A', 11, 'center', true);

        // Tan bar (cap at 2.0 for display)
        const tanClamped = Math.min(Math.abs(tanVal), 2.0);
        const tanH = tanClamped * maxBarH / 2; // scale so 2.0 fills bar
        ch.ctx.fillStyle = 'rgba(171,71,188,0.3)';
        ch.ctx.fillRect(barX + 40 - barW / 2, baseY - tanH, barW, tanH);
        ch.ctx.strokeStyle = '#AB47BC';
        ch.ctx.lineWidth = 1.5;
        ch.ctx.strokeRect(barX + 40 - barW / 2, baseY - tanH, barW, tanH);
        const tanDisplay = tanVal > 99 ? '∞' : U.round(tanVal, 3);
        ch.text(tanDisplay, barX + 40, baseY - tanH - 12, '#AB47BC', 11, 'center', true);
    },

    _updateInfo() {
        const el = document.getElementById('trig-info');
        if (!el) return;

        const theta = U.rad(this.angle);
        const s = Math.sin(theta);
        const c = Math.cos(theta);
        const t = Math.tan(theta);

        el.innerHTML = `
            <span class="lbl">sin ${this.angle}°</span> <span class="eq">=</span>
            <span class="lbl">O/H</span> <span class="eq">=</span>
            <span class="val-a">${U.round(s, 4)}</span><br>
            <span class="lbl">cos ${this.angle}°</span> <span class="eq">=</span>
            <span class="lbl">A/H</span> <span class="eq">=</span>
            <span class="val-b">${U.round(c, 4)}</span><br>
            <span class="lbl">tan ${this.angle}°</span> <span class="eq">=</span>
            <span class="lbl">O/A</span> <span class="eq">=</span>
            <span class="val-c">${U.round(t, 4)}</span><br>
            <br>
            <span class="lbl">Verify:</span><br>
            <span class="lbl">sin/cos</span> <span class="eq">=</span>
            <span class="val">${U.round(s / c, 4)}</span>
            <span class="lbl"> = tan ✓</span><br>
            <span class="lbl">sin² + cos²</span> <span class="eq">=</span>
            <span class="val">${U.round(s * s + c * c, 4)}</span>
            <span class="lbl"> = 1 ✓</span>
        `;

        // highlight active special angle row
        const table = document.getElementById('special-table');
        if (table) {
            const rows = table.querySelectorAll('tbody tr');
            rows.forEach(row => {
                const angle = parseInt(row.cells[0].textContent);
                row.style.background = (angle === this.angle)
                    ? 'rgba(79,195,247,0.12)' : 'transparent';
            });
        }
    }
};

MODULES.push(() => TRIGRATIOS.init());


/* =============================================================
   TrigMaster — app.js  (Part 4: Sine Rule)
   ============================================================= */

const SINERULE = {
    ch: null,
    drag: null,
    pts: [
        { x: 200, y: 80,  color: '#FF7043', label: 'A' },
        { x: 400, y: 320, color: '#66BB6A', label: 'B' },
        { x: 80,  y: 320, color: '#AB47BC', label: 'C' }
    ],

    init() {
        this.ch = new CanvasHelper('sinerule-canvas', 400);
        if (!this.ch.canvas) return;

        this.drag = new DragHandler(this.ch.canvas, this.pts, 14, () => this.draw());

        document.getElementById('sine-show-circumcircle')?.addEventListener('change', () => this.draw());
        document.getElementById('sine-reset')?.addEventListener('click', () => this.reset());

        this.ch.onResize = () => this.draw();
        this.reset();
    },

    reset() {
        const w = this.ch.w, h = this.ch.h;
        this.pts[0].x = w * 0.4;  this.pts[0].y = h * 0.15;
        this.pts[1].x = w * 0.82; this.pts[1].y = h * 0.78;
        this.pts[2].x = w * 0.12; this.pts[2].y = h * 0.78;
        this.draw();
    },

    draw() {
        const ch = this.ch;
        const [A, B, C] = this.pts;
        ch.clear();

        // side lengths
        const a = U.dist(B.x, B.y, C.x, C.y);  // BC opposite A
        const b = U.dist(A.x, A.y, C.x, C.y);  // AC opposite B
        const c = U.dist(A.x, A.y, B.x, B.y);  // AB opposite C

        // angles (radians)
        const angA = U.angleBetween(B.x, B.y, A.x, A.y, C.x, C.y);
        const angB = U.angleBetween(A.x, A.y, B.x, B.y, C.x, C.y);
        const angC = U.angleBetween(A.x, A.y, C.x, C.y, B.x, B.y);

        // circumcircle
        const showCircum = document.getElementById('sine-show-circumcircle')?.checked;
        if (showCircum) {
            const cc = this._circumcircle(A, B, C);
            if (cc) {
                ch.circle(cc.x, cc.y, cc.r, null, 'rgba(79,195,247,0.25)', 1.5);
                ch.circle(cc.x, cc.y, 3, 'rgba(79,195,247,0.4)', null);
                // diameter label
                ch.mathText('2R = ' + U.round(cc.r * 2 / 30, 2), cc.x, cc.y - cc.r - 14, '#4FC3F7', 12);
            }
        }

        // triangle fill and outline
        ch.polygon(
            [[A.x, A.y], [B.x, B.y], [C.x, C.y]],
            'rgba(79,195,247,0.06)', '#4FC3F7', 2
        );

        // angle arcs
        ch.angleArc(A.x, A.y, B.x, B.y, C.x, C.y, 28, '#FF7043', 'A');
        ch.angleArc(B.x, B.y, A.x, A.y, C.x, C.y, 28, '#66BB6A', 'B');
        ch.angleArc(C.x, C.y, A.x, A.y, B.x, B.y, 28, '#AB47BC', 'C');

        // side labels
        drawSideLabel(ch, B.x, B.y, C.x, C.y, 'a=' + U.round(a / 30, 1), '#FF7043', 18);
        drawSideLabel(ch, A.x, A.y, C.x, C.y, 'b=' + U.round(b / 30, 1), '#66BB6A', -18);
        drawSideLabel(ch, A.x, A.y, B.x, B.y, 'c=' + U.round(c / 30, 1), '#AB47BC', 18);

        // vertex handles
        drawHandle(ch, A.x, A.y, A.color, 'A');
        drawHandle(ch, B.x, B.y, B.color, 'B');
        drawHandle(ch, C.x, C.y, C.color, 'C');

        // update info
        this._updateInfo(a / 30, b / 30, c / 30, angA, angB, angC);
    },

    _circumcircle(A, B, C) {
        // find circumcircle centre and radius
        const ax = A.x, ay = A.y;
        const bx = B.x, by = B.y;
        const cx = C.x, cy = C.y;

        const D = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
        if (Math.abs(D) < 0.001) return null;

        const ux = ((ax * ax + ay * ay) * (by - cy) +
                     (bx * bx + by * by) * (cy - ay) +
                     (cx * cx + cy * cy) * (ay - by)) / D;
        const uy = ((ax * ax + ay * ay) * (cx - bx) +
                     (bx * bx + by * by) * (ax - cx) +
                     (cx * cx + cy * cy) * (bx - ax)) / D;

        const r = U.dist(ux, uy, ax, ay);
        return { x: ux, y: uy, r };
    },

    _updateInfo(a, b, c, angA, angB, angC) {
        const el = document.getElementById('sine-info');
        if (!el) return;

        const sinA = Math.sin(angA);
        const sinB = Math.sin(angB);
        const sinC = Math.sin(angC);

        const ratioA = a / sinA;
        const ratioB = b / sinB;
        const ratioC = c / sinC;

        const degA = U.round(U.deg(angA), 1);
        const degB = U.round(U.deg(angB), 1);
        const degC = U.round(U.deg(angC), 1);

        const match = (Math.abs(ratioA - ratioB) < 0.3 && Math.abs(ratioB - ratioC) < 0.3);

        el.innerHTML = `
            <span class="lbl">∠A</span> <span class="eq">=</span> <span class="val-a">${degA}°</span> &nbsp;
            <span class="lbl">∠B</span> <span class="eq">=</span> <span class="val-b">${degB}°</span> &nbsp;
            <span class="lbl">∠C</span> <span class="eq">=</span> <span class="val-c">${degC}°</span><br>
            <span class="lbl">∠A+∠B+∠C</span> <span class="eq">=</span> <span class="val">${U.round(degA + degB + degC, 1)}°</span><br>
            <br>
            <span class="val-a">a/sinA</span> <span class="eq">=</span>
            <span class="val">${U.round(ratioA, 2)}</span><br>
            <span class="val-b">b/sinB</span> <span class="eq">=</span>
            <span class="val">${U.round(ratioB, 2)}</span><br>
            <span class="val-c">c/sinC</span> <span class="eq">=</span>
            <span class="val">${U.round(ratioC, 2)}</span><br>
            <span style="color:${match ? '#66BB6A' : '#FF7043'}">
            ${match ? '✓ All ratios equal (= 2R)' : '≈ All ratios ≈ equal'}</span>
        `;
    }
};

MODULES.push(() => SINERULE.init());

/* =============================================================
   TrigMaster — app.js  (Part 5: Cosine Rule)
   ============================================================= */

const COSINERULE = {
    ch: null,
    drag: null,
    focusAngle: 'A',  // which angle to highlight
    pts: [
        { x: 200, y: 80,  color: '#FF7043', label: 'A' },
        { x: 420, y: 320, color: '#66BB6A', label: 'B' },
        { x: 60,  y: 320, color: '#AB47BC', label: 'C' }
    ],

    init() {
        this.ch = new CanvasHelper('cosinerule-canvas', 400);
        if (!this.ch.canvas) return;

        this.drag = new DragHandler(this.ch.canvas, this.pts, 14, () => this.draw());

        // focus angle buttons
        document.querySelectorAll('.cr-angle-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.cr-angle-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.focusAngle = btn.dataset.cr;
                this.draw();
            });
        });

        document.getElementById('cosine-reset')?.addEventListener('click', () => this.reset());

        this.ch.onResize = () => this.draw();
        this.reset();
    },

    reset() {
        const w = this.ch.w, h = this.ch.h;
        this.pts[0].x = w * 0.40; this.pts[0].y = h * 0.14;
        this.pts[1].x = w * 0.85; this.pts[1].y = h * 0.78;
        this.pts[2].x = w * 0.10; this.pts[2].y = h * 0.78;
        this.draw();
    },

    draw() {
        const ch = this.ch;
        const [A, B, C] = this.pts;
        ch.clear();

        // side lengths (pixels)
        const a_px = U.dist(B.x, B.y, C.x, C.y);  // BC opposite A
        const b_px = U.dist(A.x, A.y, C.x, C.y);  // AC opposite B
        const c_px = U.dist(A.x, A.y, B.x, B.y);  // AB opposite C

        // scaled for display
        const sc = 30;
        const a = a_px / sc, b = b_px / sc, c = c_px / sc;

        // angles (radians)
        const angA = U.angleBetween(B.x, B.y, A.x, A.y, C.x, C.y);
        const angB = U.angleBetween(A.x, A.y, B.x, B.y, C.x, C.y);
        const angC = U.angleBetween(A.x, A.y, C.x, C.y, B.x, B.y);

        // determine focus angle data
        let focusData = this._getFocusData(a, b, c, angA, angB, angC);

        // ── Triangle fill ──
        ch.polygon(
            [[A.x, A.y], [B.x, B.y], [C.x, C.y]],
            'rgba(79,195,247,0.06)', '#4FC3F7', 2
        );

        // ── Highlight the two sides used in cosine rule ──
        const highlightColor = 'rgba(255,213,79,0.15)';
        if (this.focusAngle === 'A') {
            // cosine rule: a² = b² + c² - 2bc cosA
            // sides b (AC) and c (AB) are adjacent to angle A
            ch.line(A.x, A.y, C.x, C.y, '#66BB6A', 4);  // b
            ch.line(A.x, A.y, B.x, B.y, '#AB47BC', 4);   // c
            ch.line(B.x, B.y, C.x, C.y, '#FF7043', 3);   // a (result)
        } else if (this.focusAngle === 'B') {
            // b² = a² + c² - 2ac cosB
            ch.line(B.x, B.y, C.x, C.y, '#FF7043', 4);   // a
            ch.line(A.x, A.y, B.x, B.y, '#AB47BC', 4);    // c
            ch.line(A.x, A.y, C.x, C.y, '#66BB6A', 3);    // b (result)
        } else {
            // c² = a² + b² - 2ab cosC
            ch.line(B.x, B.y, C.x, C.y, '#FF7043', 4);    // a
            ch.line(A.x, A.y, C.x, C.y, '#66BB6A', 4);    // b
            ch.line(A.x, A.y, B.x, B.y, '#AB47BC', 3);    // c (result)
        }

        // ── Angle arcs ──
        const focusArcR = 35;
        const normalArcR = 22;
        const focusCol = '#FFD54F';

        // A
        const arcRA = (this.focusAngle === 'A') ? focusArcR : normalArcR;
        const colA = (this.focusAngle === 'A') ? focusCol : '#FF7043';
        ch.angleArc(A.x, A.y, B.x, B.y, C.x, C.y, arcRA, colA, 'A');

        // B
        const arcRB = (this.focusAngle === 'B') ? focusArcR : normalArcR;
        const colB = (this.focusAngle === 'B') ? focusCol : '#66BB6A';
        ch.angleArc(B.x, B.y, A.x, A.y, C.x, C.y, arcRB, colB, 'B');

        // C
        const arcRC = (this.focusAngle === 'C') ? focusArcR : normalArcR;
        const colC = (this.focusAngle === 'C') ? focusCol : '#AB47BC';
        ch.angleArc(C.x, C.y, A.x, A.y, B.x, B.y, arcRC, colC, 'C');

        // ── Side labels ──
        drawSideLabel(ch, B.x, B.y, C.x, C.y, 'a=' + U.round(a, 1), '#FF7043', 18);
        drawSideLabel(ch, A.x, A.y, C.x, C.y, 'b=' + U.round(b, 1), '#66BB6A', -18);
        drawSideLabel(ch, A.x, A.y, B.x, B.y, 'c=' + U.round(c, 1), '#AB47BC', 18);

        // ── Vertex handles ──
        drawHandle(ch, A.x, A.y, A.color, 'A');
        drawHandle(ch, B.x, B.y, B.color, 'B');
        drawHandle(ch, C.x, C.y, C.color, 'C');

        // ── Formula display on canvas ──
        this._drawFormulaOnCanvas(ch, focusData);

        // ── Update info panel ──
        this._updateInfo(a, b, c, angA, angB, angC, focusData);
    },

    _getFocusData(a, b, c, angA, angB, angC) {
        let data = {};
        if (this.focusAngle === 'A') {
            data.oppSide = 'a';
            data.oppVal = a;
            data.s1Name = 'b'; data.s1Val = b;
            data.s2Name = 'c'; data.s2Val = c;
            data.angleName = 'A';
            data.angleRad = angA;
            data.angleDeg = U.deg(angA);
        } else if (this.focusAngle === 'B') {
            data.oppSide = 'b';
            data.oppVal = b;
            data.s1Name = 'a'; data.s1Val = a;
            data.s2Name = 'c'; data.s2Val = c;
            data.angleName = 'B';
            data.angleRad = angB;
            data.angleDeg = U.deg(angB);
        } else {
            data.oppSide = 'c';
            data.oppVal = c;
            data.s1Name = 'a'; data.s1Val = a;
            data.s2Name = 'b'; data.s2Val = b;
            data.angleName = 'C';
            data.angleRad = angC;
            data.angleDeg = U.deg(angC);
        }
        // verification
        const lhs = data.oppVal * data.oppVal;
        const cosA = Math.cos(data.angleRad);
        const rhs = data.s1Val * data.s1Val + data.s2Val * data.s2Val
                    - 2 * data.s1Val * data.s2Val * cosA;
        data.lhs = lhs;
        data.rhs = rhs;
        data.cosVal = cosA;
        return data;
    },

    _drawFormulaOnCanvas(ch, d) {
        const w = ch.w;
        const y = 30;
        const formula = `${d.oppSide}² = ${d.s1Name}² + ${d.s2Name}² − 2·${d.s1Name}·${d.s2Name}·cos ${d.angleName}`;
        ch.mathText(formula, w / 2, y, '#FFD54F', 15);
    },

    _updateInfo(a, b, c, angA, angB, angC, d) {
        const el = document.getElementById('cosine-info');
        if (!el) return;

        const degA = U.round(U.deg(angA), 1);
        const degB = U.round(U.deg(angB), 1);
        const degC = U.round(U.deg(angC), 1);

        const s1sq = U.round(d.s1Val * d.s1Val, 2);
        const s2sq = U.round(d.s2Val * d.s2Val, 2);
        const product = U.round(2 * d.s1Val * d.s2Val * d.cosVal, 2);
        const match = Math.abs(d.lhs - d.rhs) < 0.5;

        el.innerHTML = `
            <span class="lbl">∠A</span> <span class="eq">=</span> <span class="val-a">${degA}°</span> &nbsp;
            <span class="lbl">∠B</span> <span class="eq">=</span> <span class="val-b">${degB}°</span> &nbsp;
            <span class="lbl">∠C</span> <span class="eq">=</span> <span class="val-c">${degC}°</span><br>
            <br>
            <span class="lbl">Focus: Angle <strong style="color:#FFD54F">${d.angleName}</strong></span>
            <span class="eq">=</span> <span class="val">${U.round(d.angleDeg, 1)}°</span><br>
            <span class="lbl">cos ${d.angleName}</span> <span class="eq">=</span>
            <span class="val">${U.round(d.cosVal, 4)}</span><br>
            <br>
            <span class="lbl">LHS: ${d.oppSide}²</span> <span class="eq">=</span>
            <span class="val">${U.round(d.lhs, 2)}</span><br>
            <span class="lbl">RHS: ${d.s1Name}² + ${d.s2Name}² − 2·${d.s1Name}·${d.s2Name}·cos${d.angleName}</span><br>
            &nbsp;&nbsp;&nbsp;&nbsp;
            <span class="eq">=</span> ${s1sq} + ${s2sq} − ${product}<br>
            &nbsp;&nbsp;&nbsp;&nbsp;
            <span class="eq">=</span> <span class="val">${U.round(d.rhs, 2)}</span><br>
            <span style="color:${match ? '#66BB6A' : '#FF7043'}">
            ${match ? '✓ LHS = RHS verified!' : '≈ LHS ≈ RHS'}</span>
            <br><br>
            <span class="lbl" style="font-size:0.8em">
            ${U.round(d.angleDeg, 1) > 89.5 && U.round(d.angleDeg, 1) < 90.5
              ? '💡 Angle ≈ 90° → reduces to Pythagoras!' : ''}
            </span>
        `;
    }
};

MODULES.push(() => COSINERULE.init());


/* =============================================================
   TrigMaster — app.js  (Part 6: Area of Triangle)
   ============================================================= */

const AREATRIANGLE = {
    ch: null,
    drag: null,
    focusFormula: 'C', // which included angle: C means ½ab sinC
    pts: [
        { x: 200, y: 80,  color: '#FF7043', label: 'A' },
        { x: 420, y: 330, color: '#66BB6A', label: 'B' },
        { x: 70,  y: 330, color: '#AB47BC', label: 'C' }
    ],

    init() {
        this.ch = new CanvasHelper('areatriangle-canvas', 400);
        if (!this.ch.canvas) return;

        this.drag = new DragHandler(this.ch.canvas, this.pts, 14, () => this.draw());

        document.getElementById('area-show-height')?.addEventListener('change', () => this.draw());
        document.getElementById('area-reset')?.addEventListener('click', () => this.reset());

        // formula variant buttons
        document.querySelectorAll('.area-formula-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.area-formula-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.focusFormula = btn.dataset.af;
                this.draw();
            });
        });

        this.ch.onResize = () => this.draw();
        this.reset();
    },

    reset() {
        const w = this.ch.w, h = this.ch.h;
        this.pts[0].x = w * 0.38; this.pts[0].y = h * 0.14;
        this.pts[1].x = w * 0.85; this.pts[1].y = h * 0.80;
        this.pts[2].x = w * 0.10; this.pts[2].y = h * 0.80;
        this.draw();
    },

    draw() {
        const ch = this.ch;
        const [A, B, C] = this.pts;
        ch.clear();

        const sc = 30;

        // pixel distances
        const a_px = U.dist(B.x, B.y, C.x, C.y);
        const b_px = U.dist(A.x, A.y, C.x, C.y);
        const c_px = U.dist(A.x, A.y, B.x, B.y);

        // scaled values
        const a = a_px / sc, b = b_px / sc, c = c_px / sc;

        // angles
        const angA = U.angleBetween(B.x, B.y, A.x, A.y, C.x, C.y);
        const angB = U.angleBetween(A.x, A.y, B.x, B.y, C.x, C.y);
        const angC = U.angleBetween(A.x, A.y, C.x, C.y, B.x, B.y);

        // actual area in scaled units
        const areaPixels = U.triArea(A.x, A.y, B.x, B.y, C.x, C.y);
        const areaScaled = areaPixels / (sc * sc);

        const showHeight = document.getElementById('area-show-height')?.checked;

        // ── Determine which formula variant to show ──
        let focusInfo = this._getFocusInfo(a, b, c, angA, angB, angC);

        // ── Draw height construction ──
        if (showHeight) {
            this._drawHeight(ch, A, B, C, focusInfo);
        }

        // ── Fill triangle with semi-transparent area ──
        ch.polygon(
            [[A.x, A.y], [B.x, B.y], [C.x, C.y]],
            'rgba(79,195,247,0.10)', null
        );

        // ── Draw sides ──
        // highlight the two sides used in the formula
        const dimColor = 'rgba(255,255,255,0.35)';

        if (this.focusFormula === 'C') {
            // ½ a b sin C  →  sides a(BC) and b(AC) used, angle at C
            ch.line(B.x, B.y, C.x, C.y, '#FF7043', 3.5); // a
            ch.line(A.x, A.y, C.x, C.y, '#66BB6A', 3.5); // b
            ch.line(A.x, A.y, B.x, B.y, dimColor, 1.5);   // c dim
        } else if (this.focusFormula === 'A') {
            // ½ b c sin A  →  sides b(AC) and c(AB) used, angle at A
            ch.line(A.x, A.y, C.x, C.y, '#66BB6A', 3.5); // b
            ch.line(A.x, A.y, B.x, B.y, '#AB47BC', 3.5); // c
            ch.line(B.x, B.y, C.x, C.y, dimColor, 1.5);   // a dim
        } else {
            // ½ a c sin B  →  sides a(BC) and c(AB) used, angle at B
            ch.line(B.x, B.y, C.x, C.y, '#FF7043', 3.5); // a
            ch.line(A.x, A.y, B.x, B.y, '#AB47BC', 3.5); // c
            ch.line(A.x, A.y, C.x, C.y, dimColor, 1.5);   // b dim
        }

        // ── Angle arcs ──
        const focusCol = '#FFD54F';
        const ff = this.focusFormula;

        ch.angleArc(A.x, A.y, B.x, B.y, C.x, C.y,
            ff === 'A' ? 32 : 20,
            ff === 'A' ? focusCol : '#FF7043',
            'A');
        ch.angleArc(B.x, B.y, A.x, A.y, C.x, C.y,
            ff === 'B' ? 32 : 20,
            ff === 'B' ? focusCol : '#66BB6A',
            'B');
        ch.angleArc(C.x, C.y, A.x, A.y, B.x, B.y,
            ff === 'C' ? 32 : 20,
            ff === 'C' ? focusCol : '#AB47BC',
            'C');

        // ── Side labels ──
        drawSideLabel(ch, B.x, B.y, C.x, C.y, 'a=' + U.round(a, 1), '#FF7043', 18);
        drawSideLabel(ch, A.x, A.y, C.x, C.y, 'b=' + U.round(b, 1), '#66BB6A', -18);
        drawSideLabel(ch, A.x, A.y, B.x, B.y, 'c=' + U.round(c, 1), '#AB47BC', 18);

        // ── Area label in the centre of triangle ──
        const centX = (A.x + B.x + C.x) / 3;
        const centY = (A.y + B.y + C.y) / 3;
        ch.ctx.save();
        ch.ctx.globalAlpha = 0.85;
        ch.ctx.fillStyle = 'rgba(0,0,0,0.5)';
        const areaStr = 'Area = ' + U.round(areaScaled, 2);
        const textW = ch.ctx.measureText(areaStr).width + 20;
        ch.ctx.beginPath();
        ch.ctx.roundRect(centX - textW / 2, centY - 14, textW, 28, 6);
        ch.ctx.fill();
        ch.ctx.restore();
        ch.mathText(areaStr, centX, centY, '#FFD54F', 14);

        // ── Formula on canvas ──
        ch.mathText(focusInfo.formulaStr, ch.w / 2, 26, '#FFD54F', 15);

        // ── Vertex handles ──
        drawHandle(ch, A.x, A.y, A.color, 'A');
        drawHandle(ch, B.x, B.y, B.color, 'B');
        drawHandle(ch, C.x, C.y, C.color, 'C');

        // ── Update info ──
        this._updateInfo(a, b, c, angA, angB, angC, areaScaled, focusInfo);
    },

    _getFocusInfo(a, b, c, angA, angB, angC) {
        let info = {};
        if (this.focusFormula === 'C') {
            info.s1 = 'a'; info.s1Val = a;
            info.s2 = 'b'; info.s2Val = b;
            info.angleName = 'C';
            info.angleRad = angC;
            info.angleDeg = U.deg(angC);
            info.formulaStr = 'Area = ½ · a · b · sin C';
        } else if (this.focusFormula === 'A') {
            info.s1 = 'b'; info.s1Val = b;
            info.s2 = 'c'; info.s2Val = c;
            info.angleName = 'A';
            info.angleRad = angA;
            info.angleDeg = U.deg(angA);
            info.formulaStr = 'Area = ½ · b · c · sin A';
        } else {
            info.s1 = 'a'; info.s1Val = a;
            info.s2 = 'c'; info.s2Val = c;
            info.angleName = 'B';
            info.angleRad = angB;
            info.angleDeg = U.deg(angB);
            info.formulaStr = 'Area = ½ · a · c · sin B';
        }
        info.area = 0.5 * info.s1Val * info.s2Val * Math.sin(info.angleRad);
        return info;
    },

    _drawHeight(ch, A, B, C, focusInfo) {
        // draw perpendicular height from the vertex opposite the base
        let baseStart, baseEnd, apex;

        if (this.focusFormula === 'C') {
            // angle at C, base could be AB, height from C to AB
            // but more intuitive: base = one of the sides at C
            // use base = BC (side a), height from A to line BC
            baseStart = B; baseEnd = C; apex = A;
        } else if (this.focusFormula === 'A') {
            // angle at A, base = AB (side c), height from C
            baseStart = A; baseEnd = B; apex = C;
        } else {
            // angle at B, base = BC (side a), height from A
            baseStart = B; baseEnd = C; apex = A;
        }

        // project apex onto base line
        const foot = this._projectOntoLine(apex, baseStart, baseEnd);

        // height line (dashed)
        ch.dashedLine(apex.x, apex.y, foot.x, foot.y, '#FFD54F', 1.5, [6, 4]);

        // right angle mark at foot
        ch.rightAngleMark(foot.x, foot.y, apex.x, apex.y, baseEnd.x, baseEnd.y, 12, '#FFD54F');

        // height label
        const hLen = U.dist(apex.x, apex.y, foot.x, foot.y) / 30;
        const mx = (apex.x + foot.x) / 2;
        const my = (apex.y + foot.y) / 2;
        ch.text('h=' + U.round(hLen, 1), mx + 14, my, '#FFD54F', 11, 'left', true);

        // small dot at foot
        ch.circle(foot.x, foot.y, 3, '#FFD54F', null);
    },

    _projectOntoLine(point, lineA, lineB) {
        const dx = lineB.x - lineA.x;
        const dy = lineB.y - lineA.y;
        const lenSq = dx * dx + dy * dy;
        if (lenSq < 0.01) return { x: lineA.x, y: lineA.y };

        const t = ((point.x - lineA.x) * dx + (point.y - lineA.y) * dy) / lenSq;

        return {
            x: lineA.x + t * dx,
            y: lineA.y + t * dy
        };
    },

    _updateInfo(a, b, c, angA, angB, angC, areaActual, fi) {
        const el = document.getElementById('area-info');
        if (!el) return;

        const degA = U.round(U.deg(angA), 1);
        const degB = U.round(U.deg(angB), 1);
        const degC = U.round(U.deg(angC), 1);

        const sinAngle = Math.sin(fi.angleRad);
        const computed = 0.5 * fi.s1Val * fi.s2Val * sinAngle;
        const match = Math.abs(computed - areaActual) < 0.5;

        // base-height method
        const baseVal = fi.s1Val;
        const heightVal = fi.s2Val * sinAngle;

        el.innerHTML = `
            <span class="lbl">∠A</span> <span class="eq">=</span> <span class="val-a">${degA}°</span> &nbsp;
            <span class="lbl">∠B</span> <span class="eq">=</span> <span class="val-b">${degB}°</span> &nbsp;
            <span class="lbl">∠C</span> <span class="eq">=</span> <span class="val-c">${degC}°</span><br>
            <br>
            <span class="lbl">Using: <strong style="color:#FFD54F">½ · ${fi.s1} · ${fi.s2} · sin ${fi.angleName}</strong></span><br>
            <span class="lbl">${fi.s1}</span> <span class="eq">=</span> <span class="val">${U.round(fi.s1Val, 2)}</span><br>
            <span class="lbl">${fi.s2}</span> <span class="eq">=</span> <span class="val">${U.round(fi.s2Val, 2)}</span><br>
            <span class="lbl">sin ${fi.angleName}</span> <span class="eq">=</span>
            <span class="val">${U.round(sinAngle, 4)}</span><br>
            <br>
            <span class="lbl">Area</span> <span class="eq">=</span>
            <span class="lbl">½ × ${U.round(fi.s1Val, 2)} × ${U.round(fi.s2Val, 2)} × ${U.round(sinAngle, 4)}</span><br>
            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
            <span class="eq">=</span> <span class="val" style="font-size:1.1em">${U.round(computed, 2)}</span>
            <span class="lbl"> sq units</span><br>
            <br>
            <span class="lbl">Also: ½ × base × height</span><br>
            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;
            <span class="eq">=</span>
            <span class="lbl">½ × ${U.round(baseVal, 2)} × ${U.round(heightVal, 2)}</span>
            <span class="eq">=</span> <span class="val">${U.round(0.5 * baseVal * heightVal, 2)}</span>
            <br>
            <span style="color:${match ? '#66BB6A' : '#FF7043'}">
            ${match ? '✓ All methods agree!' : '≈ Values approximately equal'}</span>
        `;
    }
};

MODULES.push(() => AREATRIANGLE.init());


/* =============================================================
   TrigMaster — app.js  (Part 7: Angles of Elevation & Depression)
   ============================================================= */

const ELEVATION = {
    ch: null,
    scenario: 'building',
    angle: 35,
    dist: 50,

    init() {
        this.ch = new CanvasHelper('elevation-canvas', 400);
        if (!this.ch.canvas) return;

        const scenarioSel = document.getElementById('elev-scenario');
        const angleSl = document.getElementById('elev-angle');
        const distSl = document.getElementById('elev-dist');

        if (scenarioSel) {
            scenarioSel.addEventListener('change', () => {
                this.scenario = scenarioSel.value;
                this.draw();
            });
        }

        if (angleSl) {
            angleSl.addEventListener('input', () => {
                this.angle = parseInt(angleSl.value);
                document.getElementById('elev-angle-val').textContent = this.angle;
                this.draw();
            });
        }

        if (distSl) {
            distSl.addEventListener('input', () => {
                this.dist = parseInt(distSl.value);
                document.getElementById('elev-dist-val').textContent = this.dist;
                this.draw();
            });
        }

        this.ch.onResize = () => this.draw();
        this.draw();
    },

    draw() {
        const ch = this.ch;
        ch.clear();

        switch (this.scenario) {
            case 'building': this._drawBuilding(ch); break;
            case 'cliff':    this._drawCliff(ch);    break;
            case 'combined': this._drawCombined(ch);  break;
        }
    },

    // ── SCENARIO 1: Looking up at a building ──
    _drawBuilding(ch) {
        const w = ch.w, h = ch.h;
        const theta = U.rad(this.angle);
        const height = this.dist * Math.tan(theta);
        const hyp = this.dist / Math.cos(theta);

        // layout
        const groundY = h * 0.78;
        const margin = 60;
        const maxW = w - margin * 2;
        const maxH = groundY - 60;

        // scale to fit
        const scaleX = maxW * 0.6 / this.dist;
        const scaleY = maxH * 0.85 / Math.max(height, 1);
        const scale = Math.min(scaleX, scaleY, 4);

        const personX = margin + 30;
        const personY = groundY;
        const buildingX = personX + this.dist * scale;
        const buildingTopY = groundY - height * scale;
        const buildingW = 50;

        // ── Ground ──
        ch.line(margin - 20, groundY, w - 20, groundY, '#444', 2);
        // grass marks
        for (let gx = margin; gx < w - 30; gx += 18) {
            ch.line(gx, groundY, gx - 4, groundY + 6, '#2d5a2d', 1);
        }

        // ── Building ──
        ch.ctx.fillStyle = 'rgba(79,195,247,0.12)';
        ch.ctx.strokeStyle = '#4FC3F7';
        ch.ctx.lineWidth = 2;
        ch.ctx.fillRect(buildingX - 5, buildingTopY, buildingW, groundY - buildingTopY);
        ch.ctx.strokeRect(buildingX - 5, buildingTopY, buildingW, groundY - buildingTopY);

        // windows
        const winRows = Math.min(Math.floor((groundY - buildingTopY) / 30), 8);
        for (let r = 0; r < winRows; r++) {
            const wy = buildingTopY + 12 + r * ((groundY - buildingTopY - 20) / winRows);
            ch.ctx.fillStyle = 'rgba(255,213,79,0.25)';
            ch.ctx.fillRect(buildingX + 5, wy, 12, 10);
            ch.ctx.fillRect(buildingX + 23, wy, 12, 10);
        }

        // ── Person (stick figure) ──
        this._drawPerson(ch, personX, personY, 1);

        // ── Horizontal line from person ──
        ch.dashedLine(personX, personY - 30, buildingX + 10, personY - 30, '#888', 1.5, [8, 5]);
        ch.text('horizontal', (personX + buildingX) / 2, personY - 42, '#666', 10);

        // ── Line of sight ──
        ch.line(personX + 8, personY - 30, buildingX, buildingTopY, '#FF7043', 2.5);

        // ── Angle arc (elevation) ──
        ch.angleArc(
            personX + 8, personY - 30,
            buildingX + 10, personY - 30,
            buildingX, buildingTopY,
            40, '#FF7043', ''
        );
        // angle label
        const labelR = 55;
        const midAng = -theta / 2;
        ch.mathText(
            this.angle + '°',
            personX + 8 + Math.cos(midAng) * labelR,
            personY - 30 + Math.sin(midAng) * labelR,
            '#FF7043', 15
        );
        ch.text('elevation', personX + 70, personY - 16, '#FF7043', 10, 'left');

        // ── Dimension labels ──
        // horizontal distance
        this._dimLabel(ch, personX, groundY + 20, buildingX, groundY + 20,
            this.dist + ' m', '#66BB6A');

        // height
        this._dimLabel(ch, buildingX + buildingW + 10, groundY,
            buildingX + buildingW + 10, buildingTopY,
            U.round(height, 1) + ' m', '#4FC3F7');

        // hypotenuse label
        drawSideLabel(ch, personX + 8, personY - 30, buildingX, buildingTopY,
            U.round(hyp, 1) + ' m', '#AB47BC', -18);

        // ── Right angle mark ──
        ch.rightAngleMark(buildingX, groundY, buildingX, buildingTopY,
            personX, groundY, 14, '#888');

        // ── Title ──
        ch.text('Angle of Elevation', w / 2, 25, '#FF7043', 16, 'center', true);

        this._updateInfo(height, hyp);
    },

    // ── SCENARIO 2: Looking down from a cliff ──
    _drawCliff(ch) {
        const w = ch.w, h = ch.h;
        const theta = U.rad(this.angle);
        const depth = this.dist * Math.tan(theta);
        const hyp = this.dist / Math.cos(theta);

        const cliffTopY = h * 0.25;
        const groundY = h * 0.78;
        const margin = 60;

        // scale
        const maxH = groundY - cliffTopY - 20;
        const maxW = w - margin * 2;
        const scaleX = maxW * 0.55 / this.dist;
        const scaleY = maxH / Math.max(depth, 1);
        const scale = Math.min(scaleX, scaleY, 3);

        const cliffX = margin + 60;
        const boatX = cliffX + this.dist * scale;
        const cliffH = depth * scale;
        const cliffBaseY = cliffTopY + cliffH;

        // ── Cliff face ──
        ch.ctx.fillStyle = 'rgba(139,115,85,0.25)';
        ch.ctx.beginPath();
        ch.ctx.moveTo(margin - 10, cliffTopY);
        ch.ctx.lineTo(cliffX, cliffTopY);
        ch.ctx.lineTo(cliffX, cliffBaseY);
        ch.ctx.lineTo(margin - 10, cliffBaseY + 20);
        ch.ctx.closePath();
        ch.ctx.fill();
        ch.ctx.strokeStyle = '#8B7355';
        ch.ctx.lineWidth = 2;
        ch.ctx.stroke();

        // cliff top line
        ch.line(margin - 10, cliffTopY, cliffX + 20, cliffTopY, '#8B7355', 2);

        // ── Water ──
        ch.ctx.fillStyle = 'rgba(79,195,247,0.08)';
        ch.ctx.fillRect(cliffX - 5, cliffBaseY, w - cliffX + 20, groundY - cliffBaseY + 30);
        // waves
        for (let wx = cliffX + 20; wx < w - 20; wx += 35) {
            ch.ctx.beginPath();
            ch.ctx.moveTo(wx, cliffBaseY + 5);
            ch.ctx.quadraticCurveTo(wx + 10, cliffBaseY, wx + 20, cliffBaseY + 5);
            ch.ctx.strokeStyle = 'rgba(79,195,247,0.3)';
            ch.ctx.lineWidth = 1;
            ch.ctx.stroke();
        }

        // ── Person on cliff ──
        this._drawPerson(ch, cliffX - 15, cliffTopY, 1);

        // ── Horizontal line ──
        ch.dashedLine(cliffX, cliffTopY - 30, boatX + 20, cliffTopY - 30, '#888', 1.5, [8, 5]);
        ch.text('horizontal', (cliffX + boatX) / 2, cliffTopY - 42, '#666', 10);

        // ── Boat ──
        ch.ctx.beginPath();
        ch.ctx.moveTo(boatX - 15, cliffBaseY);
        ch.ctx.lineTo(boatX - 10, cliffBaseY + 8);
        ch.ctx.lineTo(boatX + 10, cliffBaseY + 8);
        ch.ctx.lineTo(boatX + 15, cliffBaseY);
        ch.ctx.closePath();
        ch.ctx.fillStyle = '#8B7355';
        ch.ctx.fill();
        // mast
        ch.line(boatX, cliffBaseY, boatX, cliffBaseY - 15, '#aaa', 1.5);

        // ── Line of sight ──
        ch.line(cliffX, cliffTopY - 30, boatX, cliffBaseY, '#4FC3F7', 2.5);

        // ── Angle arc (depression) ──
        ch.angleArc(
            cliffX, cliffTopY - 30,
            boatX + 20, cliffTopY - 30,
            boatX, cliffBaseY,
            40, '#4FC3F7', ''
        );
        const labelR = 55;
        const midAng = theta / 2;
        ch.mathText(
            this.angle + '°',
            cliffX + Math.cos(midAng) * labelR,
            cliffTopY - 30 + Math.sin(midAng) * labelR,
            '#4FC3F7', 15
        );
        ch.text('depression', cliffX + 70, cliffTopY - 14, '#4FC3F7', 10, 'left');

        // ── Dimensions ──
        this._dimLabel(ch, cliffX, groundY - 10, boatX, groundY - 10,
            this.dist + ' m', '#66BB6A');

        this._dimLabel(ch, cliffX - 25, cliffTopY - 30, cliffX - 25, cliffBaseY,
            U.round(depth, 1) + ' m', '#FF7043');

        // ── Right angle ──
        ch.rightAngleMark(cliffX, cliffBaseY, cliffX, cliffTopY, boatX, cliffBaseY, 14, '#888');

        ch.text('Angle of Depression', w / 2, 25, '#4FC3F7', 16, 'center', true);

        this._updateInfo(depth, hyp);
    },

    // ── SCENARIO 3: Combined elevation + depression ──
    _drawCombined(ch) {
        const w = ch.w, h = ch.h;
        const theta = U.rad(this.angle);
        const height = this.dist * Math.tan(theta);
        const hyp = this.dist / Math.cos(theta);

        const midY = h * 0.48;
        const margin = 60;

        const scaleMax = Math.min((w - margin * 2) * 0.5 / this.dist, (h * 0.35) / Math.max(height, 1), 3);
        const scale = scaleMax;

        const personX = margin + 30;
        const bldgX = personX + this.dist * scale;
        const topY = midY - height * scale;
        const bottomY = midY + height * scale;

        // ── Ground level at person ──
        ch.dashedLine(margin - 10, midY, w - 20, midY, '#555', 1, [4, 4]);
        ch.text('eye level', w - 60, midY - 10, '#555', 10);

        // ── Building above ──
        ch.ctx.fillStyle = 'rgba(255,112,67,0.08)';
        ch.ctx.strokeStyle = 'rgba(255,112,67,0.4)';
        ch.ctx.lineWidth = 1.5;
        ch.ctx.fillRect(bldgX - 5, topY, 40, midY - topY);
        ch.ctx.strokeRect(bldgX - 5, topY, 40, midY - topY);
        ch.text('Top', bldgX + 15, topY - 12, '#FF7043', 11, 'center', true);

        // ── Well/depth below ──
        ch.ctx.fillStyle = 'rgba(79,195,247,0.08)';
        ch.ctx.strokeStyle = 'rgba(79,195,247,0.4)';
        ch.ctx.lineWidth = 1.5;
        ch.ctx.fillRect(bldgX - 5, midY, 40, bottomY - midY);
        ch.ctx.strokeRect(bldgX - 5, midY, 40, bottomY - midY);
        ch.text('Bottom', bldgX + 15, bottomY + 16, '#4FC3F7', 11, 'center', true);

        // ── Person ──
        this._drawPerson(ch, personX, midY, 1);

        // ── Horizontal ──
        ch.dashedLine(personX + 8, midY, bldgX + 10, midY, '#888', 1.5, [8, 5]);

        // ── Line of sight up (elevation) ──
        ch.line(personX + 8, midY, bldgX, topY, '#FF7043', 2.5);
        ch.angleArc(personX + 8, midY, bldgX + 10, midY, bldgX, topY, 45, '#FF7043', '');
        ch.mathText(this.angle + '°', personX + 65, midY - 22, '#FF7043', 13);
        ch.text('↗ elevation', personX + 100, midY - 22, '#FF7043', 9, 'left');

        // ── Line of sight down (depression) ──
        ch.line(personX + 8, midY, bldgX, bottomY, '#4FC3F7', 2.5);
        ch.angleArc(personX + 8, midY, bldgX + 10, midY, bldgX, bottomY, 45, '#4FC3F7', '');
        ch.mathText(this.angle + '°', personX + 65, midY + 22, '#4FC3F7', 13);
        ch.text('↘ depression', personX + 100, midY + 22, '#4FC3F7', 9, 'left');

        // ── Dimensions ──
        this._dimLabel(ch, personX, midY + height * scale + 40, bldgX, midY + height * scale + 40,
            this.dist + ' m', '#66BB6A');

        this._dimLabel(ch, bldgX + 45, midY, bldgX + 45, topY,
            U.round(height, 1) + ' m', '#FF7043');

        this._dimLabel(ch, bldgX + 45, midY, bldgX + 45, bottomY,
            U.round(height, 1) + ' m', '#4FC3F7');

        ch.text('Elevation & Depression — Same angle = Same height', w / 2, 25, '#FFD54F', 14, 'center', true);

        this._updateInfo(height, hyp);
    },

    // ── Draw stick figure ──
    _drawPerson(ch, x, groundY, scale) {
        const s = scale * 0.8;
        const headR = 6 * s;
        const bodyH = 18 * s;
        const legH = 12 * s;

        // head
        ch.circle(x, groundY - bodyH - legH - headR, headR, null, '#FFD54F', 1.5);
        // body
        ch.line(x, groundY - bodyH - legH, x, groundY - legH, '#FFD54F', 1.5);
        // legs
        ch.line(x, groundY - legH, x - 6 * s, groundY, '#FFD54F', 1.5);
        ch.line(x, groundY - legH, x + 6 * s, groundY, '#FFD54F', 1.5);
        // arms
        ch.line(x, groundY - bodyH - legH + 8 * s, x - 8 * s, groundY - legH - 2 * s, '#FFD54F', 1.5);
        ch.line(x, groundY - bodyH - legH + 8 * s, x + 8 * s, groundY - legH - 2 * s, '#FFD54F', 1.5);
    },

    // ── Dimension label with arrows ──
    _dimLabel(ch, x1, y1, x2, y2, label, color) {
        ch.line(x1, y1, x2, y2, color, 1);

        // end ticks
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / len * 5, ny = dx / len * 5;
        ch.line(x1 + nx, y1 + ny, x1 - nx, y1 - ny, color, 1.5);
        ch.line(x2 + nx, y2 + ny, x2 - nx, y2 - ny, color, 1.5);

        // label
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        ch.text(label, mx, my - 10, color, 12, 'center', true);
    },

    _updateInfo(height, hyp) {
        const el = document.getElementById('elev-info');
        if (!el) return;

        const theta = this.angle;
        const thetaR = U.rad(theta);
        const d = this.dist;

        el.innerHTML = `
            <span class="lbl">Angle</span> <span class="eq">=</span>
            <span class="val">${theta}°</span><br>
            <span class="lbl">Horizontal dist</span> <span class="eq">=</span>
            <span class="val-b">${d} m</span><br>
            <br>
            <span class="lbl">tan ${theta}°</span> <span class="eq">=</span>
            <span class="val">${U.round(Math.tan(thetaR), 4)}</span><br>
            <span class="lbl">Height = d × tan θ</span><br>
            &nbsp;&nbsp;<span class="eq">=</span>
            <span class="val-b">${d}</span> × <span class="val">${U.round(Math.tan(thetaR), 4)}</span><br>
            &nbsp;&nbsp;<span class="eq">=</span>
            <span class="val-a">${U.round(height, 2)} m</span><br>
            <br>
            <span class="lbl">Hypotenuse = d / cos θ</span><br>
            &nbsp;&nbsp;<span class="eq">=</span>
            <span class="val-b">${d}</span> / <span class="val">${U.round(Math.cos(thetaR), 4)}</span><br>
            &nbsp;&nbsp;<span class="eq">=</span>
            <span class="val-c">${U.round(hyp, 2)} m</span>
        `;
    }
};

MODULES.push(() => ELEVATION.init());


/* =============================================================
   TrigMaster — app.js  (Part 8: Practice Problems)
   ============================================================= */

const PRACTICE = {
    correct: 0,
    total: 0,
    currentAnswer: null,
    currentSolution: '',
    currentTopic: '',

    init() {
        document.getElementById('prac-generate')?.addEventListener('click', () => this.generate());
        document.getElementById('prac-check')?.addEventListener('click', () => this.check());
        document.getElementById('prac-reveal')?.addEventListener('click', () => this.reveal());
        document.getElementById('prac-reset-score')?.addEventListener('click', () => this.resetScore());

        // allow Enter key to check
        document.getElementById('prac-input')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.check();
        });
    },

    resetScore() {
        this.correct = 0;
        this.total = 0;
        document.getElementById('prac-correct').textContent = '0';
        document.getElementById('prac-total').textContent = '0';
    },

    generate() {
        const topicSel = document.getElementById('prac-topic').value;
        const diff = document.getElementById('prac-diff').value;

        // pick a topic
        let topic = topicSel;
        if (topicSel === 'mixed') {
            const topics = ['pythagoras', 'trigratios', 'sinerule', 'cosinerule', 'area', 'elevation'];
            topic = topics[Math.floor(Math.random() * topics.length)];
        }

        this.currentTopic = topic;

        // clear previous
        document.getElementById('prac-feedback').className = 'feedback-box';
        document.getElementById('prac-feedback').innerHTML = '';
        document.getElementById('prac-solution').style.display = 'none';
        document.getElementById('prac-input').value = '';
        document.getElementById('prac-answer-area').style.display = 'flex';

        // generate based on topic
        let problem;
        switch (topic) {
            case 'pythagoras':  problem = this._genPythagoras(diff); break;
            case 'trigratios':  problem = this._genTrigRatios(diff); break;
            case 'sinerule':   problem = this._genSineRule(diff); break;
            case 'cosinerule': problem = this._genCosineRule(diff); break;
            case 'area':       problem = this._genArea(diff); break;
            case 'elevation':  problem = this._genElevation(diff); break;
            default:            problem = this._genPythagoras(diff);
        }

        this.currentAnswer = problem.answer;
        this.currentSolution = problem.solution;

        // display
        const el = document.getElementById('prac-problem');
        el.innerHTML = problem.html;

        // draw diagram if provided
        const canvas = document.getElementById('practice-canvas');
        if (problem.draw) {
            canvas.style.display = 'block';
            canvas.width = Math.min(500, canvas.parentElement.clientWidth - 40);
            canvas.height = 300;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            problem.draw(ctx, canvas.width, canvas.height);
        } else {
            canvas.style.display = 'none';
        }
    },

    check() {
        const input = document.getElementById('prac-input');
        const val = parseFloat(input.value);
        if (isNaN(val)) return;

        this.total++;
        const fb = document.getElementById('prac-feedback');

        // tolerance: 0.15 absolute
        if (Math.abs(val - this.currentAnswer) < 0.15) {
            this.correct++;
            fb.className = 'feedback-box correct';
            fb.innerHTML = '✅ Correct! Well done!';
        } else {
            fb.className = 'feedback-box wrong';
            fb.innerHTML = `❌ Not quite. The answer is <strong>${U.round(this.currentAnswer, 1)}</strong>. Click "Show Solution" for steps.`;
        }

        document.getElementById('prac-correct').textContent = this.correct;
        document.getElementById('prac-total').textContent = this.total;
    },

    reveal() {
        const sol = document.getElementById('prac-solution');
        sol.style.display = 'block';
        sol.innerHTML = this.currentSolution;
    },

    // ── Helpers ──
    _ri(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; },

    _labelClass(topic) {
        const map = {
            pythagoras: 'q-pyth', trigratios: 'q-trig', sinerule: 'q-sine',
            cosinerule: 'q-cosine', area: 'q-area', elevation: 'q-elev'
        };
        return map[topic] || 'q-pyth';
    },

    _labelName(topic) {
        const map = {
            pythagoras: 'Pythagoras', trigratios: 'Trig Ratios', sinerule: 'Sine Rule',
            cosinerule: 'Cosine Rule', area: 'Area of Triangle', elevation: 'Elevation/Depression'
        };
        return map[topic] || topic;
    },

    // ══════════════════════════════════════════════
    // PYTHAGORAS PROBLEMS
    // ══════════════════════════════════════════════
    _genPythagoras(diff) {
        const cls = this._labelClass('pythagoras');
        const name = this._labelName('pythagoras');

        let a, b, findHyp;
        if (diff === 'easy') {
            const triples = [[3,4,5],[5,12,13],[6,8,10],[8,15,17]];
            const t = triples[this._ri(0, triples.length - 1)];
            a = t[0]; b = t[1];
            findHyp = true;
        } else if (diff === 'medium') {
            a = this._ri(5, 20);
            b = this._ri(5, 20);
            findHyp = Math.random() > 0.4;
        } else {
            a = U.round(this._ri(10, 50) + Math.random(), 1);
            b = U.round(this._ri(10, 50) + Math.random(), 1);
            findHyp = Math.random() > 0.5;
        }

        let answer, html, solution;

        if (findHyp) {
            answer = U.round(Math.sqrt(a * a + b * b), 1);
            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>A right-angled triangle has legs of length <strong>${a}</strong> and <strong>${b}</strong>.</p>
                <p>Find the length of the <strong>hypotenuse</strong>. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">Using Pythagoras: c² = a² + b²</p>
                <p class="step">c² = ${a}² + ${b}² = <span class="val">${U.round(a*a,2)}</span> + <span class="val">${U.round(b*b,2)}</span> = <span class="val">${U.round(a*a+b*b,2)}</span></p>
                <p class="step">c = √${U.round(a*a+b*b,2)} = <span class="val">${answer}</span></p>
            `;
        } else {
            const c = Math.sqrt(a * a + b * b);
            const cR = U.round(c, 1);
            answer = U.round(b, 1);
            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>A right-angled triangle has hypotenuse <strong>${cR}</strong> and one leg of length <strong>${a}</strong>.</p>
                <p>Find the length of the <strong>other leg</strong>. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">Using Pythagoras: b² = c² − a²</p>
                <p class="step">b² = ${cR}² − ${a}² = <span class="val">${U.round(cR*cR,2)}</span> − <span class="val">${U.round(a*a,2)}</span> = <span class="val">${U.round(cR*cR - a*a,2)}</span></p>
                <p class="step">b = √${U.round(cR*cR - a*a,2)} = <span class="val">${answer}</span></p>
            `;
        }

        return { html, answer, solution, draw: (ctx, w, h) => this._drawRightTriangle(ctx, w, h, a, b, findHyp) };
    },

    // ══════════════════════════════════════════════
    // TRIG RATIO PROBLEMS
    // ══════════════════════════════════════════════
    _genTrigRatios(diff) {
        const cls = this._labelClass('trigratios');
        const name = this._labelName('trigratios');

        let angle, side, findWhat, knownSide;

        if (diff === 'easy') {
            angle = [30, 45, 60][this._ri(0, 2)];
        } else {
            angle = this._ri(15, 75);
        }

        const thetaR = U.rad(angle);
        // 0=find opp given adj, 1=find adj given opp, 2=find hyp given opp, 3=find angle
        const type = (diff === 'hard') ? this._ri(0, 3) : this._ri(0, 2);

        let answer, html, solution;

        if (type === 0) {
            // find opposite, given adjacent
            const adj = (diff === 'easy') ? this._ri(5, 15) : U.round(this._ri(5, 30) + Math.random(), 1);
            const opp = adj * Math.tan(thetaR);
            answer = U.round(opp, 1);
            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>In a right-angled triangle, angle θ = <strong>${angle}°</strong> and the <strong>adjacent</strong> side = <strong>${adj}</strong>.</p>
                <p>Find the <strong>opposite</strong> side. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">tan θ = Opposite / Adjacent (TOA)</p>
                <p class="step">Opposite = Adjacent × tan ${angle}°</p>
                <p class="step">= ${adj} × ${U.round(Math.tan(thetaR), 4)}</p>
                <p class="step">= <span class="val">${answer}</span></p>
            `;
        } else if (type === 1) {
            // find adjacent, given opposite
            const opp = (diff === 'easy') ? this._ri(5, 15) : U.round(this._ri(5, 30) + Math.random(), 1);
            const adj = opp / Math.tan(thetaR);
            answer = U.round(adj, 1);
            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>In a right-angled triangle, angle θ = <strong>${angle}°</strong> and the <strong>opposite</strong> side = <strong>${opp}</strong>.</p>
                <p>Find the <strong>adjacent</strong> side. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">tan θ = Opposite / Adjacent</p>
                <p class="step">Adjacent = Opposite / tan ${angle}°</p>
                <p class="step">= ${opp} / ${U.round(Math.tan(thetaR), 4)}</p>
                <p class="step">= <span class="val">${answer}</span></p>
            `;
        } else if (type === 2) {
            // find hypotenuse, given opposite
            const opp = (diff === 'easy') ? this._ri(5, 15) : U.round(this._ri(5, 30) + Math.random(), 1);
            const hyp = opp / Math.sin(thetaR);
            answer = U.round(hyp, 1);
            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>In a right-angled triangle, angle θ = <strong>${angle}°</strong> and the <strong>opposite</strong> side = <strong>${opp}</strong>.</p>
                <p>Find the <strong>hypotenuse</strong>. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">sin θ = Opposite / Hypotenuse (SOH)</p>
                <p class="step">Hypotenuse = Opposite / sin ${angle}°</p>
                <p class="step">= ${opp} / ${U.round(Math.sin(thetaR), 4)}</p>
                <p class="step">= <span class="val">${answer}</span></p>
            `;
        } else {
            // find angle given two sides
            const opp = this._ri(5, 25);
            const adj = this._ri(5, 25);
            const ang = U.deg(Math.atan(opp / adj));
            answer = U.round(ang, 1);
            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>In a right-angled triangle, the <strong>opposite</strong> side = <strong>${opp}</strong> and the <strong>adjacent</strong> side = <strong>${adj}</strong>.</p>
                <p>Find <strong>angle θ</strong> in degrees. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">tan θ = Opposite / Adjacent = ${opp} / ${adj} = ${U.round(opp/adj, 4)}</p>
                <p class="step">θ = tan⁻¹(${U.round(opp/adj, 4)})</p>
                <p class="step">θ = <span class="val">${answer}°</span></p>
            `;
        }

        return { html, answer, solution };
    },

    // ══════════════════════════════════════════════
    // SINE RULE PROBLEMS
    // ══════════════════════════════════════════════
    _genSineRule(diff) {
        const cls = this._labelClass('sinerule');
        const name = this._labelName('sinerule');

        // generate a valid triangle
        let angA = this._ri(30, 80);
        let angB = this._ri(30, 140 - angA);
        let angC = 180 - angA - angB;
        if (angC < 10) { angC = 20; angB = 180 - angA - angC; }

        const aR = U.rad(angA), bR = U.rad(angB), cR = U.rad(angC);

        // side a from sine rule given arbitrary scale
        const baseA = (diff === 'easy') ? this._ri(8, 20) : U.round(this._ri(8, 40) + Math.random(), 1);
        const ratio = baseA / Math.sin(aR);
        const sideB = ratio * Math.sin(bR);
        const sideC = ratio * Math.sin(cR);

        // decide what to find
        const findSide = Math.random() > 0.4;

        let answer, html, solution;

        if (findSide) {
            // given side a, angle A, angle B → find side b
            answer = U.round(sideB, 1);
            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>In triangle ABC:</p>
                <ul style="list-style:disc inside;margin:8px 0;">
                    <li>∠A = <strong>${angA}°</strong></li>
                    <li>∠B = <strong>${angB}°</strong></li>
                    <li>Side a (opposite ∠A) = <strong>${baseA}</strong></li>
                </ul>
                <p>Find <strong>side b</strong> (opposite ∠B). (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">By Sine Rule: a/sin A = b/sin B</p>
                <p class="step">${baseA}/sin ${angA}° = b/sin ${angB}°</p>
                <p class="step">b = ${baseA} × sin ${angB}° / sin ${angA}°</p>
                <p class="step">b = ${baseA} × ${U.round(Math.sin(bR),4)} / ${U.round(Math.sin(aR),4)}</p>
                <p class="step">b = <span class="val">${answer}</span></p>
            `;
        } else {
            // given side a, side b, angle A → find angle B
            const bGiven = U.round(sideB, 1);
            answer = U.round(angB, 1);
            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>In triangle ABC:</p>
                <ul style="list-style:disc inside;margin:8px 0;">
                    <li>∠A = <strong>${angA}°</strong></li>
                    <li>Side a = <strong>${baseA}</strong></li>
                    <li>Side b = <strong>${bGiven}</strong></li>
                </ul>
                <p>Find <strong>∠B</strong> in degrees. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">By Sine Rule: sin B / b = sin A / a</p>
                <p class="step">sin B = b × sin A / a</p>
                <p class="step">sin B = ${bGiven} × sin ${angA}° / ${baseA}</p>
                <p class="step">sin B = ${bGiven} × ${U.round(Math.sin(aR),4)} / ${baseA}</p>
                <p class="step">sin B = ${U.round(bGiven * Math.sin(aR) / baseA, 4)}</p>
                <p class="step">B = sin⁻¹(${U.round(bGiven * Math.sin(aR) / baseA, 4)})</p>
                <p class="step">B = <span class="val">${answer}°</span></p>
            `;
        }

        return { html, answer, solution };
    },

    // ══════════════════════════════════════════════
    // COSINE RULE PROBLEMS
    // ══════════════════════════════════════════════
    _genCosineRule(diff) {
        const cls = this._labelClass('cosinerule');
        const name = this._labelName('cosinerule');

        const findSide = Math.random() > 0.4;

        let answer, html, solution;

        if (findSide) {
            // SAS: given b, c, angle A → find a
            const b = (diff === 'easy') ? this._ri(5, 15) : U.round(this._ri(8, 30) + Math.random(), 1);
            const c = (diff === 'easy') ? this._ri(5, 15) : U.round(this._ri(8, 30) + Math.random(), 1);
            const A = this._ri(25, 130);
            const aR = U.rad(A);
            const aSq = b * b + c * c - 2 * b * c * Math.cos(aR);
            const a = Math.sqrt(Math.abs(aSq));
            answer = U.round(a, 1);

            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>In triangle ABC:</p>
                <ul style="list-style:disc inside;margin:8px 0;">
                    <li>b = <strong>${b}</strong>, c = <strong>${c}</strong></li>
                    <li>Included ∠A = <strong>${A}°</strong></li>
                </ul>
                <p>Find <strong>side a</strong>. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">Cosine Rule: a² = b² + c² − 2bc cos A</p>
                <p class="step">a² = ${b}² + ${c}² − 2(${b})(${c}) cos ${A}°</p>
                <p class="step">a² = ${U.round(b*b,2)} + ${U.round(c*c,2)} − ${U.round(2*b*c,2)} × ${U.round(Math.cos(aR),4)}</p>
                <p class="step">a² = ${U.round(b*b+c*c,2)} − ${U.round(2*b*c*Math.cos(aR),2)}</p>
                <p class="step">a² = ${U.round(aSq,2)}</p>
                <p class="step">a = <span class="val">${answer}</span></p>
            `;
        } else {
            // SSS: given a, b, c → find angle A
            let a = this._ri(8, 25);
            let b = this._ri(8, 25);
            let c = this._ri(Math.abs(a - b) + 2, a + b - 2);
            // ensure valid triangle
            if (a + b <= c) c = a + b - 2;
            if (c < 2) c = 5;

            const cosA = (b * b + c * c - a * a) / (2 * b * c);
            const cosAClamped = U.clamp(cosA, -1, 1);
            const A = U.deg(Math.acos(cosAClamped));
            answer = U.round(A, 1);

            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>In triangle ABC:</p>
                <ul style="list-style:disc inside;margin:8px 0;">
                    <li>a = <strong>${a}</strong>, b = <strong>${b}</strong>, c = <strong>${c}</strong></li>
                </ul>
                <p>Find <strong>∠A</strong> (opposite side a) in degrees. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">Cosine Rule rearranged: cos A = (b² + c² − a²) / (2bc)</p>
                <p class="step">cos A = (${b}² + ${c}² − ${a}²) / (2 × ${b} × ${c})</p>
                <p class="step">cos A = (${b*b} + ${c*c} − ${a*a}) / ${2*b*c}</p>
                <p class="step">cos A = ${U.round(b*b+c*c-a*a,2)} / ${2*b*c}</p>
                <p class="step">cos A = ${U.round(cosAClamped, 4)}</p>
                <p class="step">A = cos⁻¹(${U.round(cosAClamped, 4)}) = <span class="val">${answer}°</span></p>
            `;
        }

        return { html, answer, solution };
    },

    // ══════════════════════════════════════════════
    // AREA OF TRIANGLE PROBLEMS
    // ══════════════════════════════════════════════
    _genArea(diff) {
        const cls = this._labelClass('area');
        const name = this._labelName('area');

        const a = (diff === 'easy') ? this._ri(5, 15) : U.round(this._ri(5, 30) + Math.random(), 1);
        const b = (diff === 'easy') ? this._ri(5, 15) : U.round(this._ri(5, 30) + Math.random(), 1);
        const C = this._ri(20, 150);
        const cR = U.rad(C);
        const area = 0.5 * a * b * Math.sin(cR);
        const answer = U.round(area, 1);

        const html = `
            <span class="q-label ${cls}">${name}</span>
            <p>In triangle with two sides <strong>${a}</strong> and <strong>${b}</strong>,
            and the included angle = <strong>${C}°</strong>.</p>
            <p>Find the <strong>area</strong> of the triangle. (1 d.p.)</p>
        `;

        const solution = `
            <h4>📝 Solution</h4>
            <p class="step">Area = ½ × a × b × sin C</p>
            <p class="step">= ½ × ${a} × ${b} × sin ${C}°</p>
            <p class="step">= ½ × ${a} × ${b} × ${U.round(Math.sin(cR), 4)}</p>
            <p class="step">= <span class="val">${answer}</span> sq units</p>
        `;

        return { html, answer, solution };
    },

    // ══════════════════════════════════════════════
    // ELEVATION / DEPRESSION PROBLEMS
    // ══════════════════════════════════════════════
    _genElevation(diff) {
        const cls = this._labelClass('elevation');
        const name = this._labelName('elevation');

        const isElev = Math.random() > 0.5;
        const angle = this._ri(15, 70);
        const thetaR = U.rad(angle);

        // type 0: find height, type 1: find distance
        const type = Math.random() > 0.5 ? 0 : 1;

        let answer, html, solution;

        if (type === 0) {
            // given distance, find height
            const dist = (diff === 'easy') ? this._ri(10, 50) : this._ri(20, 200);
            const height = dist * Math.tan(thetaR);
            answer = U.round(height, 1);

            const word = isElev ? 'elevation' : 'depression';
            const scenario = isElev
                ? `A person stands <strong>${dist} m</strong> from the base of a tower. The angle of elevation to the top is <strong>${angle}°</strong>.`
                : `From the top of a cliff, the angle of depression to a boat is <strong>${angle}°</strong>. The horizontal distance to the boat is <strong>${dist} m</strong>.`;

            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>${scenario}</p>
                <p>Find the <strong>height</strong>. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">tan θ = Opposite / Adjacent = Height / Distance</p>
                <p class="step">Height = Distance × tan ${angle}°</p>
                <p class="step">= ${dist} × ${U.round(Math.tan(thetaR), 4)}</p>
                <p class="step">= <span class="val">${answer} m</span></p>
            `;
        } else {
            // given height, find distance
            const height = (diff === 'easy') ? this._ri(10, 50) : this._ri(20, 150);
            const dist = height / Math.tan(thetaR);
            answer = U.round(dist, 1);

            const word = isElev ? 'elevation' : 'depression';
            const scenario = isElev
                ? `A building is <strong>${height} m</strong> tall. The angle of elevation from a point on the ground is <strong>${angle}°</strong>.`
                : `A lighthouse is <strong>${height} m</strong> above sea level. The angle of depression to a ship is <strong>${angle}°</strong>.`;

            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>${scenario}</p>
                <p>Find the <strong>horizontal distance</strong> from the base. (1 d.p.)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">tan θ = Height / Distance</p>
                <p class="step">Distance = Height / tan ${angle}°</p>
                <p class="step">= ${height} / ${U.round(Math.tan(thetaR), 4)}</p>
                <p class="step">= <span class="val">${answer} m</span></p>
            `;
        }

        return { html, answer, solution };
    },

    // ══════════════════════════════════════════════
    // DIAGRAM DRAWING FOR PRACTICE
    // ══════════════════════════════════════════════
    _drawRightTriangle(ctx, w, h, a, b, showHyp) {
        const margin = 40;
        const maxW = w - margin * 2;
        const maxH = h - margin * 2;
        const scale = Math.min(maxW * 0.7 / b, maxH * 0.8 / a, 15);

        const cx = margin + 30;
        const cy = h - margin - 10;
        const ax = cx;
        const ay = cy - a * scale;
        const bx = cx + b * scale;
        const by = cy;

        // fill
        ctx.beginPath();
        ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(cx, cy); ctx.closePath();
        ctx.fillStyle = 'rgba(79,195,247,0.08)';
        ctx.fill();
        ctx.strokeStyle = '#4FC3F7';
        ctx.lineWidth = 2;
        ctx.stroke();

        // right angle
        const sq = 12;
        ctx.beginPath();
        ctx.moveTo(cx, cy - sq); ctx.lineTo(cx + sq, cy - sq); ctx.lineTo(cx + sq, cy);
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // labels
        ctx.font = '700 13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';

        ctx.fillStyle = '#FF7043';
        ctx.fillText('a = ' + a, cx - 22, (ay + cy) / 2);

        ctx.fillStyle = '#66BB6A';
        ctx.fillText('b = ' + b, (cx + bx) / 2, cy + 20);

        if (showHyp) {
            ctx.fillStyle = '#AB47BC';
            ctx.fillText('c = ?', (ax + bx) / 2 + 10, (ay + by) / 2 - 10);
        } else {
            ctx.fillStyle = '#AB47BC';
            const c = U.round(Math.sqrt(a * a + b * b), 1);
            ctx.fillText('c = ' + c, (ax + bx) / 2 + 10, (ay + by) / 2 - 10);

            ctx.fillStyle = '#66BB6A';
            ctx.fillText('b = ?', (cx + bx) / 2, cy + 20);
        }
    }
};

MODULES.push(() => PRACTICE.init());

/* =============================================================
   TrigMaster — app.js  (Part 9: Beyond O-Level + App Boot)
   ============================================================= */

// ══════════════════════════════════════════════════════════
//  UNIT CIRCLE
// ══════════════════════════════════════════════════════════

const UNITCIRCLE = {
    ch: null,
    angle: 45,
    dragging: false,

    init() {
        this.ch = new CanvasHelper('unitcircle-canvas', 420);
        if (!this.ch.canvas) return;

        const slider = document.getElementById('uc-angle');
        if (slider) {
            slider.addEventListener('input', () => {
                this.angle = parseInt(slider.value);
                document.getElementById('uc-angle-val').textContent = this.angle;
                this._highlightQuadrant();
                this.draw();
            });
        }

        // drag on canvas
        const getAngle = (e) => {
            const r = this.ch.canvas.getBoundingClientRect();
            const t = e.touches ? e.touches[0] : e;
            const mx = t.clientX - r.left;
            const my = t.clientY - r.top;
            const cx = this.ch.w / 2;
            const cy = this.ch.h / 2;
            let a = U.deg(Math.atan2(-(my - cy), mx - cx));
            if (a < 0) a += 360;
            return Math.round(a);
        };

        this.ch.canvas.addEventListener('mousedown', (e) => { this.dragging = true; this._setAngle(getAngle(e), slider); });
        this.ch.canvas.addEventListener('mousemove', (e) => { if (this.dragging) this._setAngle(getAngle(e), slider); });
        window.addEventListener('mouseup', () => { this.dragging = false; });
        this.ch.canvas.addEventListener('touchstart', (e) => { this.dragging = true; this._setAngle(getAngle(e), slider); e.preventDefault(); }, { passive: false });
        this.ch.canvas.addEventListener('touchmove', (e) => { if (this.dragging) { this._setAngle(getAngle(e), slider); e.preventDefault(); } }, { passive: false });
        window.addEventListener('touchend', () => { this.dragging = false; });

        this.ch.onResize = () => this.draw();
        this._highlightQuadrant();
        this.draw();
    },

    _setAngle(a, slider) {
        this.angle = U.clamp(a, 0, 360);
        if (slider) slider.value = this.angle;
        document.getElementById('uc-angle-val').textContent = this.angle;
        this._highlightQuadrant();
        this.draw();
    },

    _highlightQuadrant() {
        const q = this.angle <= 90 ? 1 : this.angle <= 180 ? 2 : this.angle <= 270 ? 3 : 4;
        document.querySelectorAll('.qcell').forEach(el => el.style.outline = 'none');
        const cls = '.q' + q;
        const el = document.querySelector(cls);
        if (el) el.style.outline = '2px solid #FFD54F';
    },

    draw() {
        const ch = this.ch;
        ch.clear();
        const w = ch.w, h = ch.h;
        const cx = w / 2, cy = h / 2;
        const R = Math.min(w, h) * 0.35;

        const theta = U.rad(this.angle);
        const px = cx + R * Math.cos(theta);
        const py = cy - R * Math.sin(theta);

        const sinV = Math.sin(theta);
        const cosV = Math.cos(theta);
        const tanV = Math.tan(theta);

        // ── Grid ──
        ch.line(cx - R - 30, cy, cx + R + 30, cy, '#333', 1);
        ch.line(cx, cy - R - 30, cx, cy + R + 30, '#333', 1);

        // axis labels
        ch.text('0°', cx + R + 18, cy + 14, '#555', 11);
        ch.text('90°', cx + 8, cy - R - 16, '#555', 11);
        ch.text('180°', cx - R - 26, cy + 14, '#555', 11);
        ch.text('270°', cx + 8, cy + R + 20, '#555', 11);

        // tick marks at 1 and -1
        ch.line(cx + R, cy - 4, cx + R, cy + 4, '#555', 1);
        ch.text('1', cx + R + 4, cy - 10, '#555', 10);
        ch.line(cx - R, cy - 4, cx - R, cy + 4, '#555', 1);
        ch.text('-1', cx - R - 6, cy - 10, '#555', 10);
        ch.line(cx - 4, cy - R, cx + 4, cy - R, '#555', 1);
        ch.text('1', cx + 10, cy - R + 2, '#555', 10);
        ch.line(cx - 4, cy + R, cx + 4, cy + R, '#555', 1);
        ch.text('-1', cx + 10, cy + R + 2, '#555', 10);

        // ── Circle ──
        ch.circle(cx, cy, R, null, '#4FC3F7', 2);

        // ── Quadrant shading ──
        const q = this.angle <= 90 ? 1 : this.angle <= 180 ? 2 : this.angle <= 270 ? 3 : 4;
        const qColors = { 1: 'rgba(102,187,106,0.06)', 2: 'rgba(255,112,67,0.06)', 3: 'rgba(171,71,188,0.06)', 4: 'rgba(79,195,247,0.06)' };
        const qStart = { 1: 0, 2: Math.PI / 2, 3: Math.PI, 4: Math.PI * 1.5 };
        ch.ctx.beginPath();
        ch.ctx.moveTo(cx, cy);
        ch.ctx.arc(cx, cy, R, -qStart[q] - Math.PI / 2, -qStart[q], true);
        ch.ctx.closePath();
        ch.ctx.fillStyle = qColors[q];
        ch.ctx.fill();

        // ── Radius line ──
        ch.line(cx, cy, px, py, '#FFD54F', 2.5);

        // ── Cos projection (horizontal, on x-axis) ──
        ch.line(cx, cy, px, cy, '#66BB6A', 3);
        ch.text('cos', (cx + px) / 2, cy + 16, '#66BB6A', 11, 'center', true);

        // ── Sin projection (vertical, from point to x-axis) ──
        ch.dashedLine(px, cy, px, py, '#FF7043', 2, [4, 3]);
        ch.line(cx, cy, cx, py, '#FF7043', 3);
        const sinLabelX = cx - 18;
        ch.text('sin', sinLabelX, (cy + py) / 2, '#FF7043', 11, 'center', true);

        // ── Tan line (tangent at (1,0) to radius extension) ──
        if (Math.abs(cosV) > 0.01) {
            const tanLen = R * tanV;
            const tanClamp = U.clamp(tanLen, -R * 2.5, R * 2.5);
            const tanX = cx + R;
            const tanY = cy - tanClamp;
            ch.dashedLine(cx, cy, tanX, tanY, '#AB47BC', 1.5, [5, 4]);
            ch.line(tanX, cy, tanX, tanY, '#AB47BC', 3);
            if (Math.abs(tanClamp) < R * 2.4) {
                ch.text('tan', tanX + 16, (cy + tanY) / 2, '#AB47BC', 11, 'center', true);
            }
        }

        // ── Angle arc ──
        ch.arc(cx, cy, 30, 0, -theta, true, '#FFD54F', 2);
        const arcMid = theta / 2;
        ch.mathText(this.angle + '°', cx + Math.cos(arcMid) * 45, cy - Math.sin(arcMid) * 45, '#FFD54F', 13);

        // ── Point on circle ──
        ch.circle(px, py, 7, '#FFD54F', '#fff', 1.5);

        // ── Coordinate label ──
        const coordStr = `(${U.round(cosV, 3)}, ${U.round(sinV, 3)})`;
        const labelOffX = (px > cx) ? 16 : -16;
        const labelOffY = (py < cy) ? -18 : 18;
        const labelAlign = (px > cx) ? 'left' : 'right';
        ch.text(coordStr, px + labelOffX, py + labelOffY, '#fff', 12, labelAlign, true);

        // ── Update info ──
        this._updateInfo(sinV, cosV, tanV);
    },

    _updateInfo(sinV, cosV, tanV) {
        const el = document.getElementById('uc-info');
        if (!el) return;

        const q = this.angle <= 90 ? 'I' : this.angle <= 180 ? 'II' : this.angle <= 270 ? 'III' : 'IV';
        const tanStr = Math.abs(Math.cos(U.rad(this.angle))) < 0.01 ? 'undefined' : U.round(tanV, 4);

        el.innerHTML = `
            <span class="lbl">θ</span> <span class="eq">=</span> <span class="val">${this.angle}°</span>
            &nbsp;<span class="lbl">(${U.round(U.rad(this.angle), 3)} rad)</span><br>
            <span class="lbl">Quadrant</span> <span class="eq">=</span> <span class="val">${q}</span><br>
            <br>
            <span class="lbl">sin θ</span> <span class="eq">=</span>
            <span class="val-a">${U.round(sinV, 4)}</span>
            <span style="color:${sinV >= 0 ? '#66BB6A' : '#FF7043'}">${sinV >= 0 ? ' +' : ' −'}</span><br>
            <span class="lbl">cos θ</span> <span class="eq">=</span>
            <span class="val-b">${U.round(cosV, 4)}</span>
            <span style="color:${cosV >= 0 ? '#66BB6A' : '#FF7043'}">${cosV >= 0 ? ' +' : ' −'}</span><br>
            <span class="lbl">tan θ</span> <span class="eq">=</span>
            <span class="val-c">${tanStr}</span><br>
            <br>
            <span class="lbl">sin²+cos²</span> <span class="eq">=</span>
            <span class="val">${U.round(sinV * sinV + cosV * cosV, 4)}</span> <span class="lbl">= 1 ✓</span>
        `;
    }
};

MODULES.push(() => UNITCIRCLE.init());


// ══════════════════════════════════════════════════════════
//  TRIG GRAPHS
// ══════════════════════════════════════════════════════════

const TRIGOGRAPHS = {
    ch: null,

    init() {
        this.ch = new CanvasHelper('trigographs-canvas', 340);
        if (!this.ch.canvas) return;

        const ids = ['g-sin', 'g-cos', 'g-tan', 'g-a', 'g-b', 'g-c', 'g-d'];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener(el.type === 'checkbox' ? 'change' : 'input', () => {
                this._updateLabels();
                this.draw();
            });
        });

        this.ch.onResize = () => this.draw();
        this._updateLabels();
        this.draw();
    },

    _val(id) {
        const el = document.getElementById(id);
        if (!el) return 0;
        return el.type === 'checkbox' ? el.checked : parseFloat(el.value);
    },

    _updateLabels() {
        const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        setTxt('g-a-val', this._val('g-a').toFixed(1));
        setTxt('g-b-val', this._val('g-b').toFixed(1));
        setTxt('g-c-val', Math.round(this._val('g-c')));
        setTxt('g-d-val', this._val('g-d').toFixed(1));
    },

    draw() {
        const ch = this.ch;
        ch.clear();
        const w = ch.w, h = ch.h;

        const showSin = this._val('g-sin');
        const showCos = this._val('g-cos');
        const showTan = this._val('g-tan');
        const amp = this._val('g-a');
        const freq = this._val('g-b');
        const phase = U.rad(this._val('g-c'));
        const vert = this._val('g-d');

        const margin = { l: 45, r: 20, t: 25, b: 30 };
        const gw = w - margin.l - margin.r;
        const gh = h - margin.t - margin.b;
        const cx = margin.l;
        const cy = margin.t + gh / 2;

        // scale: x = 0..720°, y = -3..3
        const xRange = 720;
        const yRange = 3.5;
        const xScale = gw / xRange;
        const yScale = gh / (yRange * 2);

        const toX = (deg) => cx + deg * xScale;
        const toY = (val) => cy - val * yScale;

        // ── Grid ──
        ch.ctx.strokeStyle = '#222';
        ch.ctx.lineWidth = 0.5;
        for (let deg = 0; deg <= xRange; deg += 90) {
            const x = toX(deg);
            ch.line(x, margin.t, x, h - margin.b, '#222', 0.5);
            ch.text(deg + '°', x, h - margin.b + 14, '#555', 10);
        }
        for (let yv = -3; yv <= 3; yv++) {
            const y = toY(yv);
            ch.line(cx, y, cx + gw, y, yv === 0 ? '#444' : '#1a1a2a', yv === 0 ? 1 : 0.5);
            if (yv !== 0) ch.text(yv.toString(), cx - 14, y, '#555', 10);
        }

        // axes
        ch.line(cx, margin.t, cx, h - margin.b, '#555', 1.5);
        ch.line(cx, toY(0), cx + gw, toY(0), '#555', 1.5);
        ch.text('0', cx - 12, toY(0), '#555', 10);

        // ── Plot functions ──
        if (showSin) this._plotFunc(ch, (deg) => amp * Math.sin(freq * U.rad(deg) + phase) + vert, xRange, toX, toY, '#FF7043', yRange);
        if (showCos) this._plotFunc(ch, (deg) => amp * Math.cos(freq * U.rad(deg) + phase) + vert, xRange, toX, toY, '#4FC3F7', yRange);
        if (showTan) this._plotTan(ch, (deg) => amp * Math.tan(freq * U.rad(deg) + phase) + vert, xRange, toX, toY, '#66BB6A', yRange);

        // ── Legend ──
        let ly = margin.t + 12;
        if (showSin) { ch.line(w - 100, ly, w - 70, ly, '#FF7043', 2); ch.text('sin', w - 55, ly, '#FF7043', 11, 'left', true); ly += 18; }
        if (showCos) { ch.line(w - 100, ly, w - 70, ly, '#4FC3F7', 2); ch.text('cos', w - 55, ly, '#4FC3F7', 11, 'left', true); ly += 18; }
        if (showTan) { ch.line(w - 100, ly, w - 70, ly, '#66BB6A', 2); ch.text('tan', w - 55, ly, '#66BB6A', 11, 'left', true); }
    },

    _plotFunc(ch, fn, xRange, toX, toY, color, yRange) {
        ch.ctx.beginPath();
        let started = false;
        for (let deg = 0; deg <= xRange; deg += 1) {
            const v = fn(deg);
            if (Math.abs(v) > yRange) { started = false; continue; }
            const x = toX(deg), y = toY(v);
            if (!started) { ch.ctx.moveTo(x, y); started = true; }
            else ch.ctx.lineTo(x, y);
        }
        ch.ctx.strokeStyle = color;
        ch.ctx.lineWidth = 2.5;
        ch.ctx.stroke();
    },

    _plotTan(ch, fn, xRange, toX, toY, color, yRange) {
        // tan has asymptotes — break the path at discontinuities
        ch.ctx.strokeStyle = color;
        ch.ctx.lineWidth = 2;
        let prevV = fn(0);
        let started = false;

        for (let deg = 0; deg <= xRange; deg += 0.5) {
            const v = fn(deg);
            const x = toX(deg), y = toY(v);

            // detect discontinuity
            if (Math.abs(v - prevV) > 5 || Math.abs(v) > yRange) {
                if (started) ch.ctx.stroke();
                ch.ctx.beginPath();
                started = false;
                prevV = v;
                continue;
            }

            if (!started) { ch.ctx.beginPath(); ch.ctx.moveTo(x, y); started = true; }
            else ch.ctx.lineTo(x, y);

            prevV = v;
        }
        if (started) ch.ctx.stroke();
    }
};

MODULES.push(() => TRIGOGRAPHS.init());


// ══════════════════════════════════════════════════════════
//  IDENTITIES
// ══════════════════════════════════════════════════════════

const IDENTITIES = {
    angle: 45,

    init() {
        const slider = document.getElementById('id-angle');
        if (slider) {
            slider.addEventListener('input', () => {
                this.angle = parseInt(slider.value);
                document.getElementById('id-angle-val').textContent = this.angle;
                this.drawAll();
            });
        }
        this.drawAll();
    },

    drawAll() {
        this.drawPyth();
        this.drawTan();
        this.drawComp();
        this.drawSupp();
    },

    // ── sin²θ + cos²θ = 1 ──
    drawPyth() {
        const canvas = document.getElementById('id-pyth-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const theta = U.rad(this.angle);
        const s = Math.sin(theta);
        const c = Math.cos(theta);
        const s2 = s * s, c2 = c * c;

        const barW = 50;
        const maxH = h - 50;
        const baseY = h - 20;

        // sin² bar
        const sh = s2 * maxH;
        ctx.fillStyle = 'rgba(255,112,67,0.35)';
        ctx.fillRect(50, baseY - sh, barW, sh);
        ctx.strokeStyle = '#FF7043';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(50, baseY - sh, barW, sh);

        // cos² bar stacked on top
        const ch2 = c2 * maxH;
        ctx.fillStyle = 'rgba(102,187,106,0.35)';
        ctx.fillRect(50, baseY - sh - ch2, barW, ch2);
        ctx.strokeStyle = '#66BB6A';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(50, baseY - sh - ch2, barW, ch2);

        // = 1 reference
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(30, baseY - maxH);
        ctx.lineTo(130, baseY - maxH);
        ctx.strokeStyle = '#888';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.setLineDash([]);

        // labels
        ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FF7043';
        ctx.fillText('sin²', 75, baseY - sh / 2 + 4);
        ctx.fillStyle = '#66BB6A';
        ctx.fillText('cos²', 75, baseY - sh - ch2 / 2 + 4);
        ctx.fillStyle = '#888';
        ctx.fillText('= 1', 120, baseY - maxH - 6);

        // result bar (combined = 1)
        const totalH = (s2 + c2) * maxH;
        ctx.fillStyle = 'rgba(255,213,79,0.15)';
        ctx.fillRect(150, baseY - totalH, barW, totalH);
        ctx.strokeStyle = '#FFD54F';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(150, baseY - totalH, barW, totalH);
        ctx.fillStyle = '#FFD54F';
        ctx.fillText('sum', 175, baseY - totalH / 2 + 4);

        const el = document.getElementById('id-pyth-val');
        if (el) el.textContent = `${U.round(s2,4)} + ${U.round(c2,4)} = ${U.round(s2+c2,4)}`;
    },

    // ── tan θ = sin θ / cos θ ──
    drawTan() {
        const canvas = document.getElementById('id-tan-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const theta = U.rad(this.angle);
        const s = Math.sin(theta);
        const c = Math.cos(theta);
        const t = c !== 0 ? s / c : NaN;

        const barW = 40;
        const maxH = h - 60;
        const baseY = h - 25;
        const scale = maxH / 2;

        // sin bar
        const sinH = Math.abs(s) * scale;
        ctx.fillStyle = 'rgba(255,112,67,0.35)';
        ctx.fillRect(35, baseY - sinH, barW, sinH);
        ctx.strokeStyle = '#FF7043'; ctx.lineWidth = 1.5;
        ctx.strokeRect(35, baseY - sinH, barW, sinH);

        // cos bar
        const cosH = Math.abs(c) * scale;
        ctx.fillStyle = 'rgba(102,187,106,0.35)';
        ctx.fillRect(95, baseY - cosH, barW, cosH);
        ctx.strokeStyle = '#66BB6A'; ctx.lineWidth = 1.5;
        ctx.strokeRect(95, baseY - cosH, barW, cosH);

        // tan bar
        const tanH = Math.min(Math.abs(isFinite(t) ? t : 0), 2) * scale / 2;
        ctx.fillStyle = 'rgba(171,71,188,0.35)';
        ctx.fillRect(170, baseY - tanH, barW, tanH);
        ctx.strokeStyle = '#AB47BC'; ctx.lineWidth = 1.5;
        ctx.strokeRect(170, baseY - tanH, barW, tanH);

        // labels
        ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FF7043'; ctx.fillText('sin', 55, baseY + 14);
        ctx.fillStyle = '#66BB6A'; ctx.fillText('cos', 115, baseY + 14);
        ctx.fillStyle = '#AB47BC'; ctx.fillText('tan', 190, baseY + 14);

        // division sign
        ctx.fillStyle = '#FFD54F';
        ctx.font = '700 18px serif';
        ctx.fillText('÷', 78, baseY - Math.max(sinH, cosH) / 2);
        ctx.fillText('=', 152, baseY - Math.max(sinH, cosH) / 2);

        const el = document.getElementById('id-tan-val');
        if (el) {
            const tanStr = isFinite(t) ? U.round(t, 4) : 'undefined';
            el.textContent = `${U.round(s,4)} / ${U.round(c,4)} = ${tanStr}`;
        }
    },

    // ── sin θ = cos(90° − θ) ──
    drawComp() {
        const canvas = document.getElementById('id-comp-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const theta = this.angle;
        const comp = 90 - theta;
        const sinT = Math.sin(U.rad(theta));
        const cosComp = Math.cos(U.rad(comp));

        const barW = 50;
        const maxH = h - 55;
        const baseY = h - 25;

        // sin θ bar
        const h1 = Math.abs(sinT) * maxH;
        ctx.fillStyle = 'rgba(255,112,67,0.35)';
        ctx.fillRect(50, baseY - h1, barW, h1);
        ctx.strokeStyle = '#FF7043'; ctx.lineWidth = 1.5;
        ctx.strokeRect(50, baseY - h1, barW, h1);

        // cos(90-θ) bar
        const h2 = Math.abs(cosComp) * maxH;
        ctx.fillStyle = 'rgba(79,195,247,0.35)';
        ctx.fillRect(150, baseY - h2, barW, h2);
        ctx.strokeStyle = '#4FC3F7'; ctx.lineWidth = 1.5;
        ctx.strokeRect(150, baseY - h2, barW, h2);

        // labels
        ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FF7043'; ctx.fillText(`sin ${theta}°`, 75, baseY + 14);
        ctx.fillStyle = '#4FC3F7'; ctx.fillText(`cos ${comp}°`, 175, baseY + 14);

        // equals
        ctx.fillStyle = '#FFD54F';
        ctx.font = '700 20px serif';
        ctx.fillText('=', 125, baseY - Math.max(h1, h2) / 2);

        const el = document.getElementById('id-comp-val');
        if (el) el.textContent = `sin ${theta}° = ${U.round(sinT,4)}   cos ${comp}° = ${U.round(cosComp,4)}`;
    },

    // ── sin θ = sin(180° − θ) ──
    drawSupp() {
        const canvas = document.getElementById('id-supp-canvas');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const w = canvas.width, h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const theta = this.angle;
        const supp = 180 - theta;
        const sinT = Math.sin(U.rad(theta));
        const sinS = Math.sin(U.rad(supp));

        const barW = 50;
        const maxH = h - 55;
        const baseY = h - 25;

        // sin θ bar
        const h1 = Math.abs(sinT) * maxH;
        ctx.fillStyle = 'rgba(255,112,67,0.35)';
        ctx.fillRect(50, baseY - h1, barW, h1);
        ctx.strokeStyle = '#FF7043'; ctx.lineWidth = 1.5;
        ctx.strokeRect(50, baseY - h1, barW, h1);

        // sin(180-θ) bar
        const h2 = Math.abs(sinS) * maxH;
        ctx.fillStyle = 'rgba(102,187,106,0.35)';
        ctx.fillRect(150, baseY - h2, barW, h2);
        ctx.strokeStyle = '#66BB6A'; ctx.lineWidth = 1.5;
        ctx.strokeRect(150, baseY - h2, barW, h2);

        // labels
        ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FF7043'; ctx.fillText(`sin ${theta}°`, 75, baseY + 14);
        ctx.fillStyle = '#66BB6A'; ctx.fillText(`sin ${supp}°`, 175, baseY + 14);

        // equals
        ctx.fillStyle = '#FFD54F';
        ctx.font = '700 20px serif';
        ctx.fillText('=', 125, baseY - Math.max(h1, h2) / 2);

        const el = document.getElementById('id-supp-val');
        if (el) el.textContent = `sin ${theta}° = ${U.round(sinT,4)}   sin ${supp}° = ${U.round(sinS,4)}`;
    }
};

MODULES.push(() => IDENTITIES.init());


/* =============================================================
   TrigMaster — BEARINGS MODULE (Part 1 of 2: Core + Free/Set)
   ============================================================= */

const BEARINGS = {
    ch: null,
    drag: null,
    mode: 'free', // 'free' | 'set' | 'triangle'

    // free-drag points
    pts: [
        { x: 200, y: 280, color: '#FF7043', label: 'A' },
        { x: 350, y: 120, color: '#66BB6A', label: 'B' }
    ],

    init() {
        this.ch = new CanvasHelper('bearings-canvas', 420);
        if (!this.ch.canvas) return;

        this.drag = new DragHandler(this.ch.canvas, this.pts, 14, () => {
            if (this.mode === 'free') this.draw();
        });

        // mode buttons
        document.querySelectorAll('.bearing-mode-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.bearing-mode-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.mode = btn.dataset.bm;
                this._showModeControls();
                this.draw();
            });
        });

        // set-bearing sliders
        this._bindSlider('bearing-input-slider', 'bearing-input-val', (v) => this._pad3(v));
        this._bindSlider('bearing-dist-slider', 'bearing-dist-val');

        // triangle sliders
        this._bindSlider('bearing-ab-slider', 'bearing-ab-val', (v) => this._pad3(v));
        this._bindSlider('bearing-ac-slider', 'bearing-ac-val', (v) => this._pad3(v));
        this._bindSlider('bearing-abdist-slider', 'bearing-abdist-val');
        this._bindSlider('bearing-acdist-slider', 'bearing-acdist-val');

        document.getElementById('bearing-reset')?.addEventListener('click', () => this.reset());

        this.ch.onResize = () => this.draw();
        this.reset();
    },

    _bindSlider(sliderId, labelId, fmt) {
        const sl = document.getElementById(sliderId);
        if (!sl) return;
        sl.addEventListener('input', () => {
            const v = parseInt(sl.value);
            const el = document.getElementById(labelId);
            if (el) el.textContent = fmt ? fmt(v) : v;
            this.draw();
        });
    },

    _pad3(n) {
        return String(n).padStart(3, '0');
    },

    _showModeControls() {
        const ids = ['bearing-free-controls', 'bearing-set-controls', 'bearing-tri-controls'];
        ids.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });
        const map = { free: 'bearing-free-controls', set: 'bearing-set-controls', triangle: 'bearing-tri-controls' };
        const el = document.getElementById(map[this.mode]);
        if (el) el.style.display = 'block';
    },

    reset() {
        const w = this.ch.w, h = this.ch.h;
        this.pts[0].x = w * 0.3;  this.pts[0].y = h * 0.65;
        this.pts[1].x = w * 0.65; this.pts[1].y = h * 0.25;
        this.draw();
    },

    draw() {
        switch (this.mode) {
            case 'free':     this._drawFree(); break;
            case 'set':      this._drawSet(); break;
            case 'triangle': this._drawTriangle(); break;
        }
    },

    // ── BEARING MATH HELPERS ──

    // bearing from point A to point B (screen coords, y-down)
    _bearingFromTo(ax, ay, bx, by) {
        const dx = bx - ax;
        const dy = ay - by; // invert y because screen y goes down
        let angle = U.deg(Math.atan2(dx, dy));
        if (angle < 0) angle += 360;
        return angle;
    },

    // back bearing (reverse direction)
    _backBearing(b) {
        return (b + 180) % 360;
    },

    // position from bearing and distance
    _posFromBearing(ax, ay, bearing, dist) {
        const rad = U.rad(bearing);
        return {
            x: ax + dist * Math.sin(rad),
            y: ay - dist * Math.cos(rad)
        };
    },

    // ── DRAWING HELPERS ──

    _drawNorthArrow(ch, x, y, len, label) {
        const tipY = y - len;
        // shaft
        ch.dashedLine(x, y, x, tipY, '#888', 1.5, [6, 4]);
        // arrowhead
        ch.ctx.beginPath();
        ch.ctx.moveTo(x, tipY - 6);
        ch.ctx.lineTo(x - 5, tipY + 4);
        ch.ctx.lineTo(x + 5, tipY + 4);
        ch.ctx.closePath();
        ch.ctx.fillStyle = '#aaa';
        ch.ctx.fill();
        // N label
        ch.text('N', x, tipY - 14, '#aaa', 12, 'center', true);
        if (label) {
            ch.text(label, x, y + 16, '#888', 10, 'center');
        }
    },

    _drawBearingArc(ch, x, y, bearing, radius, color, showLabel) {
        // draw clockwise arc from North (straight up) to bearing direction
        // In canvas terms: North = -π/2
        const startAngle = -Math.PI / 2; // North
        const endAngle = -Math.PI / 2 + U.rad(bearing); // clockwise

        ch.ctx.beginPath();
        ch.ctx.arc(x, y, radius, startAngle, endAngle, false); // false = clockwise
        ch.ctx.strokeStyle = color;
        ch.ctx.lineWidth = 2.5;
        ch.ctx.stroke();

        // small arrow at end of arc
        const arrowAngle = endAngle;
        const ax1 = x + Math.cos(arrowAngle) * radius;
        const ay1 = y + Math.sin(arrowAngle) * radius;
        ch.circle(ax1, ay1, 3, color, null);

        if (showLabel) {
            const midAngle = startAngle + U.rad(bearing) / 2;
            const lr = radius + 18;
            const lx = x + Math.cos(midAngle) * lr;
            const ly = y + Math.sin(midAngle) * lr;
            ch.mathText(this._pad3(Math.round(bearing)) + '°', lx, ly, color, 13);
        }
    },

    _drawCompassRose(ch, cx, cy, r) {
        // light compass circle
        ch.circle(cx, cy, r, null, 'rgba(255,255,255,0.06)', 1);
        // cardinal ticks
        const dirs = [
            { label: 'N', angle: 0 },
            { label: 'E', angle: 90 },
            { label: 'S', angle: 180 },
            { label: 'W', angle: 270 }
        ];
        dirs.forEach(d => {
            const rad = U.rad(d.angle);
            const ix = cx + Math.sin(rad) * (r - 8);
            const iy = cy - Math.cos(rad) * (r - 8);
            const ox = cx + Math.sin(rad) * (r + 2);
            const oy = cy - Math.cos(rad) * (r + 2);
            ch.line(ix, iy, ox, oy, '#555', 1.5);
            const tx = cx + Math.sin(rad) * (r + 14);
            const ty = cy - Math.cos(rad) * (r + 14);
            ch.text(d.label, tx, ty, '#666', 10, 'center', true);
        });
        // 8-point ticks
        for (let a = 45; a < 360; a += 90) {
            const rad = U.rad(a);
            const ix = cx + Math.sin(rad) * (r - 4);
            const iy = cy - Math.cos(rad) * (r - 4);
            const ox = cx + Math.sin(rad) * (r + 2);
            const oy = cy - Math.cos(rad) * (r + 2);
            ch.line(ix, iy, ox, oy, '#444', 1);
        }
    },

    // ══════════════════════════════════════════════
    //  MODE 1: FREE DRAG
    // ══════════════════════════════════════════════
    _drawFree() {
        const ch = this.ch;
        const [A, B] = this.pts;
        ch.clear();

        const dist = U.dist(A.x, A.y, B.x, B.y);
        const bearing = this._bearingFromTo(A.x, A.y, B.x, B.y);
        const backBearing = this._backBearing(bearing);

        // compass rose at centre
        const cx = ch.w / 2, cy = ch.h / 2;
        this._drawCompassRose(ch, cx, cy, Math.min(ch.w, ch.h) * 0.42);

        // north arrows at A and B
        this._drawNorthArrow(ch, A.x, A.y, 55, '');
        this._drawNorthArrow(ch, B.x, B.y, 55, '');

        // line A → B
        ch.line(A.x, A.y, B.x, B.y, '#4FC3F7', 2.5);

        // bearing arc at A (bearing of B from A)
        this._drawBearingArc(ch, A.x, A.y, bearing, 40, '#FFD54F', true);

        // back bearing arc at B (bearing of A from B)
        this._drawBearingArc(ch, B.x, B.y, backBearing, 35, '#AB47BC', true);

        // distance label
        const mx = (A.x + B.x) / 2;
        const my = (A.y + B.y) / 2;
        const dx = B.x - A.x, dy = B.y - A.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = -dy / len * 18, ny = dx / len * 18;
        ch.text(U.round(dist / 2, 1) + ' m', mx + nx, my + ny, '#4FC3F7', 12, 'center', true);

        // vertex handles
        drawHandle(ch, A.x, A.y, A.color, 'A');
        drawHandle(ch, B.x, B.y, B.color, 'B');

        // title
        ch.text('Free Drag — Bearing of B from A', ch.w / 2, 20, '#888', 13, 'center', true);

        // info panel
        this._updateFreeInfo(bearing, backBearing, dist / 2);
    },

    _updateFreeInfo(bearing, backBearing, dist) {
        const el = document.getElementById('bearing-info');
        if (!el) return;

        const b = Math.round(bearing);
        const bb = Math.round(backBearing);
        const diff = bb > b ? bb - b : b - bb;

        el.innerHTML = `
            <span class="lbl">Bearing of B from A</span> <span class="eq">=</span>
            <span class="val" style="color:#FFD54F">${this._pad3(b)}°</span><br>
            <span class="lbl">Bearing of A from B</span> <span class="eq">=</span>
            <span class="val-c">${this._pad3(bb)}°</span>
            <span class="lbl"> (back bearing)</span><br>
            <br>
            <span class="lbl">Difference</span> <span class="eq">=</span>
            <span class="val">${diff}°</span>
            <span class="lbl"> = 180° ✓</span><br>
            <span class="lbl">Distance</span> <span class="eq">=</span>
            <span class="val-b">${U.round(dist, 1)} m</span><br>
            <br>
            <span class="lbl">Back bearing formula:</span><br>
            <span class="lbl">${this._pad3(b)}° ${b < 180 ? '+ 180°' : '− 180°'}</span>
            <span class="eq">=</span>
            <span class="val-c">${this._pad3(bb)}°</span>
        `;
    },

    // ══════════════════════════════════════════════
    //  MODE 2: SET BEARING
    // ══════════════════════════════════════════════
    _drawSet() {
        const ch = this.ch;
        ch.clear();

        const w = ch.w, h = ch.h;
        const bearing = parseInt(document.getElementById('bearing-input-slider')?.value || 45);
        const distVal = parseInt(document.getElementById('bearing-dist-slider')?.value || 100);

        // centre point A
        const ax = w * 0.4, ay = h * 0.55;
        const maxR = Math.min(w, h) * 0.32;
        const scale = maxR / 300;
        const pixDist = distVal * scale;

        const bPos = this._posFromBearing(ax, ay, bearing, pixDist);
        const bx = bPos.x, by = bPos.y;

        // components
        const bearingRad = U.rad(bearing);
        const eastComp = distVal * Math.sin(bearingRad);   // positive = East
        const northComp = distVal * Math.cos(bearingRad);   // positive = North

        // compass rose
        this._drawCompassRose(ch, ax, ay, maxR + 20);

        // north arrow at A
        this._drawNorthArrow(ch, ax, ay, 70, '');

        // component lines (dashed)
        // east component: horizontal from A
        const eastEndX = ax + eastComp * scale;
        ch.dashedLine(ax, ay, eastEndX, ay, '#66BB6A', 1.5, [5, 4]);
        // north component: vertical from east end up to B
        ch.dashedLine(eastEndX, ay, bx, by, '#FF7043', 1.5, [5, 4]);

        // component labels
        if (Math.abs(eastComp) > 5) {
            ch.text((eastComp >= 0 ? 'E ' : 'W ') + U.round(Math.abs(eastComp), 1) + 'm',
                (ax + eastEndX) / 2, ay + 18, '#66BB6A', 11, 'center', true);
        }
        if (Math.abs(northComp) > 5) {
            const labelX = eastEndX + (eastEndX >= ax ? 16 : -16);
            const labelAlign = eastEndX >= ax ? 'left' : 'right';
            ch.text((northComp >= 0 ? 'N ' : 'S ') + U.round(Math.abs(northComp), 1) + 'm',
                labelX, (ay + by) / 2, '#FF7043', 11, labelAlign, true);
        }

        // right angle mark at component corner
        if (Math.abs(eastComp) > 10 && Math.abs(northComp) > 10) {
            ch.rightAngleMark(eastEndX, ay, ax, ay, bx, by, 12, '#888');
        }

        // main bearing line A → B
        ch.line(ax, ay, bx, by, '#4FC3F7', 2.5);

        // bearing arc
        this._drawBearingArc(ch, ax, ay, bearing, 45, '#FFD54F', true);

        // distance label on line
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        const ddx = bx - ax, ddy = by - ay;
        const dlen = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        ch.text(distVal + ' m', mx + (-ddy / dlen * 18), my + (ddx / dlen * 18), '#4FC3F7', 12, 'center', true);

        // handles
        drawHandle(ch, ax, ay, '#FF7043', 'A');
        drawHandle(ch, bx, by, '#66BB6A', 'B');

        ch.text('Set Bearing Mode', ch.w / 2, 20, '#888', 13, 'center', true);

        this._updateSetInfo(bearing, distVal, northComp, eastComp);
    },

    _updateSetInfo(bearing, dist, northComp, eastComp) {
        const el = document.getElementById('bearing-set-info');
        if (!el) return;

        const bb = (bearing + 180) % 360;
        const bRad = U.rad(bearing);

        el.innerHTML = `
            <span class="lbl">Bearing</span> <span class="eq">=</span>
            <span class="val" style="color:#FFD54F">${this._pad3(bearing)}°</span><br>
            <span class="lbl">Distance</span> <span class="eq">=</span>
            <span class="val">${dist} m</span><br>
            <span class="lbl">Back bearing</span> <span class="eq">=</span>
            <span class="val-c">${this._pad3(bb)}°</span><br>
            <br>
            <span class="lbl">North/South component:</span><br>
            &nbsp;&nbsp;<span class="lbl">d × cos(${this._pad3(bearing)}°)</span>
            <span class="eq">=</span>
            <span class="val-a">${U.round(northComp, 2)} m ${northComp >= 0 ? '(North)' : '(South)'}</span><br>
            <span class="lbl">East/West component:</span><br>
            &nbsp;&nbsp;<span class="lbl">d × sin(${this._pad3(bearing)}°)</span>
            <span class="eq">=</span>
            <span class="val-b">${U.round(eastComp, 2)} m ${eastComp >= 0 ? '(East)' : '(West)'}</span><br>
            <br>
            <span class="lbl">Verify: √(N² + E²)</span><br>
            &nbsp;&nbsp;<span class="eq">=</span>
            <span class="val">${U.round(Math.sqrt(northComp * northComp + eastComp * eastComp), 2)} m ✓</span>
        `;
    }
};

MODULES.push(() => BEARINGS.init());

/* =============================================================
   TrigMaster — BEARINGS MODULE (Part 2: Triangle Mode)
   Add _drawTriangle and _updateTriInfo to BEARINGS object
   ============================================================= */

// Attach triangle mode methods to existing BEARINGS object
BEARINGS._drawTriangle = function () {
    const ch = this.ch;
    ch.clear();
    const w = ch.w, h = ch.h;

    const bearAB = parseInt(document.getElementById('bearing-ab-slider')?.value || 60);
    const bearAC = parseInt(document.getElementById('bearing-ac-slider')?.value || 140);
    const distAB = parseInt(document.getElementById('bearing-abdist-slider')?.value || 120);
    const distAC = parseInt(document.getElementById('bearing-acdist-slider')?.value || 90);

    // place A near centre-bottom area
    const ax = w * 0.38, ay = h * 0.62;

    // scale to fit
    const maxR = Math.min(w, h) * 0.28;
    const maxDist = Math.max(distAB, distAC);
    const scale = maxR / maxDist;

    // B and C positions
    const bPos = this._posFromBearing(ax, ay, bearAB, distAB * scale);
    const cPos = this._posFromBearing(ax, ay, bearAC, distAC * scale);
    const bx = bPos.x, by = bPos.y;
    const cx = cPos.x, cy = cPos.y;

    // ── Angle BAC ──
    let angleBAC = Math.abs(bearAC - bearAB);
    if (angleBAC > 180) angleBAC = 360 - angleBAC;

    // ── Side BC using cosine rule ──
    const angleBAC_rad = U.rad(angleBAC);
    const bcSq = distAB * distAB + distAC * distAC - 2 * distAB * distAC * Math.cos(angleBAC_rad);
    const distBC = Math.sqrt(Math.abs(bcSq));

    // ── Angle ABC using sine rule ──
    let angleABC = 0;
    if (distBC > 0.01) {
        const sinABC = distAC * Math.sin(angleBAC_rad) / distBC;
        angleABC = U.deg(Math.asin(U.clamp(sinABC, -1, 1)));
    }
    const angleACB = 180 - angleBAC - angleABC;

    // ── Bearing of C from B ──
    const bearBC = this._bearingFromTo(bx, by, cx, cy);

    // ── Bearing of B from C ──
    const bearCB = this._bearingFromTo(cx, cy, bx, by);

    // ── Compass rose ──
    this._drawCompassRose(ch, ax, ay, maxR + 40);

    // ── North arrows ──
    this._drawNorthArrow(ch, ax, ay, 60, '');
    this._drawNorthArrow(ch, bx, by, 45, '');
    this._drawNorthArrow(ch, cx, cy, 45, '');

    // ── Triangle fill ──
    ch.polygon(
        [[ax, ay], [bx, by], [cx, cy]],
        'rgba(79,195,247,0.06)', null
    );

    // ── Sides ──
    ch.line(ax, ay, bx, by, '#FF7043', 2.5);   // AB
    ch.line(ax, ay, cx, cy, '#66BB6A', 2.5);   // AC
    ch.line(bx, by, cx, cy, '#AB47BC', 2);     // BC

    // ── Side labels ──
    drawSideLabel(ch, ax, ay, bx, by, distAB + ' m', '#FF7043', -18);
    drawSideLabel(ch, ax, ay, cx, cy, distAC + ' m', '#66BB6A', 18);
    drawSideLabel(ch, bx, by, cx, cy, U.round(distBC, 1) + ' m', '#AB47BC', 16);

    // ── Bearing arcs at A ──
    this._drawBearingArc(ch, ax, ay, bearAB, 38, '#FF7043', false);
    this._drawBearingArc(ch, ax, ay, bearAC, 48, '#66BB6A', false);

    // ── Bearing labels at A ──
    const abMidAngle = -Math.PI / 2 + U.rad(bearAB) / 2;
    ch.mathText(this._pad3(bearAB) + '°', ax + Math.cos(abMidAngle) * 56, ay + Math.sin(abMidAngle) * 56, '#FF7043', 11);

    const acMidAngle = -Math.PI / 2 + U.rad(bearAC) / 2;
    ch.mathText(this._pad3(bearAC) + '°', ax + Math.cos(acMidAngle) * 66, ay + Math.sin(acMidAngle) * 66, '#66BB6A', 11);

    // ── Angle BAC arc (between the two bearing lines) ──
    const startAngleDraw = -Math.PI / 2 + U.rad(Math.min(bearAB, bearAC));
    const endAngleDraw = -Math.PI / 2 + U.rad(Math.max(bearAB, bearAC));
    let drawAngle = endAngleDraw - startAngleDraw;
    if (drawAngle > Math.PI) {
        // draw the smaller arc the other way
        ch.ctx.beginPath();
        ch.ctx.arc(ax, ay, 25, endAngleDraw, startAngleDraw + Math.PI * 2, false);
        ch.ctx.strokeStyle = '#FFD54F';
        ch.ctx.lineWidth = 2.5;
        ch.ctx.stroke();
    } else {
        ch.ctx.beginPath();
        ch.ctx.arc(ax, ay, 25, startAngleDraw, endAngleDraw, false);
        ch.ctx.strokeStyle = '#FFD54F';
        ch.ctx.lineWidth = 2.5;
        ch.ctx.stroke();
    }

    // angle label
    const angleMid = (startAngleDraw + endAngleDraw) / 2;
    if (drawAngle > Math.PI) {
        const altMid = angleMid + Math.PI;
        ch.mathText(U.round(angleBAC, 1) + '°', ax + Math.cos(altMid) * 40, ay + Math.sin(altMid) * 40, '#FFD54F', 12);
    } else {
        ch.mathText(U.round(angleBAC, 1) + '°', ax + Math.cos(angleMid) * 40, ay + Math.sin(angleMid) * 40, '#FFD54F', 12);
    }

    // ── Bearing arc at B (bearing of C from B) ──
    this._drawBearingArc(ch, bx, by, bearBC, 30, '#AB47BC', true);

    // ── Vertex handles ──
    drawHandle(ch, ax, ay, '#FF7043', 'A');
    drawHandle(ch, bx, by, '#66BB6A', 'B');
    drawHandle(ch, cx, cy, '#AB47BC', 'C');

    // ── Title ──
    ch.text('Triangle Bearing Problem', ch.w / 2, 20, '#888', 13, 'center', true);

    // ── Update info ──
    this._updateTriInfo(bearAB, bearAC, distAB, distAC, angleBAC, distBC, angleABC, angleACB, bearBC, bearCB);
};

BEARINGS._updateTriInfo = function (bearAB, bearAC, distAB, distAC, angleBAC, distBC, angleABC, angleACB, bearBC, bearCB) {
    const el = document.getElementById('bearing-tri-info');
    if (!el) return;

    const angleBAC_rad = U.rad(angleBAC);

    el.innerHTML = `
        <span class="lbl">Bearing A→B</span> <span class="eq">=</span>
        <span class="val-a">${this._pad3(bearAB)}°</span><br>
        <span class="lbl">Bearing A→C</span> <span class="eq">=</span>
        <span class="val-b">${this._pad3(bearAC)}°</span><br>
        <br>
        <span class="lbl" style="color:#FFD54F">∠BAC</span>
        <span class="eq">=</span>
        <span class="lbl">|${this._pad3(bearAC)}° − ${this._pad3(bearAB)}°|</span>
        <span class="eq">=</span>
        <span class="val" style="color:#FFD54F">${U.round(angleBAC, 1)}°</span><br>
        <br>
        <span class="lbl">Side BC (cosine rule):</span><br>
        <span class="lbl">&nbsp;BC² = AB² + AC² − 2·AB·AC·cos(∠BAC)</span><br>
        <span class="lbl">&nbsp;BC² = ${distAB}² + ${distAC}² − 2(${distAB})(${distAC})cos ${U.round(angleBAC,1)}°</span><br>
        <span class="lbl">&nbsp;BC² = ${distAB*distAB} + ${distAC*distAC} − ${U.round(2*distAB*distAC*Math.cos(angleBAC_rad), 1)}</span><br>
        &nbsp;<span class="val-c">BC = ${U.round(distBC, 1)} m</span><br>
        <br>
        <span class="lbl">∠ABC (sine rule):</span><br>
        <span class="lbl">&nbsp;sin(∠ABC)/AC = sin(∠BAC)/BC</span><br>
        &nbsp;<span class="val">∠ABC = ${U.round(angleABC, 1)}°</span><br>
        &nbsp;<span class="val">∠ACB = ${U.round(angleACB, 1)}°</span><br>
        <br>
        <span class="lbl">Bearing B→C</span> <span class="eq">=</span>
        <span class="val-c">${this._pad3(Math.round(bearBC))}°</span><br>
        <span class="lbl">Bearing C→B</span> <span class="eq">=</span>
        <span class="val-c">${this._pad3(Math.round(bearCB))}°</span>
    `;
};


/* =============================================================
   PRACTICE MODULE — Add bearings problems
   Patch the generate() and add _genBearings to PRACTICE
   ============================================================= */

// Store original generate reference
const _origGenerate = PRACTICE.generate.bind(PRACTICE);

// Add bearings to the mixed topics list and generation
PRACTICE.generate = function () {
    const topicSel = document.getElementById('prac-topic').value;
    const diff = document.getElementById('prac-diff').value;

    let topic = topicSel;
    if (topicSel === 'mixed') {
        const topics = ['pythagoras', 'trigratios', 'sinerule', 'cosinerule', 'area', 'elevation', 'bearings'];
        topic = topics[Math.floor(Math.random() * topics.length)];
    }

    // if bearings, handle here; otherwise use original
    if (topic === 'bearings') {
        this.currentTopic = topic;
        document.getElementById('prac-feedback').className = 'feedback-box';
        document.getElementById('prac-feedback').innerHTML = '';
        document.getElementById('prac-solution').style.display = 'none';
        document.getElementById('prac-input').value = '';
        document.getElementById('prac-answer-area').style.display = 'flex';
        document.getElementById('practice-canvas').style.display = 'none';

        const problem = this._genBearings(diff);
        this.currentAnswer = problem.answer;
        this.currentSolution = problem.solution;
        document.getElementById('prac-problem').innerHTML = problem.html;
    } else {
        this.currentTopic = topic;
        // call original but with topic forced
        document.getElementById('prac-feedback').className = 'feedback-box';
        document.getElementById('prac-feedback').innerHTML = '';
        document.getElementById('prac-solution').style.display = 'none';
        document.getElementById('prac-input').value = '';
        document.getElementById('prac-answer-area').style.display = 'flex';

        let problem;
        switch (topic) {
            case 'pythagoras':  problem = this._genPythagoras(diff); break;
            case 'trigratios':  problem = this._genTrigRatios(diff); break;
            case 'sinerule':   problem = this._genSineRule(diff); break;
            case 'cosinerule': problem = this._genCosineRule(diff); break;
            case 'area':       problem = this._genArea(diff); break;
            case 'elevation':  problem = this._genElevation(diff); break;
            default:           problem = this._genPythagoras(diff);
        }

        this.currentAnswer = problem.answer;
        this.currentSolution = problem.solution;
        document.getElementById('prac-problem').innerHTML = problem.html;

        const canvas = document.getElementById('practice-canvas');
        if (problem.draw) {
            canvas.style.display = 'block';
            canvas.width = Math.min(500, canvas.parentElement.clientWidth - 40);
            canvas.height = 300;
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            problem.draw(ctx, canvas.width, canvas.height);
        } else {
            canvas.style.display = 'none';
        }
    }
};

// Bearings problem generator
PRACTICE._genBearings = function (diff) {
    const cls = 'q-elev'; // reuse teal label styling
    const name = 'Bearings';
    const pad3 = (n) => String(Math.round(n)).padStart(3, '0');

    // pick problem type
    // 0 = back bearing
    // 1 = find distance component (N/E)
    // 2 = find bearing given components
    // 3 = triangle: find distance BC
    // 4 = triangle: find bearing B→C
    let maxType = 1;
    if (diff === 'medium') maxType = 3;
    if (diff === 'hard') maxType = 4;
    const type = this._ri(0, maxType);

    let answer, html, solution;

    if (type === 0) {
        // ── BACK BEARING ──
        const bearing = this._ri(1, 359);
        const back = (bearing + 180) % 360;
        answer = back;

        html = `
            <span class="q-label ${cls}">${name}</span>
            <p>The bearing of B from A is <strong>${pad3(bearing)}°</strong>.</p>
            <p>Find the <strong>bearing of A from B</strong> (the back bearing). Give as a whole number.</p>
        `;
        solution = `
            <h4>📝 Solution</h4>
            <p class="step">Back bearing = bearing ± 180°</p>
            <p class="step">${bearing < 180
                ? `${bearing}° + 180° = <span class="val">${back}°</span>`
                : `${bearing}° − 180° = <span class="val">${back}°</span>`
            }</p>
            <p class="step">Answer: <span class="val">${pad3(back)}°</span></p>
        `;
    } else if (type === 1) {
        // ── COMPONENT (N/S or E/W) ──
        const bearing = this._ri(10, 350);
        const dist = (diff === 'easy') ? this._ri(20, 100) : this._ri(30, 250);
        const bRad = U.rad(bearing);

        // randomly ask for north or east component
        const askNorth = Math.random() > 0.5;

        if (askNorth) {
            const northComp = dist * Math.cos(bRad);
            answer = U.round(Math.abs(northComp), 1);
            const dir = northComp >= 0 ? 'North' : 'South';

            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>A ship sails on a bearing of <strong>${pad3(bearing)}°</strong> for <strong>${dist} m</strong>.</p>
                <p>How far <strong>${dir}</strong> has it travelled? (1 d.p., give positive value)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">North/South component = distance × cos(bearing)</p>
                <p class="step">= ${dist} × cos(${bearing}°)</p>
                <p class="step">= ${dist} × ${U.round(Math.cos(bRad), 4)}</p>
                <p class="step">= ${U.round(northComp, 2)} m (${northComp >= 0 ? 'North' : 'South'})</p>
                <p class="step">Distance ${dir} = <span class="val">${answer} m</span></p>
            `;
        } else {
            const eastComp = dist * Math.sin(bRad);
            answer = U.round(Math.abs(eastComp), 1);
            const dir = eastComp >= 0 ? 'East' : 'West';

            html = `
                <span class="q-label ${cls}">${name}</span>
                <p>A ship sails on a bearing of <strong>${pad3(bearing)}°</strong> for <strong>${dist} m</strong>.</p>
                <p>How far <strong>${dir}</strong> has it travelled? (1 d.p., give positive value)</p>
            `;
            solution = `
                <h4>📝 Solution</h4>
                <p class="step">East/West component = distance × sin(bearing)</p>
                <p class="step">= ${dist} × sin(${bearing}°)</p>
                <p class="step">= ${dist} × ${U.round(Math.sin(bRad), 4)}</p>
                <p class="step">= ${U.round(eastComp, 2)} m (${eastComp >= 0 ? 'East' : 'West'})</p>
                <p class="step">Distance ${dir} = <span class="val">${answer} m</span></p>
            `;
        }
    } else if (type === 2) {
        // ── FIND BEARING GIVEN COMPONENTS ──
        const north = this._ri(-150, 150);
        const east = this._ri(-150, 150);
        // avoid tiny values
        const aN = Math.abs(north) < 10 ? (north >= 0 ? 30 : -30) : north;
        const aE = Math.abs(east) < 10 ? (east >= 0 ? 30 : -30) : east;

        let bearing = U.deg(Math.atan2(aE, aN));
        if (bearing < 0) bearing += 360;
        answer = U.round(bearing, 1);

        const nDir = aN >= 0 ? 'North' : 'South';
        const eDir = aE >= 0 ? 'East' : 'West';

        html = `
            <span class="q-label ${cls}">${name}</span>
            <p>A boat travels <strong>${Math.abs(aN)} m ${nDir}</strong> and
            <strong>${Math.abs(aE)} m ${eDir}</strong>.</p>
            <p>What is the <strong>bearing</strong> of the boat from its starting point? (1 d.p.)</p>
        `;
        solution = `
            <h4>📝 Solution</h4>
            <p class="step">tan θ = East component / North component</p>
            <p class="step">tan θ = ${aE} / ${aN} = ${U.round(aE / aN, 4)}</p>
            <p class="step">θ = tan⁻¹(${U.round(aE / aN, 4)}) = ${U.round(U.deg(Math.atan2(aE, aN)), 1)}°</p>
            ${bearing !== U.round(U.deg(Math.atan2(aE, aN)), 1) ?
                `<p class="step">Adjust for quadrant: + 360° if negative</p>` : ''}
            <p class="step">Bearing = <span class="val">${pad3(Math.round(answer))}°</span></p>
        `;
    } else if (type === 3) {
        // ── TRIANGLE: FIND SIDE BC ──
        const bearAB = this._ri(20, 160);
        let bearAC = bearAB + this._ri(30, 150);
        if (bearAC >= 360) bearAC -= 360;

        const distAB = this._ri(40, 200);
        const distAC = this._ri(40, 200);

        let angleBAC = Math.abs(bearAC - bearAB);
        if (angleBAC > 180) angleBAC = 360 - angleBAC;

        const angleBAC_rad = U.rad(angleBAC);
        const bcSq = distAB * distAB + distAC * distAC - 2 * distAB * distAC * Math.cos(angleBAC_rad);
        const distBC = Math.sqrt(Math.abs(bcSq));
        answer = U.round(distBC, 1);

        html = `
            <span class="q-label ${cls}">${name}</span>
            <p>From point A:</p>
            <ul style="list-style:disc inside;margin:8px 0;">
                <li>B is on a bearing of <strong>${pad3(bearAB)}°</strong>, distance <strong>${distAB} m</strong></li>
                <li>C is on a bearing of <strong>${pad3(bearAC)}°</strong>, distance <strong>${distAC} m</strong></li>
            </ul>
            <p>Find the distance <strong>BC</strong>. (1 d.p.)</p>
        `;
        solution = `
            <h4>📝 Solution</h4>
            <p class="step">∠BAC = |${pad3(bearAC)}° − ${pad3(bearAB)}°| = ${U.round(angleBAC, 1)}°</p>
            <p class="step">Using Cosine Rule: BC² = AB² + AC² − 2·AB·AC·cos(∠BAC)</p>
            <p class="step">BC² = ${distAB}² + ${distAC}² − 2(${distAB})(${distAC})cos ${U.round(angleBAC, 1)}°</p>
            <p class="step">BC² = ${distAB * distAB} + ${distAC * distAC} − ${U.round(2 * distAB * distAC * Math.cos(angleBAC_rad), 1)}</p>
            <p class="step">BC² = ${U.round(bcSq, 1)}</p>
            <p class="step">BC = <span class="val">${answer} m</span></p>
        `;
    } else {
        // ── TRIANGLE: FIND BEARING B→C ──
        const bearAB = this._ri(20, 160);
        let bearAC = bearAB + this._ri(40, 140);
        if (bearAC >= 360) bearAC -= 360;

        const distAB = this._ri(50, 180);
        const distAC = this._ri(50, 180);

        let angleBAC = Math.abs(bearAC - bearAB);
        if (angleBAC > 180) angleBAC = 360 - angleBAC;

        const angleBAC_rad = U.rad(angleBAC);
        const bcSq = distAB * distAB + distAC * distAC - 2 * distAB * distAC * Math.cos(angleBAC_rad);
        const distBC = Math.sqrt(Math.abs(bcSq));

        // angle ABC via sine rule
        let angleABC = 0;
        if (distBC > 0.01) {
            const sinABC = distAC * Math.sin(angleBAC_rad) / distBC;
            angleABC = U.deg(Math.asin(U.clamp(sinABC, -1, 1)));
        }

        // bearing of C from B
        // B's north line is parallel to A's north line
        // bearing A→B = bearAB, so bearing B→A (back bearing) = (bearAB + 180) % 360
        const backBearAB = (bearAB + 180) % 360;

        // angle ABC is between BA and BC at vertex B
        // BC is on the other side of BA from north
        // bearing B→C = back bearing of AB + angleABC (turning clockwise)
        // but we need to be careful about direction
        // Use coordinate method instead for accuracy
        const bRad = U.rad(bearAB);
        const bx = distAB * Math.sin(bRad);
        const by = -distAB * Math.cos(bRad); // y up
        const cRad = U.rad(bearAC);
        const ccx = distAC * Math.sin(cRad);
        const ccy = -distAC * Math.cos(cRad);

        let bearBCcalc = U.deg(Math.atan2(ccx - bx, -(ccy - by)));
        if (bearBCcalc < 0) bearBCcalc += 360;
        answer = U.round(bearBCcalc, 1);

        html = `
            <span class="q-label ${cls}">${name}</span>
            <p>From point A:</p>
            <ul style="list-style:disc inside;margin:8px 0;">
                <li>B is on a bearing of <strong>${pad3(bearAB)}°</strong>, distance <strong>${distAB} m</strong></li>
                <li>C is on a bearing of <strong>${pad3(bearAC)}°</strong>, distance <strong>${distAC} m</strong></li>
            </ul>
            <p>Find the <strong>bearing of C from B</strong>. (1 d.p.)</p>
        `;
        solution = `
            <h4>📝 Solution</h4>
            <p class="step">Step 1: Find ∠BAC = |${pad3(bearAC)}° − ${pad3(bearAB)}°| = ${U.round(angleBAC, 1)}°</p>
            <p class="step">Step 2: Find BC using Cosine Rule:</p>
            <p class="step">&nbsp; BC = ${U.round(distBC, 1)} m</p>
            <p class="step">Step 3: Find ∠ABC using Sine Rule:</p>
            <p class="step">&nbsp; sin(∠ABC)/AC = sin(∠BAC)/BC</p>
            <p class="step">&nbsp; sin(∠ABC) = ${distAC} × sin ${U.round(angleBAC, 1)}° / ${U.round(distBC, 1)}</p>
            <p class="step">&nbsp; ∠ABC = ${U.round(angleABC, 1)}°</p>
            <p class="step">Step 4: Back bearing A→B = ${pad3((bearAB + 180) % 360)}°</p>
            <p class="step">Step 5: Use angles at B with parallel north lines</p>
            <p class="step">Bearing of C from B = <span class="val">${pad3(Math.round(answer))}°</span></p>
        `;
    }

    return { html, answer, solution };
};


// ══════════════════════════════════════════════════════════
//  APP BOOT
// ══════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
    NAV.init();
    MODULES.forEach(fn => {
        try { fn(); }
        catch (e) { console.warn('Module init error:', e); }
    });
    console.log('🔺 TrigMaster loaded — ' + MODULES.length + ' modules initialised');
});


