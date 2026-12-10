  /* A deterministic spin in a dedicated renderer. The primary camera, its motion, view modes and
     active editing tools aren't commandeered, and WebM still records through its previous path. */
  let gifSpinHost = null;
  let gifSpinViewer = null;
  function resetGifSpinViewer(width = 4, height = 4) {
    if (!gifSpinHost) {
      gifSpinHost = document.createElement('div');
      gifSpinHost.className = 'gpv-export-surface';
      gifSpinHost.setAttribute('aria-hidden', 'true');
      root.append(gifSpinHost);
    }
    gifSpinHost.style.width = width + 'px';
    gifSpinHost.style.height = height + 'px';
    if (!gifSpinViewer) gifSpinViewer = $3Dmol.createViewer(gifSpinHost, viewerOptions());
    else {
      gifSpinViewer.removeAllLabels();
      gifSpinViewer.removeAllShapes();
      gifSpinViewer.removeAllModels();
      if (typeof gifSpinViewer.removeAllSurfaces === 'function') gifSpinViewer.removeAllSurfaces();
      gifSpinViewer.resize();
    }
    return gifSpinViewer;
  }

  async function downloadSpinGif() {
    const button = root.querySelector('#gpv-spin-gif');
    if (button.disabled) return;
    const shown = displayedEntries().filter(entry => entry.model);
    if (!shown.length) { announce('Show a model before exporting a spin GIF', 'error'); return; }
    if (exportRendering()) { announce('Wait for the other export to finish, then download the spin GIF', 'error'); return; }
    button.disabled = true;
    const done = setBusy('Rendering spin GIF…');
    const originalLabel = button.textContent;
    try {
      const width = 480;
      const stage = root.querySelector('#gpv-stage');
      const height = Math.min(460, Math.max(260, Math.round(width * stage.clientHeight / Math.max(1, stage.clientWidth))));
      const dimensions = { width, height, textScale: 1 };
      const frameCount = 36;
      const seconds = Number(root.querySelector('#gpv-video-length').value) || 5;
      const duration = seconds * 1000;
      const palette = figurePalette();
      const canvas = document.createElement('canvas');
      canvas.width = width;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      const wantsLegend = root.querySelector('#gpv-spin-gif-legend').checked;
      const legend = wantsLegend ? legendMetrics(ctx, 1, 'figure', false, width - 24) : null;
      /* Footer layout does not change as the structure turns. A very long legend can be exported
         separately rather than producing a giant multiframe file. */
      if (legend && legend.height > 240) throw new Error('the colour legend is too tall for a GIF; untick it and use Download legend key separately');
      const footerHeight = legend ? Math.ceil(legend.height + 24) : 0;
      canvas.height = height + footerHeight;
      ctx.fillStyle = palette.paper;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (legend) drawPlddtLegend(ctx, 12, height + 10 - legend.top, 1, palette, 'figure', false, false, width - 24);
      const target = resetGifSpinViewer(width, height);
      const current = viewer.getView().slice();
      target.setBackgroundColor(palette.paper, 1);
      if (typeof target.setProjection === 'function') target.setProjection(root.querySelector('#gpv-projection').value);
      applyViewStyle(target);
      const pending = shown.map(entry => {
        const model = target.addModel(entry.text, entry.format);
        adoptEntryAtoms(model.selectedAtoms({}), entry);
        return applyModelStyle(model, entry, target);
      });
      const ids = new Set(shown.map(entry => entry.id));
      /* Match the starting orientation, but fit once in the GIF's smaller aspect ratio around
         the structure itself so every frame spins about the same centre. */
      target.zoomTo();
      drawOverlays(target, ids, dimensions);
      await Promise.all(pending);
      target.zoomTo();
      const frame = target.getView().slice();
      for (let i = 4; i < 8; i += 1) frame[i] = current[i];
      target.setView(frame);
      const { GIFEncoder, quantize, applyPalette } = viewerGifEncoder;
      const gif = GIFEncoder();
      for (let i = 0; i < frameCount; i += 1) {
        if (i) target.rotate(360 / frameCount, 'y');
        target.render();
        const source = target.getCanvas();
        if (!source || !source.width || !source.height) throw new Error('the GIF renderer did not return a frame');
        ctx.fillStyle = palette.paper;
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(source, 0, 0, width, height);
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        const colors = quantize(pixels, 256);
        /* GIF delays are centiseconds, distributed so the complete loop matches Spin length. */
        const delay = 10 * (Math.round((i + 1) * duration / frameCount / 10) - Math.round(i * duration / frameCount / 10));
        gif.writeFrame(applyPalette(pixels, colors), width, canvas.height, { palette: colors, delay, repeat: 0 });
        if (i % 4 === 0) {
          button.textContent = 'Rendering ' + (i + 1) + ' / ' + frameCount + '…';
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
      gif.finish();
      downloadBlob(gif.bytes(), 'image/gif', 'protein-spin.gif');
      announce('Spin GIF downloaded · ' + frameCount + ' frames · ' + width + ' × ' + canvas.height + ' px' + (legend ? ' · colour legend included' : ''));
    } catch (error) {
      announce('Could not export spin GIF: ' + error.message, 'error');
    } finally {
      if (gifSpinViewer) resetGifSpinViewer();
      done();
      button.textContent = originalLabel;
      button.disabled = false;
    }
  }

  root.querySelector('#gpv-spin-gif').addEventListener('click', () => { void downloadSpinGif(); });
