// ContextMenu — menu klik-kanan ala TradingView (TV-3).
// Murni DOM, tanpa state: show() membangun daftar item dari CtxItem[],
// klik item menjalankan action-nya, klik di luar/Esc/resize menutup menu.
export class ContextMenu {
    el;
    visible = false;
    constructor() {
        this.el = document.createElement('div');
        this.el.className = 'ctx-menu';
        this.el.style.display = 'none';
        document.body.appendChild(this.el);
        document.addEventListener('mousedown', (e) => {
            if (this.visible && !this.el.contains(e.target))
                this.hide();
        });
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.visible)
                this.hide();
        });
        window.addEventListener('blur', () => this.hide());
        window.addEventListener('resize', () => this.hide());
    }
    hide() {
        this.visible = false;
        this.el.style.display = 'none';
    }
    show(clientX, clientY, items) {
        this.el.innerHTML = '';
        for (const it of items) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'ctx-item';
            if (it.disabled)
                b.disabled = true;
            b.textContent = `${it.checked ? '✓ ' : ''}${it.label}`;
            b.addEventListener('click', (e) => {
                e.stopPropagation();
                this.hide();
                it.action?.();
            });
            this.el.appendChild(b);
        }
        this.el.style.display = 'block';
        this.visible = true;
        // Jaga agar menu tidak keluar dari layar.
        const r = this.el.getBoundingClientRect();
        const x = Math.max(4, Math.min(clientX, window.innerWidth - r.width - 6));
        const y = Math.max(4, Math.min(clientY, window.innerHeight - r.height - 6));
        this.el.style.left = `${x}px`;
        this.el.style.top = `${y}px`;
    }
}
