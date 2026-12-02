// Aksi domain UI — TV-3 (context menu & menu lain).
// Semua record:false: mengubah fokus/panel UI, bukan state chart yang bisa di-undo.

import type { ActionRegistry } from './registry.js';

export function registerUiActions(reg: ActionRegistry): void {
  reg.register<{ panel: string; id?: string }>({
    id: 'ui.openPanel',
    label: 'Buka panel',
    run: ({ panel, id }, ctx) => {
      ctx.api.openPanel(panel, id);
    },
  });

  reg.register<{}>({
    id: 'ui.snapshot',
    label: 'Snapshot PNG',
    run: (_args, ctx) => {
      ctx.api.snapshot();
    },
  });
}
