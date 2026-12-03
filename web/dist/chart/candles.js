import { settings, hexToRgb01 } from './settings.js';
// Each vertex: (x, y, r, g, b, a) = 6 floats
// Maksimum per bar: hollow = body outline 4 quad (24) + 2 wick (12) = 36 verts
const FLOATS_PER_VERT = 6;
const VERTS_PER_CANDLE = 36;
export class CandleRenderer {
    verts = new Float32Array(0);
    count = 0;
    /** Jumlah vertex aktif setelah rebuild terakhir (dipakai tes). */
    get vertexCount() { return this.count; }
    rebuild(bars, vp) {
        const style = settings.data.chartStyle;
        const iMin = Math.max(0, Math.floor(vp.xMin) - 1);
        const iMax = Math.min(bars.len - 1, Math.ceil(vp.xMax) + 1);
        if (iMax < iMin) {
            this.count = 0;
            return;
        }
        const n = iMax - iMin + 1;
        const need = n * VERTS_PER_CANDLE * FLOATS_PER_VERT;
        if (this.verts.length < need)
            this.verts = new Float32Array(need);
        const bw = vp.barW;
        const halfBody = bw * settings.data.bodyWidth;
        const halfWick = Math.max(bw * 0.06, 0.5) / vp.w * (vp.xMax - vp.xMin); // world X
        const hbX = halfBody / vp.w * (vp.xMax - vp.xMin); // world X
        const bullCol = hexToRgb01(settings.data.candleUp);
        const bearCol = hexToRgb01(settings.data.candleDown);
        const lineCol = hexToRgb01(settings.data.lineColor);
        // Ketebalan garis ~1.5px diubah ke world-Y (canvas GL = chartH)
        const lineHW = 1.5 / 2 / vp.chartH * (vp.yMax - vp.yMin);
        // Outline hollow ~1px
        const outHW = 1 / 2 / vp.chartH * (vp.yMax - vp.yMin);
        // Baseline: garis acuan = close bar pertama dalam buffer
        const baseY = bars.len > 0 ? bars.c[0] : 0;
        // Heikin Ashi butuh rantai dari bar 0 (bergantung bar sebelumnya)
        let ha = null;
        if (style === 'ha' && bars.len > 0) {
            const o = new Array(iMax + 1), h = new Array(iMax + 1);
            const l = new Array(iMax + 1), c = new Array(iMax + 1);
            let pO = (bars.o[0] + bars.c[0]) / 2, pC = 0;
            for (let i = 0; i <= iMax; i++) {
                const cl = (bars.o[i] + bars.h[i] + bars.l[i] + bars.c[i]) / 4;
                const op = i === 0 ? (bars.o[0] + bars.c[0]) / 2 : (pO + pC) / 2;
                o[i] = op;
                c[i] = cl;
                h[i] = Math.max(bars.h[i], op, cl);
                l[i] = Math.min(bars.l[i], op, cl);
                pO = op;
                pC = cl;
            }
            ha = { o, h, l, c };
        }
        let off = 0;
        let prevC = 0, prevI = 0;
        for (let i = iMin; i <= iMax; i++) {
            const o = ha ? ha.o[i] : bars.o[i];
            const h = ha ? ha.h[i] : bars.h[i];
            const l = ha ? ha.l[i] : bars.l[i];
            const c = ha ? ha.c[i] : bars.c[i];
            const cx = i;
            if (style === 'candle' || style === 'hollow' || style === 'ha') {
                const bull = c >= o;
                const col = bull ? bullCol : bearCol;
                const top = bull ? c : o;
                const bot = bull ? o : c;
                // upper wick + lower wick
                off = quad(this.verts, off, cx - halfWick, top, cx + halfWick, h, col);
                off = quad(this.verts, off, cx - halfWick, l, cx + halfWick, bot, col);
                if (style === 'hollow' && bull && top - bot > outHW * 6) {
                    // body kosong ala TV: outline 4 sisi; ketebalan di-clamp agar tidak
                    // tumpang-tindih saat body tipis/doji (sebelumnya tampak berantakan)
                    const t = Math.min(outHW * 2, (top - bot) / 4, hbX);
                    off = quad(this.verts, off, cx - hbX, top - t, cx + hbX, top, col);
                    off = quad(this.verts, off, cx - hbX, bot, cx + hbX, bot + t, col);
                    off = quad(this.verts, off, cx - hbX, bot, cx - hbX + t, top, col);
                    off = quad(this.verts, off, cx + hbX - t, bot, cx + hbX, top, col);
                }
                else {
                    off = quad(this.verts, off, cx - hbX, bot, cx + hbX, top, col);
                }
            }
            else if (style === 'bars') {
                const bull = c >= o;
                const col = bull ? bullCol : bearCol;
                // garis vertikal low..high
                off = quad(this.verts, off, cx - halfWick, l, cx + halfWick, h, col);
                // tick kiri = open, tick kanan = close
                const tick = hbX * 1.2;
                off = quad(this.verts, off, cx - tick, o, cx, o + lineHW * 2, col);
                off = quad(this.verts, off, cx, c, cx + tick, c + lineHW * 2, col);
            }
            else {
                // line / area / baseline — satu segmen per bar (ke bar sebelumnya)
                if (i > iMin && i > 0) {
                    const x0 = prevI, y0 = prevC, x1 = cx, y1 = c;
                    if (style === 'baseline') {
                        const bull = y1 >= baseY;
                        const col = bull ? [bullCol[0], bullCol[1], bullCol[2], 0.85] : [bearCol[0], bearCol[1], bearCol[2], 0.85];
                        const fill = bull ? [bullCol[0], bullCol[1], bullCol[2], 0.18] : [bearCol[0], bearCol[1], bearCol[2], 0.18];
                        // area dari garis ke baseline (2 tri)
                        off = tri(this.verts, off, x0, y0, x1, y1, x1, baseY, fill);
                        off = tri(this.verts, off, x0, y0, x1, baseY, x0, baseY, fill);
                        // garis close di atas area
                        off = segQuad(this.verts, off, x0, y0, x1, y1, lineHW, col);
                    }
                    else if (style === 'area') {
                        const fill = [lineCol[0], lineCol[1], lineCol[2], 0.25];
                        off = tri(this.verts, off, x0, y0, x1, y1, x1, vp.yMin, fill);
                        off = tri(this.verts, off, x0, y0, x1, vp.yMin, x0, vp.yMin, fill);
                        off = segQuad(this.verts, off, x0, y0, x1, y1, lineHW, lineCol);
                    }
                    else {
                        off = segQuad(this.verts, off, x0, y0, x1, y1, lineHW, lineCol);
                    }
                }
            }
            prevC = c;
            prevI = i;
        }
        this.count = off / FLOATS_PER_VERT;
    }
    draw(ctx, view) {
        if (this.count === 0)
            return;
        const { gl, prog, buf, uView } = ctx;
        gl.useProgram(prog);
        gl.uniform4fv(uView, view);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, this.verts.subarray(0, this.count * FLOATS_PER_VERT), gl.DYNAMIC_DRAW);
        // a_pos
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, FLOATS_PER_VERT * 4, 0);
        // a_color
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 4, gl.FLOAT, false, FLOATS_PER_VERT * 4, 8);
        gl.drawArrays(gl.TRIANGLES, 0, this.count);
    }
}
/** Push 6 vertices (2 triangles) forming a rectangle */
function quad(a, off, x0, y0, x1, y1, col) {
    const [r, g, b, al] = col;
    // tri 1
    a[off++] = x0;
    a[off++] = y0;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x1;
    a[off++] = y0;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x1;
    a[off++] = y1;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    // tri 2
    a[off++] = x0;
    a[off++] = y0;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x1;
    a[off++] = y1;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x0;
    a[off++] = y1;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    return off;
}
/** Push 3 vertices (1 triangle) */
function tri(a, off, x0, y0, x1, y1, x2, y2, col) {
    const [r, g, b, al] = col;
    a[off++] = x0;
    a[off++] = y0;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x1;
    a[off++] = y1;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x2;
    a[off++] = y2;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    return off;
}
/** Segmen miring sebagai quad tebal di sekitar garis (x0,y0)-(x1,y1) dengan half-width hw (world). */
function segQuad(a, off, x0, y0, x1, y1, hw, col) {
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * hw, ny = (dx / len) * hw;
    const [r, g, b, al] = col;
    // sudut: A=p0+n, B=p1+n, C=p1-n, D=p0-n → tri (A,B,C) + (A,C,D)
    a[off++] = x0 + nx;
    a[off++] = y0 + ny;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x1 + nx;
    a[off++] = y1 + ny;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x1 - nx;
    a[off++] = y1 - ny;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x0 + nx;
    a[off++] = y0 + ny;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x1 - nx;
    a[off++] = y1 - ny;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    a[off++] = x0 - nx;
    a[off++] = y0 - ny;
    a[off++] = r;
    a[off++] = g;
    a[off++] = b;
    a[off++] = al;
    return off;
}
