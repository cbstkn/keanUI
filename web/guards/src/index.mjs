/**
 * `@keanui/ui-guards`: the guards of a component gallery, parameterised by its address and its screens, so that a
 * gallery in any framework is held to the same checks with no guard code of its own.
 *
 *   const gallery = defineGallery({ build: 'dist-test/browser', screens: SCREENS, playground: PLAYGROUND, … });
 *   accessibility(gallery);   // in test/accessibility.e2e.test.mjs; one test file per guard, so they run in parallel
 */
export {
  address,
  AXE,
  BRANDS,
  defineGallery,
  DESKTOP,
  DEVICES,
  installed,
  LOCALES,
  PHONE,
  PHONE_SCREEN,
  pool,
  runs,
  screenshotFolder,
  settle,
  startGallery,
  TEXT_SIZES,
  THEMES,
  VARIANTS,
  visit,
} from './gallery.mjs';
export { ANGULAR_CODE, PLAYGROUND, SCREENS } from './screens.mjs';
export { galleryServer } from './serve.mjs';
export { comparePictures, compareRuns, compareTrees, holdTrees, pictures, readTrees } from './compare.mjs';
export { kept, recordTrees, steady, treeLooks } from './record.mjs';
export { accessibility } from './guards/accessibility.mjs';
export { cascade } from './guards/cascade.mjs';
export { catalogue, CATALOGUE_STATE } from './guards/catalogue.mjs';
export { contrast } from './guards/contrast.mjs';
export { engines } from './guards/engines.mjs';
export { keyboard } from './guards/keyboard.mjs';
export { layout } from './guards/layout.mjs';
export { messages } from './guards/messages.mjs';
export { playground } from './guards/playground.mjs';
export { sheets } from './guards/sheets.mjs';
export { states } from './guards/states.mjs';
export { trees } from './guards/trees.mjs';
