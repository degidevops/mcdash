// Titik masuk actions: satu registry global + helper dispatch.
// app.ts memanggil registerAllActions(api) sekali saat init; tes Node
// memakai api palsu.

import { state } from '../state/chart-state.js';
import { ActionRegistry, type ActionApi, type DispatchOptions } from './registry.js';
import { registerViewActions } from './view.js';
import { registerDrawingActions } from './drawing.js';
import { registerChartActions } from './chart.js';
import { registerUiActions } from './ui.js';

export const registry = new ActionRegistry(state);
export const history = registry.history;

export function registerAllActions(api: ActionApi): void {
  registry.setApi(api);
  registerViewActions(registry);
  registerDrawingActions(registry);
  registerChartActions(registry);
  registerUiActions(registry);
}

export function dispatch<A>(id: string, args: A, opts?: DispatchOptions): void {
  registry.dispatch(id, args, opts);
}

export function beginGroup(key: string, label: string): void {
  registry.beginGroup(key, label);
}

export function endGroup(key: string): void {
  registry.endGroup(key);
}

export type { ActionApi, DispatchOptions } from './registry.js';
