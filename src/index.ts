import { Activities } from './activities.js';
import { Console } from './console.js';
import { Panels } from './panels.js';
import { SDK_VERSION } from './core.js';

/** Browser-safe service namespace. Bot/Tricks are separate Node-only subpaths. */
export const Sharpy = Object.freeze({
  activities: Activities,
  console: Console,
  panels: Panels,
  version: SDK_VERSION,
});
export { Activities, ActivitiesService, Activity, ActivityBuilder } from './activities.js';
export { Console, ConsoleService, ConsoleScript } from './console.js';
export { Panels, PanelsService, PanelApp, PanelViewBuilder } from './panels.js';
export type { Locale, LocalizedText, Json } from './core.js';
