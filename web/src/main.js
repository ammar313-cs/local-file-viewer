/**
 * @file The page entry point. It builds the controller and starts it.
 */

import { buildViewerApp } from './factories/app.factory.js';

buildViewerApp(window).start();

// Keep quick taps and keyboard activation visible after release, including on dynamically added controls.
document.addEventListener('click', event => {
  const control = event.target.closest?.('button, a[href], summary, select, input:is([type=button], [type=submit], [type=reset], [type=checkbox], [type=radio]), [role=button], [role=tab], [role=treeitem], .image-frame, .diagram-file');
  if (!control || control.matches(':disabled, [aria-disabled=true]') || !control.animate) return;
  control.animate([{ boxShadow: 'inset 0 0 0 2px currentColor', offset: 0 }, {}], { duration: 190, easing: 'ease-out' });
}, {capture: true});
