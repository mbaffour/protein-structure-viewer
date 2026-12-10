  /* Save the primary stage directly, without fitting a second camera or laying out its text again.
     Labels, callouts and annotations are part of the 3Dmol canvas; editing controls are not. */
  root.querySelector('#gpv-save-view-png').addEventListener('click', () => {
    if (!displayedEntries().some(entry => entry.model)) {
      announce('Show a model before saving the view', 'error');
      return;
    }
    try {
      viewer.render();
      const canvas = viewer.getCanvas();
      const png = viewer.pngURI();
      if (!canvas.width || !canvas.height || !png.startsWith('data:image/png;base64,')) {
        throw new Error('the primary canvas did not return a PNG');
      }
      const link = document.createElement('a');
      link.href = png;
      link.download = 'protein-current-view.png';
      link.click();
      announce('Current view PNG downloaded · ' + canvas.width + ' × ' + canvas.height + ' px');
    } catch (error) {
      announce('Could not save the current view: ' + error.message, 'error');
    }
  });
