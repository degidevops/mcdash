// Drawing Tools — Models, Storage, Hit Testing, and Canvas 2D Overlay Rendering
// Part of Phase 4 & Phase 5: Professional Trading Chart (ATAS / DeepChart style)
import { fmtDateShort } from './util.js';
/** Jumlah titik yang dibutuhkan sebuah tool saat dibuat (TV-4). */
export function pointsNeeded(type) {
    return (type === 'hline' || type === 'vline' || type === 'crossline' || type === 'text') ? 1 : 2;
}
/** Format durasi detik menjadi "2j 30m" / "45m" / "90s" (untuk tool measure). */
export function fmtDur(sec) {
    const s = Math.abs(Math.round(sec));
    if (s < 60)
        return `${s}d`;
    const m = Math.floor(s / 60);
    if (m < 60)
        return `${m}m`;
    const h = Math.floor(m / 60);
    const mm = m % 60;
    if (h < 48)
        return mm ? `${h}j ${mm}m` : `${h}j`;
    const d = Math.floor(h / 24);
    return `${d}hr`;
}
export const FIB_LEVELS = [
    { ratio: 0.0, label: '0.0%', color: '#787B86' },
    { ratio: 0.236, label: '23.6%', color: '#F23645', tint: 'rgba(242, 54, 69, 0.08)' },
    { ratio: 0.382, label: '38.2%', color: '#FF9800', tint: 'rgba(255, 152, 0, 0.08)' },
    { ratio: 0.5, label: '50.0%', color: '#4CAF50', tint: 'rgba(76, 175, 80, 0.08)' },
    { ratio: 0.618, label: '61.8%', color: '#089981', tint: 'rgba(8, 153, 129, 0.08)' },
    { ratio: 0.786, label: '78.6%', color: '#00BCD4', tint: 'rgba(0, 188, 212, 0.08)' },
    { ratio: 1.0, label: '100.0%', color: '#787B86' },
];
/** Convert hex or rgb color to rgba with given alpha */
export function colorWithAlpha(color, alpha) {
    if (color.startsWith('#')) {
        let c = color.slice(1);
        if (c.length === 3) {
            c = c.split('').map(x => x + x).join('');
        }
        if (c.length === 6) {
            const num = parseInt(c, 16);
            const r = (num >> 16) & 255;
            const g = (num >> 8) & 255;
            const b = num & 255;
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        }
    }
    if (color.startsWith('rgb(')) {
        return color.replace('rgb(', 'rgba(').replace(')', `, ${alpha})`);
    }
    return color;
}
/** Distance from point (px, py) to line segment (x1, y1)-(x2, y2) */
export function distToSegment(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    if (l2 === 0)
        return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * dx + (py - y1) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}
/** Convert unix timestamp in seconds to screen X coordinate */
export function timeToScreenX(timeSec, vp, bars) {
    const n = bars.len;
    if (n === 0)
        return 0;
    if (n === 1)
        return vp.xToScreen(0);
    const times = bars.t;
    // Outside left
    if (timeSec < times[0]) {
        const dt = times[1] - times[0] || 60;
        const offsetBars = (timeSec - times[0]) / dt;
        return vp.xToScreen(offsetBars);
    }
    // Outside right
    if (timeSec > times[n - 1]) {
        const dt = (times[n - 1] - times[0]) / (n - 1) || 60;
        const offsetBars = (timeSec - times[n - 1]) / dt;
        return vp.xToScreen(n - 1 + offsetBars);
    }
    // Binary search for exact or surrounding bars
    let lo = 0;
    let hi = n - 1;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (times[mid] === timeSec) {
            return vp.xToScreen(mid);
        }
        if (times[mid] < timeSec) {
            lo = mid + 1;
        }
        else {
            hi = mid - 1;
        }
    }
    const idx0 = Math.max(0, hi);
    const idx1 = Math.min(n - 1, lo);
    if (idx0 === idx1)
        return vp.xToScreen(idx0);
    const t0 = times[idx0];
    const t1 = times[idx1];
    const frac = t1 > t0 ? (timeSec - t0) / (t1 - t0) : 0;
    return vp.xToScreen(idx0 + frac);
}
/** Convert screen X coordinate to unix timestamp in seconds */
export function screenXToTime(screenX, vp, bars) {
    const barIdx = vp.screenToX(screenX);
    const n = bars.len;
    if (n === 0)
        return Math.floor(Date.now() / 1000);
    if (n === 1)
        return bars.t[0];
    if (barIdx <= 0) {
        const dt = bars.t[1] - bars.t[0] || 60;
        return bars.t[0] + barIdx * dt;
    }
    if (barIdx >= n - 1) {
        const dt = (bars.t[n - 1] - bars.t[0]) / (n - 1) || 60;
        return bars.t[n - 1] + (barIdx - (n - 1)) * dt;
    }
    const i0 = Math.floor(barIdx);
    const frac = barIdx - i0;
    const t0 = bars.t[i0];
    const t1 = bars.t[i0 + 1];
    return t0 + frac * (t1 - t0);
}
/** Factory helper to instantiate a new Drawing */
export function createDrawing(type, points, style) {
    const defaultColors = {
        trendline: '#2962FF',
        hline: '#FFD700',
        vline: '#00BCD4',
        fibonacci: '#FF9800',
        rectangle: '#2962FF',
        ray: '#2962FF',
        crossline: '#9C27B0',
        ellipse: '#2962FF',
        text: '#D1D4DC',
        measure: '#FF9800',
    };
    return {
        id: 'd_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 7),
        type,
        points,
        style: {
            color: style?.color ?? defaultColors[type] ?? '#2962FF',
            width: style?.width ?? (type === 'trendline' || type === 'ray' ? 2 : 1.5),
            ...(style?.dash ? { dash: style.dash } : (type === 'hline' || type === 'vline' || type === 'crossline') ? { dash: [4, 4] } : {}),
            extend: style?.extend ?? 'none',
        },
        visible: true,
        locked: false,
        ...(type === 'text' ? { text: 'Teks' } : {}),
    };
}
export class DrawingStore {
    drawings = [];
    activeTool = null;
    selectedId = null;
    /** TV-4: multi-select — semua id terpilih (selectedId = elemen pertama). */
    selectedIds = [];
    pendingPoints = [];
    previewPoint = null;
    defaultStyle = {
        color: '#2962FF',
        width: 2,
    };
    /** TV-4: preset gaya default per tool, disimpan di localStorage. */
    presets = {};
    /** Style default untuk sebuah tool: preset tersimpan > defaultStyle global. */
    defaultFor(type) {
        const p = this.presets[type];
        return {
            color: p?.color ?? this.defaultStyle.color,
            width: p?.width ?? this.defaultStyle.width,
            ...(p?.dash ? { dash: p.dash } : {}),
            extend: p?.extend ?? 'none',
        };
    }
    loadPresets() {
        try {
            const raw = localStorage.getItem('mcdash.drawing.presets.v1');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object')
                    this.presets = parsed;
            }
        }
        catch { /* localStorage tidak tersedia (tes Node) — diabaikan */ }
    }
    savePresets() {
        try {
            localStorage.setItem('mcdash.drawing.presets.v1', JSON.stringify(this.presets));
        }
        catch { /* abaikan */ }
    }
    addDrawing(drawing) {
        this.drawings.push(drawing);
    }
    removeDrawing(id) {
        const idx = this.drawings.findIndex(d => d.id === id);
        if (idx !== -1) {
            this.drawings.splice(idx, 1);
            this.setSelectedIds(this.selectedIds.filter(s => s !== id));
        }
    }
    updateDrawing(id, update) {
        const d = this.getDrawing(id);
        if (d) {
            Object.assign(d, update);
        }
    }
    getDrawing(id) {
        return this.drawings.find(d => d.id === id);
    }
    clearAll() {
        this.drawings = [];
        this.setSelectedIds([]);
        this.pendingPoints = [];
        this.previewPoint = null;
    }
    setSelected(id) {
        this.setSelectedIds(id ? [id] : []);
    }
    setSelectedIds(ids) {
        this.selectedIds = ids.filter(id => this.getDrawing(id) !== undefined || ids.length === 0);
        this.selectedId = this.selectedIds[0] ?? null;
    }
    toggleSelected(id) {
        if (this.selectedIds.includes(id)) {
            this.setSelectedIds(this.selectedIds.filter(s => s !== id));
        }
        else {
            this.setSelectedIds([...this.selectedIds, id]);
        }
    }
    isSelected(id) {
        return this.selectedIds.includes(id);
    }
    setActiveTool(tool) {
        this.activeTool = tool;
        this.pendingPoints = [];
        this.previewPoint = null;
    }
    cancelPending() {
        this.pendingPoints = [];
        this.previewPoint = null;
    }
    /**
     * Hit test a screen coordinate against existing drawings.
     * Tolerances are scaled by DPR for flawless mouse and touch precision.
     */
    hitTest(screenX, screenY, vp, bars) {
        if (bars.len === 0 || this.drawings.length === 0)
            return null;
        const dpr = vp.dpr || 1;
        const handleHitRadius = Math.max(12 * dpr, 22);
        const lineHitTolerance = Math.max(10 * dpr, 18);
        // 1. Check handles of selected drawings first (priority for resizing) — TV-4: semua selectedIds
        for (const sid of this.selectedIds) {
            const sel = this.getDrawing(sid);
            if (!sel || !sel.visible || sel.locked)
                continue;
            const hit = this.pointHandleHit(sel, screenX, screenY, vp, bars, dpr, handleHitRadius);
            if (hit)
                return hit;
        }
        // 2. Check handles of all visible drawings (top-down in z-order)
        for (let i = this.drawings.length - 1; i >= 0; i--) {
            const d = this.drawings[i];
            if (!d.visible || d.locked)
                continue;
            const hit = this.pointHandleHit(d, screenX, screenY, vp, bars, dpr, handleHitRadius);
            if (hit)
                return hit;
        }
        // 3. Check drawing bodies (top-down in z-order)
        for (let i = this.drawings.length - 1; i >= 0; i--) {
            const d = this.drawings[i];
            if (!d.visible)
                continue;
            const body = this.bodyHit(d, screenX, screenY, vp, bars, dpr, lineHitTolerance);
            if (body)
                return body;
        }
        return null;
    }
    /** TV-4: uji titik handle (point) sebuah drawing. */
    pointHandleHit(d, screenX, screenY, vp, bars, dpr, radius) {
        if (d.type === 'hline' && d.points.length > 0) {
            const pt = d.points[0];
            const x1 = pt.time ? timeToScreenX(pt.time, vp, bars) : vp.w / 2;
            const handleX = Math.max(30 * dpr, Math.min(vp.w - 50 * dpr, x1));
            const py = vp.yToScreen(pt.price);
            if (Math.hypot(screenX - handleX, screenY - py) <= radius) {
                return { drawing: d, hitType: 'point', pointIndex: 0 };
            }
            return null;
        }
        if ((d.type === 'rectangle' || d.type === 'ellipse') && d.points.length >= 2) {
            const x1 = timeToScreenX(d.points[0].time, vp, bars);
            const y1 = vp.yToScreen(d.points[0].price);
            const x2 = timeToScreenX(d.points[1].time, vp, bars);
            const y2 = vp.yToScreen(d.points[1].price);
            const corners = [
                { x: x1, y: y1, idx: 0 },
                { x: x2, y: y2, idx: 1 },
                { x: x1, y: y2, idx: 2 },
                { x: x2, y: y1, idx: 3 },
            ];
            const n = d.type === 'ellipse' ? 2 : 4; // ellipse hanya 2 sudut yang bisa digeser
            for (let c = 0; c < n; c++) {
                const cn = corners[c];
                if (Math.hypot(screenX - cn.x, screenY - cn.y) <= radius) {
                    return { drawing: d, hitType: 'point', pointIndex: cn.idx };
                }
            }
            return null;
        }
        for (let i = 0; i < d.points.length; i++) {
            const pt = d.points[i];
            const px = timeToScreenX(pt.time, vp, bars);
            const py = d.type === 'vline' ? vp.chartH / 2 : vp.yToScreen(pt.price);
            if (Math.hypot(screenX - px, screenY - py) <= radius) {
                return { drawing: d, hitType: 'point', pointIndex: i };
            }
        }
        return null;
    }
    /** TV-4: uji body (garis/area) sebuah drawing. */
    bodyHit(d, screenX, screenY, vp, bars, dpr, tol) {
        const t = d.type;
        if (t === 'hline' || t === 'crossline') {
            if (d.points.length < 1)
                return null;
            const py = vp.yToScreen(d.points[0].price);
            // Match line or right price badge
            if (Math.abs(screenY - py) <= tol && screenX >= 0 && screenX <= vp.w + 10 * dpr) {
                return { drawing: d, hitType: 'body' };
            }
            if (t === 'crossline') {
                const px = timeToScreenX(d.points[0].time, vp, bars);
                if (Math.abs(screenX - px) <= tol && screenY >= 0 && screenY <= vp.chartH + 10 * dpr) {
                    return { drawing: d, hitType: 'body' };
                }
            }
            return null;
        }
        if (t === 'vline') {
            if (d.points.length < 1)
                return null;
            const px = timeToScreenX(d.points[0].time, vp, bars);
            if (Math.abs(screenX - px) <= tol && screenY >= 0 && screenY <= vp.chartH + 10 * dpr) {
                return { drawing: d, hitType: 'body' };
            }
            return null;
        }
        if (t === 'trendline' || t === 'ray' || t === 'measure') {
            if (d.points.length < 2)
                return null;
            const x1 = timeToScreenX(d.points[0].time, vp, bars);
            const y1 = vp.yToScreen(d.points[0].price);
            const x2 = timeToScreenX(d.points[1].time, vp, bars);
            const y2 = vp.yToScreen(d.points[1].price);
            if (distToSegment(screenX, screenY, x1, y1, x2, y2) <= tol) {
                return { drawing: d, hitType: 'body' };
            }
            return null;
        }
        if (t === 'rectangle' || t === 'ellipse') {
            if (d.points.length < 2)
                return null;
            const x1 = timeToScreenX(d.points[0].time, vp, bars);
            const y1 = vp.yToScreen(d.points[0].price);
            const x2 = timeToScreenX(d.points[1].time, vp, bars);
            const y2 = vp.yToScreen(d.points[1].price);
            const minX = Math.min(x1, x2);
            const maxX = Math.max(x1, x2);
            const minY = Math.min(y1, y2);
            const maxY = Math.max(y1, y2);
            if (t === 'ellipse') {
                const cx = (minX + maxX) / 2;
                const cy = (minY + maxY) / 2;
                const rx = Math.max((maxX - minX) / 2, 1);
                const ry = Math.max((maxY - minY) / 2, 1);
                const v = ((screenX - cx) / rx) ** 2 + ((screenY - cy) / ry) ** 2;
                if (v <= 1.15)
                    return { drawing: d, hitType: 'body' };
                return null;
            }
            // rectangle: inside fill atau tepi
            if (screenX >= minX - 4 * dpr && screenX <= maxX + 4 * dpr &&
                screenY >= minY - 4 * dpr && screenY <= maxY + 4 * dpr) {
                return { drawing: d, hitType: 'body' };
            }
            if (distToSegment(screenX, screenY, minX, minY, maxX, minY) <= tol ||
                distToSegment(screenX, screenY, maxX, minY, maxX, maxY) <= tol ||
                distToSegment(screenX, screenY, maxX, maxY, minX, maxY) <= tol ||
                distToSegment(screenX, screenY, minX, maxY, minX, minY) <= tol) {
                return { drawing: d, hitType: 'body' };
            }
            return null;
        }
        if (t === 'fibonacci') {
            if (d.points.length < 2)
                return null;
            const p1 = d.points[0];
            const p2 = d.points[1];
            const x1 = timeToScreenX(p1.time, vp, bars);
            const y1 = vp.yToScreen(p1.price);
            const x2 = timeToScreenX(p2.time, vp, bars);
            const y2 = vp.yToScreen(p2.price);
            if (distToSegment(screenX, screenY, x1, y1, x2, y2) <= tol) {
                return { drawing: d, hitType: 'body' };
            }
            const minX = Math.min(x1, x2);
            const maxX = Math.max(x1, x2);
            const width = Math.max(maxX - minX, 60 * dpr);
            const priceDiff = p1.price - p2.price;
            for (const level of FIB_LEVELS) {
                const lvlPrice = p2.price + level.ratio * priceDiff;
                const lvlY = vp.yToScreen(lvlPrice);
                if (distToSegment(screenX, screenY, minX, lvlY, minX + width, lvlY) <= tol) {
                    return { drawing: d, hitType: 'body' };
                }
            }
            const minY = Math.min(y1, y2);
            const maxY = Math.max(y1, y2);
            if (screenX >= minX && screenX <= maxX + width && screenY >= minY && screenY <= maxY) {
                return { drawing: d, hitType: 'body' };
            }
            return null;
        }
        if (t === 'text') {
            if (d.points.length < 1)
                return null;
            const px = timeToScreenX(d.points[0].time, vp, bars);
            const py = vp.yToScreen(d.points[0].price);
            if (Math.hypot(screenX - px, screenY - py) <= Math.max(20 * dpr, 30)) {
                return { drawing: d, hitType: 'body' };
            }
            return null;
        }
        return null;
    }
    saveToStorage(symbol) {
        try {
            const key = `mcdash_chart_drawings_${symbol.toUpperCase()}`;
            localStorage.setItem(key, JSON.stringify(this.drawings));
        }
        catch (e) {
            console.warn('Failed to save drawings to localStorage:', e);
        }
    }
    loadFromStorage(symbol) {
        try {
            const key = `mcdash_chart_drawings_${symbol.toUpperCase()}`;
            const raw = localStorage.getItem(key);
            if (!raw)
                return;
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                this.drawings = parsed.filter(d => (d &&
                    typeof d.id === 'string' &&
                    typeof d.type === 'string' &&
                    Array.isArray(d.points)));
            }
        }
        catch (e) {
            console.warn('Failed to load drawings from localStorage:', e);
            this.drawings = [];
        }
    }
}
export class DrawingRenderer {
    draw(ctx, vp, bars, store) {
        if (bars.len === 0)
            return;
        ctx.save();
        // Restrict drawing to chart area above volume panel
        ctx.beginPath();
        ctx.rect(0, 0, vp.w, vp.chartH);
        ctx.clip();
        // 1. Draw finalized drawings
        for (const drawing of store.drawings) {
            if (!drawing.visible)
                continue;
            const isSelected = store.isSelected(drawing.id);
            switch (drawing.type) {
                case 'trendline':
                    this.drawTrendline(ctx, vp, bars, drawing, isSelected);
                    break;
                case 'ray':
                    this.drawTrendline(ctx, vp, bars, { ...drawing, style: { ...drawing.style, extend: 'right' } }, isSelected);
                    break;
                case 'hline':
                    this.drawHLine(ctx, vp, bars, drawing, isSelected);
                    break;
                case 'vline':
                    this.drawVLine(ctx, vp, bars, drawing, isSelected);
                    break;
                case 'crossline':
                    this.drawCrossline(ctx, vp, bars, drawing, isSelected);
                    break;
                case 'fibonacci':
                    this.drawFibonacci(ctx, vp, bars, drawing, isSelected);
                    break;
                case 'rectangle':
                    this.drawRectangle(ctx, vp, bars, drawing, isSelected);
                    break;
                case 'ellipse':
                    this.drawEllipse(ctx, vp, bars, drawing, isSelected);
                    break;
                case 'text':
                    this.drawText(ctx, vp, bars, drawing, isSelected);
                    break;
                case 'measure':
                    this.drawMeasure(ctx, vp, bars, drawing, isSelected);
                    break;
            }
        }
        // 2. Draw preview during creation
        this.drawCreationPreview(ctx, vp, bars, store);
        ctx.restore();
    }
    drawHandle(ctx, x, y, color = '#2962FF', dpr = 1) {
        const r = Math.max(4.5 * dpr, 6);
        ctx.save();
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2 * dpr;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
    }
    drawTrendline(ctx, vp, bars, drawing, isSelected) {
        if (drawing.points.length < 2)
            return;
        const dpr = vp.dpr || 1;
        const x1 = timeToScreenX(drawing.points[0].time, vp, bars);
        const y1 = vp.yToScreen(drawing.points[0].price);
        const x2 = timeToScreenX(drawing.points[1].time, vp, bars);
        const y2 = vp.yToScreen(drawing.points[1].price);
        ctx.save();
        ctx.strokeStyle = drawing.style.color;
        ctx.lineWidth = (drawing.style.width || 2) * dpr;
        if (drawing.style.dash && drawing.style.dash.length > 0) {
            ctx.setLineDash(drawing.style.dash.map(v => v * dpr));
        }
        else {
            ctx.setLineDash([]);
        }
        // Titik akhir garis — extend (ray) dipakai hanya utk trendline; clip area chart
        // otomatis memotong garis di tepi canvas.
        const extend = drawing.style.extend ?? 'none';
        let ax1 = x1, ay1 = y1, ax2 = x2, ay2 = y2;
        if (extend !== 'none' && x2 !== x1) {
            const tFar = 100000 / Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
            if (extend === 'left' || extend === 'both') {
                ax1 = x1 - (x2 - x1) * tFar;
                ay1 = y1 - (y2 - y1) * tFar;
            }
            if (extend === 'right' || extend === 'both') {
                ax2 = x2 + (x2 - x1) * tFar;
                ay2 = y2 + (y2 - y1) * tFar;
            }
        }
        ctx.beginPath();
        ctx.moveTo(ax1, ay1);
        ctx.lineTo(ax2, ay2);
        ctx.stroke();
        ctx.restore();
        if (isSelected) {
            this.drawHandle(ctx, x1, y1, drawing.style.color, dpr);
            this.drawHandle(ctx, x2, y2, drawing.style.color, dpr);
        }
    }
    drawHLine(ctx, vp, bars, drawing, isSelected) {
        if (drawing.points.length < 1)
            return;
        const dpr = vp.dpr || 1;
        const price = drawing.points[0].price;
        const y = vp.yToScreen(price);
        const x1 = drawing.points[0].time ? timeToScreenX(drawing.points[0].time, vp, bars) : vp.w / 2;
        ctx.save();
        ctx.strokeStyle = drawing.style.color;
        ctx.lineWidth = (drawing.style.width || 1.5) * dpr;
        if (drawing.style.dash && drawing.style.dash.length > 0) {
            ctx.setLineDash(drawing.style.dash.map(v => v * dpr));
        }
        else {
            ctx.setLineDash([]);
        }
        // Full horizontal line across chart
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(vp.w, y);
        ctx.stroke();
        ctx.restore();
        // Price badge on the right
        ctx.save();
        const label = price.toFixed(2);
        ctx.font = `bold ${Math.round(10 * dpr)}px "Inter","Segoe UI",Roboto,Arial,sans-serif`;
        const textW = ctx.measureText(label).width;
        const badgeW = textW + 10 * dpr;
        const badgeH = 18 * dpr;
        const badgeX = vp.w - badgeW - 4 * dpr;
        const badgeY = y - badgeH / 2;
        ctx.fillStyle = drawing.style.color;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 2 * dpr) : ctx.rect(badgeX, badgeY, badgeW, badgeH);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, badgeX + badgeW / 2, y);
        ctx.restore();
        if (isSelected) {
            const handleX = Math.max(30 * dpr, Math.min(vp.w - 50 * dpr, x1));
            this.drawHandle(ctx, handleX, y, drawing.style.color, dpr);
        }
    }
    drawVLine(ctx, vp, bars, drawing, isSelected) {
        if (drawing.points.length < 1)
            return;
        const dpr = vp.dpr || 1;
        const time = drawing.points[0].time;
        const px = timeToScreenX(time, vp, bars);
        ctx.save();
        ctx.strokeStyle = drawing.style.color;
        ctx.lineWidth = (drawing.style.width || 1.5) * dpr;
        if (drawing.style.dash && drawing.style.dash.length > 0) {
            ctx.setLineDash(drawing.style.dash.map(v => v * dpr));
        }
        else {
            ctx.setLineDash([]);
        }
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, vp.chartH);
        ctx.stroke();
        ctx.restore();
        // Date badge at the bottom
        ctx.save();
        const label = fmtDateShort(time);
        ctx.font = `bold ${Math.round(10 * dpr)}px "Inter","Segoe UI",Roboto,Arial,sans-serif`;
        const textW = ctx.measureText(label).width;
        const badgeW = textW + 10 * dpr;
        const badgeH = 18 * dpr;
        const badgeX = px - badgeW / 2;
        const badgeY = vp.chartH - badgeH - 4 * dpr;
        ctx.fillStyle = drawing.style.color;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 2 * dpr) : ctx.rect(badgeX, badgeY, badgeW, badgeH);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, badgeX + badgeW / 2, badgeY + badgeH / 2);
        ctx.restore();
        if (isSelected) {
            this.drawHandle(ctx, px, vp.chartH / 2, drawing.style.color, dpr);
        }
    }
    drawFibonacci(ctx, vp, bars, drawing, isSelected) {
        if (drawing.points.length < 2)
            return;
        const dpr = vp.dpr || 1;
        const p1 = drawing.points[0];
        const p2 = drawing.points[1];
        const x1 = timeToScreenX(p1.time, vp, bars);
        const y1 = vp.yToScreen(p1.price);
        const x2 = timeToScreenX(p2.time, vp, bars);
        const y2 = vp.yToScreen(p2.price);
        const minX = Math.min(x1, x2);
        const maxX = Math.max(x1, x2);
        const width = Math.max(maxX - minX, 60 * dpr);
        // Diagonal reference line between Point 1 and Point 2
        ctx.save();
        ctx.strokeStyle = colorWithAlpha(drawing.style.color, 0.4);
        ctx.lineWidth = 1 * dpr;
        ctx.setLineDash([3 * dpr, 3 * dpr]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
        const priceDiff = p1.price - p2.price;
        // Calculate level positions
        const levelsCalculated = FIB_LEVELS.map(lvl => {
            const price = p2.price + lvl.ratio * priceDiff;
            const y = vp.yToScreen(price);
            return { ...lvl, price, y };
        });
        // Draw background tints between adjacent key levels
        ctx.save();
        for (let i = 0; i < levelsCalculated.length - 1; i++) {
            const lvlA = levelsCalculated[i];
            const lvlB = levelsCalculated[i + 1];
            const tint = lvlB.tint ?? 'rgba(255, 255, 255, 0.03)';
            const topY = Math.min(lvlA.y, lvlB.y);
            const height = Math.abs(lvlA.y - lvlB.y);
            ctx.fillStyle = tint;
            ctx.fillRect(minX, topY, width, height);
        }
        ctx.restore();
        // Draw horizontal lines and level text labels
        ctx.save();
        ctx.font = `bold ${Math.round(10 * dpr)}px "Inter","Segoe UI",Roboto,Arial,sans-serif`;
        ctx.textBaseline = 'bottom';
        for (const lvl of levelsCalculated) {
            // Horizontal level line
            ctx.strokeStyle = lvl.color;
            ctx.lineWidth = 1 * dpr;
            ctx.setLineDash(lvl.ratio === 0 || lvl.ratio === 1 ? [] : [2 * dpr, 2 * dpr]);
            ctx.beginPath();
            ctx.moveTo(minX, lvl.y);
            ctx.lineTo(minX + width, lvl.y);
            ctx.stroke();
            // Label: e.g. "61.8% (2745.20)"
            const text = `${lvl.label} (${lvl.price.toFixed(2)})`;
            ctx.fillStyle = lvl.color;
            ctx.textAlign = 'left';
            ctx.fillText(text, minX + 4 * dpr, lvl.y - 2 * dpr);
        }
        ctx.restore();
        if (isSelected) {
            this.drawHandle(ctx, x1, y1, drawing.style.color, dpr);
            this.drawHandle(ctx, x2, y2, drawing.style.color, dpr);
        }
    }
    drawRectangle(ctx, vp, bars, drawing, isSelected) {
        if (drawing.points.length < 2)
            return;
        const dpr = vp.dpr || 1;
        const x1 = timeToScreenX(drawing.points[0].time, vp, bars);
        const y1 = vp.yToScreen(drawing.points[0].price);
        const x2 = timeToScreenX(drawing.points[1].time, vp, bars);
        const y2 = vp.yToScreen(drawing.points[1].price);
        const rx = Math.min(x1, x2);
        const ry = Math.min(y1, y2);
        const rw = Math.max(1, Math.abs(x2 - x1));
        const rh = Math.max(1, Math.abs(y2 - y1));
        ctx.save();
        // Semi-transparent fill
        ctx.fillStyle = colorWithAlpha(drawing.style.color, 0.12);
        ctx.fillRect(rx, ry, rw, rh);
        // Border stroke
        ctx.strokeStyle = drawing.style.color;
        ctx.lineWidth = (drawing.style.width || 1.5) * dpr;
        if (drawing.style.dash && drawing.style.dash.length > 0) {
            ctx.setLineDash(drawing.style.dash.map(v => v * dpr));
        }
        else {
            ctx.setLineDash([]);
        }
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.restore();
        if (isSelected) {
            this.drawHandle(ctx, x1, y1, drawing.style.color, dpr);
            this.drawHandle(ctx, x2, y2, drawing.style.color, dpr);
            this.drawHandle(ctx, x1, y2, drawing.style.color, dpr);
            this.drawHandle(ctx, x2, y1, drawing.style.color, dpr);
        }
    }
    /** TV-4: cross line — garis penuh horizontal + vertikal melalui satu titik. */
    drawCrossline(ctx, vp, bars, drawing, isSelected) {
        if (drawing.points.length < 1)
            return;
        const dpr = vp.dpr || 1;
        const p = drawing.points[0];
        const px = timeToScreenX(p.time, vp, bars);
        const py = vp.yToScreen(p.price);
        ctx.save();
        ctx.strokeStyle = drawing.style.color;
        ctx.lineWidth = 1 * dpr;
        ctx.setLineDash(drawing.style.dash ? drawing.style.dash.map(v => v * dpr) : []);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(vp.w, py);
        ctx.moveTo(px, 0);
        ctx.lineTo(px, vp.chartH);
        ctx.stroke();
        ctx.restore();
        if (isSelected)
            this.drawHandle(ctx, px, py, drawing.style.color, dpr);
    }
    /** TV-4: ellipse dari 2 titik sudut. */
    drawEllipse(ctx, vp, bars, drawing, isSelected) {
        if (drawing.points.length < 2)
            return;
        const dpr = vp.dpr || 1;
        const x1 = timeToScreenX(drawing.points[0].time, vp, bars);
        const y1 = vp.yToScreen(drawing.points[0].price);
        const x2 = timeToScreenX(drawing.points[1].time, vp, bars);
        const y2 = vp.yToScreen(drawing.points[1].price);
        const cx = (x1 + x2) / 2;
        const cy = (y1 + y2) / 2;
        const rx = Math.abs(x2 - x1) / 2;
        const ry = Math.abs(y2 - y1) / 2;
        if (rx < 2 || ry < 2)
            return;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = colorWithAlpha(drawing.style.color, 0.08);
        ctx.fill();
        ctx.strokeStyle = drawing.style.color;
        ctx.lineWidth = drawing.style.width * dpr;
        ctx.setLineDash(drawing.style.dash ? drawing.style.dash.map(v => v * dpr) : []);
        ctx.stroke();
        ctx.restore();
        if (isSelected) {
            this.drawHandle(ctx, x1, y1, drawing.style.color, dpr);
            this.drawHandle(ctx, x2, y2, drawing.style.color, dpr);
        }
    }
    /** TV-4: teks pada satu titik. */
    drawText(ctx, vp, bars, drawing, isSelected) {
        if (drawing.points.length < 1)
            return;
        const dpr = vp.dpr || 1;
        const p = drawing.points[0];
        const px = timeToScreenX(p.time, vp, bars);
        const py = vp.yToScreen(p.price);
        const size = Math.round((10 + drawing.style.width * 3) * dpr);
        ctx.save();
        ctx.font = `bold ${size}px "Inter","Segoe UI",Roboto,Arial,sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = drawing.style.color;
        ctx.fillText(drawing.text ?? 'Teks', px + 4 * dpr, py - size - 4 * dpr);
        ctx.restore();
        if (isSelected)
            this.drawHandle(ctx, px, py, drawing.style.color, dpr);
    }
    /** TV-4: measure/ruler — garis + label Δharga, Δ%, Δbar, Δwaktu. */
    drawMeasure(ctx, vp, bars, drawing, isSelected) {
        if (drawing.points.length < 2)
            return;
        const dpr = vp.dpr || 1;
        const p1 = drawing.points[0];
        const p2 = drawing.points[1];
        const x1 = timeToScreenX(p1.time, vp, bars);
        const y1 = vp.yToScreen(p1.price);
        const x2 = timeToScreenX(p2.time, vp, bars);
        const y2 = vp.yToScreen(p2.price);
        ctx.save();
        ctx.strokeStyle = drawing.style.color;
        ctx.lineWidth = 1.5 * dpr;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
        const dPrice = p2.price - p1.price;
        const dPct = p1.price !== 0 ? (dPrice / p1.price) * 100 : 0;
        const barSec = bars.len > 1 ? Math.round((bars.t[1] - bars.t[0])) : 60;
        const dBars = Math.round(Math.abs(p2.time - p1.time) / Math.max(barSec, 1));
        const label = `${dPrice >= 0 ? '+' : ''}${dPrice.toFixed(2)} (${dPct >= 0 ? '+' : ''}${dPct.toFixed(2)}%) · ${dBars} bar · ${fmtDur(p2.time - p1.time)}`;
        ctx.save();
        ctx.font = `bold ${Math.round(10 * dpr)}px "Inter","Segoe UI",Roboto,Arial,sans-serif`;
        const textW = ctx.measureText(label).width;
        const bx = (x1 + x2) / 2 - textW / 2 - 6 * dpr;
        const by = (y1 + y2) / 2 - 18 * dpr;
        ctx.fillStyle = drawing.style.color;
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx, by, textW + 12 * dpr, 16 * dpr, 3 * dpr) : ctx.rect(bx, by, textW + 12 * dpr, 16 * dpr);
        ctx.fill();
        ctx.fillStyle = '#131722';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, bx + 6 * dpr, by + 8 * dpr);
        ctx.restore();
        if (isSelected) {
            this.drawHandle(ctx, x1, y1, drawing.style.color, dpr);
            this.drawHandle(ctx, x2, y2, drawing.style.color, dpr);
        }
    }
    drawCreationPreview(ctx, vp, bars, store) {
        if (!store.activeTool || !store.previewPoint)
            return;
        const dpr = vp.dpr || 1;
        if (store.activeTool === 'crossline') {
            const px = timeToScreenX(store.previewPoint.time, vp, bars);
            const py = vp.yToScreen(store.previewPoint.price);
            ctx.save();
            ctx.strokeStyle = store.defaultStyle.color;
            ctx.lineWidth = 1 * dpr;
            ctx.setLineDash([4 * dpr, 4 * dpr]);
            ctx.beginPath();
            ctx.moveTo(0, py);
            ctx.lineTo(vp.w, py);
            ctx.moveTo(px, 0);
            ctx.lineTo(px, vp.chartH);
            ctx.stroke();
            ctx.restore();
            this.drawHandle(ctx, px, py, store.defaultStyle.color, dpr);
            return;
        }
        if (store.activeTool === 'text') {
            const px = timeToScreenX(store.previewPoint.time, vp, bars);
            const py = vp.yToScreen(store.previewPoint.price);
            ctx.save();
            ctx.font = `bold ${Math.round(13 * dpr)}px "Inter","Segoe UI",Roboto,Arial,sans-serif`;
            ctx.fillStyle = store.defaultStyle.color;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillText('Teks', px + 4 * dpr, py - 17 * dpr);
            ctx.restore();
            this.drawHandle(ctx, px, py, store.defaultStyle.color, dpr);
            return;
        }
        if (store.activeTool === 'hline') {
            const y = vp.yToScreen(store.previewPoint.price);
            ctx.save();
            ctx.strokeStyle = store.defaultStyle.color;
            ctx.lineWidth = 1.5 * dpr;
            ctx.setLineDash([4 * dpr, 4 * dpr]);
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(vp.w, y);
            ctx.stroke();
            const label = store.previewPoint.price.toFixed(2);
            ctx.font = `bold ${Math.round(10 * dpr)}px "Inter","Segoe UI",Roboto,Arial,sans-serif`;
            const textW = ctx.measureText(label).width;
            const badgeW = textW + 10 * dpr;
            const badgeH = 18 * dpr;
            const badgeX = vp.w - badgeW - 4 * dpr;
            const badgeY = y - badgeH / 2;
            ctx.fillStyle = store.defaultStyle.color;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 2 * dpr) : ctx.rect(badgeX, badgeY, badgeW, badgeH);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, badgeX + badgeW / 2, y);
            ctx.restore();
            return;
        }
        if (store.activeTool === 'vline') {
            const px = timeToScreenX(store.previewPoint.time, vp, bars);
            ctx.save();
            ctx.strokeStyle = store.defaultStyle.color;
            ctx.lineWidth = 1.5 * dpr;
            ctx.setLineDash([4 * dpr, 4 * dpr]);
            ctx.beginPath();
            ctx.moveTo(px, 0);
            ctx.lineTo(px, vp.chartH);
            ctx.stroke();
            const label = fmtDateShort(store.previewPoint.time);
            ctx.font = `bold ${Math.round(10 * dpr)}px "Inter","Segoe UI",Roboto,Arial,sans-serif`;
            const textW = ctx.measureText(label).width;
            const badgeW = textW + 10 * dpr;
            const badgeH = 18 * dpr;
            const badgeX = px - badgeW / 2;
            const badgeY = vp.chartH - badgeH - 4 * dpr;
            ctx.fillStyle = store.defaultStyle.color;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(badgeX, badgeY, badgeW, badgeH, 2 * dpr) : ctx.rect(badgeX, badgeY, badgeW, badgeH);
            ctx.fill();
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, badgeX + badgeW / 2, badgeY + badgeH / 2);
            ctx.restore();
            return;
        }
        if (store.pendingPoints.length === 1) {
            const pt1 = store.pendingPoints[0];
            const pt2 = store.previewPoint;
            const previewDrawing = {
                id: '__preview__',
                type: store.activeTool,
                points: [pt1, pt2],
                style: { ...store.defaultStyle, dash: [4, 4] },
                visible: true,
                locked: false,
            };
            ctx.save();
            ctx.globalAlpha = 0.75;
            switch (store.activeTool) {
                case 'trendline':
                case 'ray':
                    this.drawTrendline(ctx, vp, bars, previewDrawing, false);
                    break;
                case 'rectangle':
                    this.drawRectangle(ctx, vp, bars, previewDrawing, false);
                    break;
                case 'ellipse':
                    this.drawEllipse(ctx, vp, bars, previewDrawing, false);
                    break;
                case 'fibonacci':
                    this.drawFibonacci(ctx, vp, bars, previewDrawing, false);
                    break;
                case 'measure':
                    this.drawMeasure(ctx, vp, bars, previewDrawing, false);
                    break;
            }
            ctx.restore();
            // Show handle at point 1
            const x1 = timeToScreenX(pt1.time, vp, bars);
            const y1 = vp.yToScreen(pt1.price);
            this.drawHandle(ctx, x1, y1, store.defaultStyle.color, dpr);
        }
    }
}
