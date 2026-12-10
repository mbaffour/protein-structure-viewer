  /* ---------- Drawing on the figure: arrows, lines, boxes, ellipses, brackets and text ----------
     The Draw toolbar over the stage draws by dragging, anywhere, the way a slide editor does. Every
     shape is one record in drawnShapes (00):

       { id, kind, fixed, points, w, h, color, width, dashed, head, text }

     kind is arrow, line, text, box, ellipse or bracket. An arrow or a line has two points, its ends;
     every other kind has one, its centre, and a size: w × h for a box or an ellipse, and for a bracket
     the signed step from its first end to its second.

     A shape is pinned to the molecule unless `fixed`. A pinned point is a model-space position { x, y,
     z } on the plane through the atom under the pointer (the scene centre over empty space) facing the
     camera, so it turns and zooms with the structure; an arrow or line end released on an atom also
     carries that atom (`atom`, an atomReference) and stays on it through a superposition, a scene and a
     share link. A pinned shape's size is in ångström measured in the screen plane at its centre, so a
     box drawn at one zoom keeps its screen shape, grows and shrinks with the zoom, and never skews
     when the molecule turns: the shape is flat on the screen, only its centre is in the model.
     A fixed shape is in figure coordinates instead: each point a fraction of the frame's width and
     height ({ fx, fy }), so a callout in a corner stays in that corner in a panel of any shape, and its
     size a fraction of the frame's height, so a box never stretches when an export is wider than the
     stage.

     One pure function turns a resolved shape into drawing primitives in frame pixels, and two painters
     draw those: the SVG painter for the screen's overlay, the SVG export and the HTML report (which
     carries the functions' own source), and the canvas painter for every raster export. Screen and
     files agree because they are the same primitives. Shapes are annotations, not data groups: they
     never enter the legend or the key. */

  const drawToolNames = { select: 'Select', arrow: 'Arrow', line: 'Line', text: 'Text', box: 'Box', ellipse: 'Ellipse', bracket: 'Bracket' };
  const drawKinds = ['arrow', 'line', 'text', 'box', 'ellipse', 'bracket'];
  const drawWidthNames = { thin: 'Thin', medium: 'Medium', thick: 'Thick' };
  /* An end let go within this many pixels of an atom is put on that atom. */
  const drawSnapPixels = 10;
  let drawTool = 'select';
  let drawBarOpen = false;
  let drawSelectedId = null;
  let drawDefaults = { color: '#111827', width: 'medium', dashed: false, head: 'end', fixed: false };
  let drawGesture = null;
  let drawTextEditor = null;
  let drawVersion = 0;
  let drawFrame = 0;
  let drawRenderedKey = '';
  let nextDrawingId = 1;
  /* While a PDF renders, the strokes of the shapes are handed to the PDF writer as vector paths
     instead of being painted into its image (33 pdfFromImage); their text stays in the image, as
     every other text in that PDF is. Null otherwise. */
  let drawingVectorHold = null;
  /* The last press on a shape, to tell a double press on text (drawPointerDown). */
  let drawLastPress = null;

  /* ---- The pure part: shape → primitives → SVG. No reference to anything outside them, because the
     HTML report runs these same functions from their source (35 reportTemplate). ---- */

  /* `shape` has its points resolved: model positions { x, y, z } for a pinned shape, fractions for a
     fixed one, and `look` (drawingTextLook) for text. `project` takes a model position to frame
     pixels; `perAngstrom` gives the frame's pixels per ångström at a model position. */
  function drawingResolve(shape, project, perAngstrom, frame, textSize, font) {
    const at = point => (shape.fixed ? { x: point.fx * frame.width, y: point.fy * frame.height } : project(point));
    const unit = shape.fixed ? frame.height : perAngstrom(shape.points[0]) || 1;
    let points = shape.points.map(at);
    if (shape.kind === 'bracket') {
      const half = { x: (shape.w || 0) * unit / 2, y: (shape.h || 0) * unit / 2 };
      points = [{ x: points[0].x - half.x, y: points[0].y - half.y }, { x: points[0].x + half.x, y: points[0].y + half.y }];
    }
    const strokes = { thin: 1.5, medium: 2.5, thick: 4 };
    return {
      kind: shape.kind, points, w: Math.abs(shape.w || 0) * unit, h: Math.abs(shape.h || 0) * unit,
      color: shape.color, stroke: strokes[shape.width] || strokes.medium, dashed: shape.dashed === true, head: shape.head === 'both' ? 'both' : 'end',
      text: String(shape.text || ''), size: textSize, font, look: shape.look || null
    };
  }

  /* A resolved shape as primitives at `scale` (the figure's text scale: 1 on screen). Strokes and
     arrowheads grow with the scale, as a measurement's line does, so a 300 dpi export prints them at
     the weight the screen shows. */
  function drawingPrimitives(item, scale) {
    const width = item.stroke * scale;
    const dash = item.dashed ? [width * 3 + 2 * scale, width * 2 + 2 * scale] : null;
    const out = [];
    const toward = (from, to, distance) => { const dx = to.x - from.x; const dy = to.y - from.y; const length = Math.hypot(dx, dy) || 1; return { x: from.x + dx / length * distance, y: from.y + dy / length * distance }; };
    const pathOf = points => out.push({ type: 'path', points, color: item.color, width, dash });
    if (item.kind === 'arrow' || item.kind === 'line') {
      const a = item.points[0]; const b = item.points[1];
      if (item.kind !== 'arrow') { pathOf([a, b]); return out; }
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const head = Math.min(Math.max(8 * scale, width * 3.5), length * (item.head === 'both' ? 0.45 : 0.9));
      const headAt = (tip, from) => {
        const base = toward(tip, from, head); const dx = tip.x - base.x; const dy = tip.y - base.y; const unitLength = Math.hypot(dx, dy) || 1; const half = head * 0.5;
        return [tip, { x: base.x - dy / unitLength * half, y: base.y + dx / unitLength * half }, { x: base.x + dy / unitLength * half, y: base.y - dx / unitLength * half }];
      };
      const heads = [headAt(b, a)];
      if (item.head === 'both') heads.push(headAt(a, b));
      /* The shaft ends inside the head, where the head is wider than the shaft and its round cap. */
      pathOf([item.head === 'both' ? toward(a, b, head * 0.6) : a, toward(b, a, head * 0.6)]);
      heads.forEach(points => out.push({ type: 'polygon', points, color: item.color }));
      return out;
    }
    if (item.kind === 'bracket') {
      const [a, b] = item.points;
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      /* The ticks stand on the left of the direction it was drawn in: drawn downwards it reads "[",
         drawn upwards "]" — drag the other way to turn it round. */
      const tick = Math.min(length * 0.3, 7 * scale + width * 1.5);
      const n = { x: (b.y - a.y) / length, y: -(b.x - a.x) / length };
      pathOf([{ x: a.x + n.x * tick, y: a.y + n.y * tick }, a, b, { x: b.x + n.x * tick, y: b.y + n.y * tick }]);
      return out;
    }
    const centre = item.points[0];
    if (item.kind === 'box') { out.push({ type: 'rect', x: centre.x - item.w / 2, y: centre.y - item.h / 2, w: item.w, h: item.h, color: item.color, width, dash }); return out; }
    if (item.kind === 'ellipse') { out.push({ type: 'ellipse', cx: centre.x, cy: centre.y, rx: item.w / 2, ry: item.h / 2, color: item.color, width, dash }); return out; }
    if (item.kind === 'text') {
      const lines = item.text.split('\n');
      const measure = drawingPrimitives.measure || (drawingPrimitives.measure = document.createElement('canvas').getContext('2d'));
      measure.font = '500 ' + item.size + 'px ' + item.font;
      const widest = Math.max(...lines.map(line => measure.measureText(line).width), item.size * 0.5);
      const step = item.size * 1.25;
      const box = { w: widest + item.size * 0.9, h: lines.length * step + item.size * 0.35 };
      box.x = centre.x - box.w / 2; box.y = centre.y - box.h / 2;
      const look = item.look || { boxed: true, outlined: false, paper: '#ffffff', ink: item.color, border: item.color, halo: '#ffffff' };
      out.push({ type: 'text', x: centre.x, y: centre.y, lines, ys: lines.map((line, index) => centre.y - (lines.length - 1) * step / 2 + index * step), size: item.size, font: item.font, box, look, borderWidth: Math.max(1, scale) });
    }
    return out;
  }

  function drawingSvgMarkup(primitives) {
    const n = value => String(Math.round(value * 100) / 100);
    const escape = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const stroke = p => ' fill="none" stroke="' + p.color + '" stroke-width="' + n(p.width) + '"' + (p.dash ? ' stroke-dasharray="' + p.dash.map(n).join(' ') + '"' : '') + ' stroke-linecap="' + (p.dash ? 'butt' : 'round') + '" stroke-linejoin="round"';
    return primitives.map(p => {
      if (p.type === 'path') return '<path d="M' + p.points.map(q => n(q.x) + ' ' + n(q.y)).join(' L') + '"' + stroke(p) + '/>';
      if (p.type === 'polygon') return '<polygon points="' + p.points.map(q => n(q.x) + ',' + n(q.y)).join(' ') + '" fill="' + p.color + '"/>';
      if (p.type === 'rect') return '<rect x="' + n(p.x) + '" y="' + n(p.y) + '" width="' + n(p.w) + '" height="' + n(p.h) + '"' + stroke(p) + '/>';
      if (p.type === 'ellipse') return '<ellipse cx="' + n(p.cx) + '" cy="' + n(p.cy) + '" rx="' + n(p.rx) + '" ry="' + n(p.ry) + '"' + stroke(p) + '/>';
      if (p.type !== 'text') return '';
      const look = p.look;
      const box = look.boxed ? '<rect x="' + n(p.box.x) + '" y="' + n(p.box.y) + '" width="' + n(p.box.w) + '" height="' + n(p.box.h) + '" rx="' + n(p.size * 0.3) + '" fill="' + look.paper + '" fill-opacity="0.88" stroke="' + look.border + '" stroke-width="' + n(p.borderWidth) + '"/>' : '';
      /* Outlined text: a halo in the paper colour under the glyphs (paint-order), as the labels draw it. */
      /* Its width is the labels' halo rule (03 textHaloWidth, 2.55.0): three tenths of the size, at least 2 px. */
      const halo = look.outlined ? ' stroke="' + look.halo + '" stroke-width="' + n(Math.max(2, p.size * 0.3)) + '" stroke-linejoin="round" paint-order="stroke"' : '';
      const spans = p.lines.map((line, index) => '<tspan x="' + n(p.x) + '" y="' + n(p.ys[index]) + '">' + escape(line || ' ') + '</tspan>').join('');
      return '<g class="drawn-text">' + box + '<text text-anchor="middle" dominant-baseline="central" font-family="' + escape(p.font) + '" font-size="' + n(p.size) + '" font-weight="500" fill="' + look.ink + '"' + halo + '>' + spans + '</text></g>';
    }).join('');
  }

  /* ---- The canvas painter: the same primitives into a PNG, TIFF, JPEG, WebP or PDF image. ---- */
  function paintDrawingPrimitives(context, primitives) {
    primitives.forEach(p => {
      context.save();
      if (p.type === 'polygon') {
        context.fillStyle = p.color; context.beginPath();
        p.points.forEach((q, index) => (index ? context.lineTo(q.x, q.y) : context.moveTo(q.x, q.y)));
        context.closePath(); context.fill(); context.restore(); return;
      }
      if (p.type !== 'text') {
        context.strokeStyle = p.color; context.lineWidth = p.width; context.setLineDash(p.dash || []);
        context.lineCap = p.dash ? 'butt' : 'round'; context.lineJoin = 'round'; context.beginPath();
        if (p.type === 'path') p.points.forEach((q, index) => (index ? context.lineTo(q.x, q.y) : context.moveTo(q.x, q.y)));
        else if (p.type === 'rect') context.rect(p.x, p.y, p.w, p.h);
        else if (p.type === 'ellipse') context.ellipse(p.cx, p.cy, Math.max(0, p.rx), Math.max(0, p.ry), 0, 0, Math.PI * 2);
        context.stroke(); context.restore(); return;
      }
      const look = p.look;
      if (look.boxed) {
        const { x, y, w, h } = p.box; const r = Math.min(p.size * 0.3, w / 2, h / 2);
        context.beginPath(); context.moveTo(x + r, y); context.arcTo(x + w, y, x + w, y + h, r); context.arcTo(x + w, y + h, x, y + h, r); context.arcTo(x, y + h, x, y, r); context.arcTo(x, y, x + w, y, r); context.closePath();
        context.globalAlpha = 0.88; context.fillStyle = look.paper; context.fill(); context.globalAlpha = 1;
        context.strokeStyle = look.border; context.lineWidth = p.borderWidth; context.stroke();
      }
      context.font = '500 ' + p.size + 'px ' + p.font; context.textAlign = 'center'; context.textBaseline = 'middle';
      p.lines.forEach((line, index) => {
        if (look.outlined) { context.strokeStyle = look.halo; context.lineWidth = Math.max(2, p.size * 0.3); context.lineJoin = 'round'; context.strokeText(line, p.x, p.ys[index]); }
        context.fillStyle = look.ink; context.fillText(line, p.x, p.ys[index]);
      });
      context.restore();
    });
  }

  /* ---- Resolving records against a viewer ---- */

  /* How drawn text looks: the global label style (labelStyle, 03) — boxed in the paper colour with a
     border in the text's colour, plain, or outlined with a halo in the figure's paper colour (white
     when the background is transparent). A style that draws no box and is not Plain text is read as
     outlined. */
  /* The join with the label styles (03 labelStyle): a style with a `halo` is Outlined text (2.55.0
     labels), one with a background is Boxed, anything else Plain. Before Outlined exists, an unboxed
     style that is not Plain is drawn outlined in the paper colour, so the two branches agree once merged. */
  function drawingTextLook(color) {
    const style = labelStyle(null, { color });
    const boxed = style.showBackground !== false;
    const plain = root.querySelector('#gpv-label-style').value === 'plain';
    const halo = style.halo || figurePalette().paper;
    return { boxed, outlined: !boxed && (Boolean(style.halo) || !plain), paper: style.backgroundColor, ink: style.fontColor, border: style.borderColor, halo };
  }

  /* A pinned point's model position: its atom's when it has one still loaded, else its own. */
  function drawingPointModel(point) {
    const atom = point.atom ? resolvePoint(point.atom) : null;
    return atom ? { x: atom.x, y: atom.y, z: atom.z } : { x: point.x, y: point.y, z: point.z };
  }

  /* The ids of the models a shape's atom ends are on (ends whose model is gone count as free). */
  function drawingModels(shape) {
    return [...new Set(shape.points.filter(point => point.atom && entryById(point.atom.entryId)).map(point => point.atom.entryId))];
  }

  /* Whether a view showing `shownIds` draws a shape: a shape with an end on an atom where that atom's
     model is shown — as a measurement is (04 measurementDrawnIn) — and any other shape everywhere, since
     it marks a place in the scene rather than in one model. So a per-model panel figure shows an arrow
     on chain A's residue in that model's panel only, and a free box in every panel. */
  function drawingDrawnIn(shape, shownIds) {
    return drawingModels(shape).every(id => shownIds.has(id));
  }

  function drawingResolveFor(shape, target, frame, scale) {
    const project = projectorFor(target);
    const resolved = { ...shape, points: shape.fixed ? shape.points : shape.points.map(drawingPointModel), look: shape.kind === 'text' ? drawingTextLook(shape.color) : null };
    return drawingResolve(resolved, project, point => pixelsPerAngstrom(target, point), frame, figureBodyPx(scale), figureFont());
  }

  /* Every shape a view draws, as primitives in its frame: the screen (frame = the canvas) or an export
     panel (frame = the plan). */
  function drawingPrimitivesFor(target, shownIds, frame, scale) {
    if (!drawnShapes.length || !target || typeof target.modelToScreen !== 'function') return [];
    return drawnShapes.filter(shape => drawingDrawnIn(shape, shownIds)).flatMap(shape => drawingPrimitives(drawingResolveFor(shape, target, frame, scale), scale));
  }

  /* ---- Exports ---- */

  /* Read by renderPublicationImage and renderEntryImage (31, 33) straight after the render, while the
     export viewer still has the panel's camera. The scale is the panel's text scale, the one its
     labels and measurement lines are drawn at (03 drawOverlays). */
  function drawingExportPrimitives(target, shownIds, dimensions) {
    const scale = dimensions && dimensions.textScale ? dimensions.textScale : 1;
    return drawingPrimitivesFor(target, shownIds, { width: dimensions.width, height: dimensions.height }, scale);
  }

  /* The rendered image with the shapes painted over it, at the image's own pixels (3Dmol hands back
     twice the plan; the drawing is scaled to match, so the strokes are as sharp as the molecule). */
  async function paintDrawingsOn(uri, dimensions, primitives) {
    let painted = primitives;
    if (Array.isArray(drawingVectorHold)) {
      drawingVectorHold.length = 0;
      primitives.filter(p => p.type !== 'text').forEach(p => drawingVectorHold.push(p));
      painted = primitives.filter(p => p.type === 'text');
      if (!painted.length) return uri;
    }
    const image = await loadImage(uri);
    const canvas = document.createElement('canvas'); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    context.scale(canvas.width / Math.max(1, dimensions.width), canvas.height / Math.max(1, dimensions.height));
    paintDrawingPrimitives(context, painted);
    return canvas.toDataURL('image/png');
  }

  /* The shapes of one panel as vector SVG, for overlaySvg (34). */
  function drawingSvgFor(target, shownIds, dimensions) {
    const primitives = drawingExportPrimitives(target, shownIds, dimensions);
    return primitives.length ? '<g class="drawings">' + drawingSvgMarkup(primitives) + '</g>' : '';
  }

  /* The shapes as PDF path operators, in plan pixels with y downwards; the caller sets the matrix. */
  function drawingPdfOperators(primitives) {
    const n = value => String(Math.round(value * 1000) / 1000);
    const rgb = hex => { const value = /^#[0-9a-f]{6}$/i.test(hex || '') ? parseInt(hex.slice(1), 16) : 0; return [value >> 16 & 255, value >> 8 & 255, value & 255].map(channel => n(channel / 255)).join(' '); };
    const ops = [];
    primitives.forEach(p => {
      if (p.type === 'polygon') { ops.push(rgb(p.color) + ' rg', p.points.map((q, index) => n(q.x) + ' ' + n(q.y) + (index ? ' l' : ' m')).join(' ') + ' h f'); return; }
      if (p.type === 'text') return;
      ops.push(rgb(p.color) + ' RG', n(p.width) + ' w', '[' + (p.dash || []).map(n).join(' ') + '] 0 d', (p.dash ? '0' : '1') + ' J 1 j');
      if (p.type === 'path') ops.push(p.points.map((q, index) => n(q.x) + ' ' + n(q.y) + (index ? ' l' : ' m')).join(' ') + ' S');
      else if (p.type === 'rect') ops.push(n(p.x) + ' ' + n(p.y) + ' ' + n(p.w) + ' ' + n(p.h) + ' re S');
      else if (p.type === 'ellipse') {
        const k = 0.5522847498; const { cx, cy, rx, ry } = p;
        ops.push(n(cx + rx) + ' ' + n(cy) + ' m '
          + n(cx + rx) + ' ' + n(cy + ry * k) + ' ' + n(cx + rx * k) + ' ' + n(cy + ry) + ' ' + n(cx) + ' ' + n(cy + ry) + ' c '
          + n(cx - rx * k) + ' ' + n(cy + ry) + ' ' + n(cx - rx) + ' ' + n(cy + ry * k) + ' ' + n(cx - rx) + ' ' + n(cy) + ' c '
          + n(cx - rx) + ' ' + n(cy - ry * k) + ' ' + n(cx - rx * k) + ' ' + n(cy - ry) + ' ' + n(cx) + ' ' + n(cy - ry) + ' c '
          + n(cx + rx * k) + ' ' + n(cy - ry) + ' ' + n(cx + rx) + ' ' + n(cy - ry * k) + ' ' + n(cx + rx) + ' ' + n(cy) + ' c S');
      }
    });
    return ops.join('\n');
  }

  /* What the HTML report draws: every shape with its points as model positions (its atoms' where it
     has them) or fractions, its look, and the models whose panels draw it (none: every panel). A shape
     on a model the report leaves out is left out. */
  function drawingReportItems(chosen) {
    const names = new Map(chosen.map(entry => [entry.id, entry.name]));
    return drawnShapes.map(shape => {
      const models = drawingModels(shape);
      if (models.some(id => !names.has(id))) return null;
      return { kind: shape.kind, fixed: shape.fixed === true, points: shape.fixed ? shape.points.map(point => ({ fx: point.fx, fy: point.fy })) : shape.points.map(drawingPointModel), w: shape.w || 0, h: shape.h || 0, color: shape.color, width: shape.width, dashed: shape.dashed === true, head: shape.head, text: shape.text || '', look: shape.kind === 'text' ? drawingTextLook(shape.color) : null, models: models.map(id => names.get(id)) };
    }).filter(Boolean);
  }

  /* The report's copy of the drawing code: the pure functions above, from their own source. */
  function drawingReportCode() {
    return [screenAxisInModelSpace, drawingResolve, drawingPrimitives, drawingSvgMarkup].map(fn => fn.toString()).join('\n');
  }

  /* ---- Scenes, share links, the session ---- */

  const drawRound = (value, places) => Math.round(Number(value) * 10 ** places) / 10 ** places;

  /* A shape in a scene. An end on an atom names its model as every record does; when the scene leaves
     that model out (a share link of some models) the end keeps its position and loses the atom. */
  function sceneDrawings(keep = () => true) {
    return drawnShapes.map(shape => ({
      kind: shape.kind, ...(shape.fixed ? { fixed: true } : {}),
      points: shape.points.map(point => {
        if (shape.fixed) return { fx: drawRound(point.fx, 4), fy: drawRound(point.fy, 4) };
        const at = drawingPointModel(point);
        const entry = point.atom ? entryById(point.atom.entryId) : null;
        const atom = entry && keep(entry.id) ? point.atom : null;
        return { x: drawRound(at.x, 3), y: drawRound(at.y, 3), z: drawRound(at.z, 3), ...(atom ? { atom: { model: entry.name, chain: atom.chain, resi: atom.resi, ...(atom.icode ? { icode: atom.icode } : {}), atom: atom.atom, index: atom.index } } : {}) };
      }),
      ...(shape.kind === 'arrow' || shape.kind === 'line' || shape.kind === 'text' ? {} : { w: drawRound(shape.w, 4), h: drawRound(shape.h, 4) }),
      color: shape.color, width: shape.width,
      ...(shape.dashed ? { dashed: true } : {}),
      ...(shape.kind === 'arrow' && shape.head === 'both' ? { head: 'both' } : {}),
      ...(shape.kind === 'text' ? { text: shape.text } : {})
    }));
  }

  /* A scene's shapes, read as everything in a scene is read: a known kind, finite numbers, a hex colour
     and a known width, or the shape is left out. A scene without `drawings` (any before 2.55.0) has none. */
  function readSceneDrawings(list, byName) {
    if (!Array.isArray(list)) return [];
    return list.slice(0, 500).map(record => {
      if (!record || !drawKinds.includes(record.kind)) return null;
      const fixed = record.fixed === true;
      const wanted = record.kind === 'arrow' || record.kind === 'line' ? 2 : 1;
      const finite = value => value !== null && value !== '' && Number.isFinite(Number(value));
      const points = (Array.isArray(record.points) ? record.points : []).slice(0, wanted).map(point => {
        if (!point) return null;
        if (fixed) return finite(point.fx) && finite(point.fy) ? { fx: Number(point.fx), fy: Number(point.fy) } : null;
        if (!['x', 'y', 'z'].every(axis => finite(point[axis]))) return null;
        const made = { x: Number(point.x), y: Number(point.y), z: Number(point.z) };
        const entry = point.atom && byName.get(point.atom.model);
        if (entry && finite(point.atom.resi)) {
          const icode = typeof point.atom.icode === 'string' ? point.atom.icode.slice(0, 4) : '';
          made.atom = { entryId: entry.id, chain: String(point.atom.chain || ''), resi: Number(point.atom.resi), ...(icode ? { icode } : {}), atom: String(point.atom.atom || ''), index: Number.isInteger(point.atom.index) ? point.atom.index : null };
        }
        return made;
      });
      if (points.length !== wanted || points.some(point => !point)) return null;
      const text = record.kind === 'text' ? String(record.text || '').slice(0, 300) : '';
      if (record.kind === 'text' && !text.trim()) return null;
      return {
        id: nextDrawingId++, kind: record.kind, fixed, points,
        w: finite(record.w) ? Number(record.w) : 0, h: finite(record.h) ? Number(record.h) : 0,
        color: /^#[0-9a-f]{6}$/i.test(record.color || '') ? record.color : drawDefaults.color,
        width: drawWidthNames[record.width] ? record.width : 'medium',
        dashed: record.dashed === true, head: record.head === 'both' ? 'both' : 'end', text
      };
    }).filter(Boolean);
  }

  /* After the shapes were replaced whole — undo, a scene, a session, Clear all. */
  function drawingsReplaced() {
    if (drawSelectedId !== null && !drawnShapes.some(shape => shape.id === drawSelectedId)) drawSelectedId = null;
    nextDrawingId = Math.max(nextDrawingId, ...drawnShapes.map(shape => shape.id + 1));
    closeDrawTextEditor(false);
    renderDrawingList(); syncDrawBar(); drawChanged();
  }

  /* ---- The screen ---- */

  function drawLayer() { return root.querySelector('#gpv-draw-layer'); }
  function drawStageCanvas() {
    const stage = root.querySelector('#gpv-stage');
    return (typeof viewer.getCanvas === 'function' && viewer.getCanvas()) || stage.querySelector('canvas') || stage;
  }
  /* The overlay lies exactly on the 3D canvas, so its pixels are the canvas's (projectorFor). */
  function drawFrameRect() {
    const pane = drawLayer().parentElement.getBoundingClientRect();
    const rect = drawStageCanvas().getBoundingClientRect();
    return { left: rect.left - pane.left, top: rect.top - pane.top, width: rect.width, height: rect.height, pageLeft: rect.left + window.scrollX, pageTop: rect.top + window.scrollY };
  }

  function drawingById(id) { return drawnShapes.find(shape => shape.id === id) || null; }
  function drawSelected() { return drawSelectedId === null ? null : drawingById(drawSelectedId); }

  function drawChanged() {
    drawVersion += 1;
    if (!drawFrame) drawFrame = requestAnimationFrame(drawLoop);
  }

  /* The overlay follows the camera: once a frame it asks whether the view, the canvas or the shapes
     changed, and redraws only then. It runs while there is something to draw or the toolbar is open. */
  function drawLoop() {
    drawFrame = 0;
    const layer = drawLayer(); if (!layer) return;
    /* Measuring, drawing atom to atom and Drag to select want the clicks the overlay would take. */
    const passive = Boolean(annotationActive || measurementActive || boxSelectMode);
    if (drawTool !== 'select' && passive) setDrawTool('select');
    layer.classList.toggle('is-passive', passive);
    const live = drawnShapes.length || drawBarOpen || drawGesture;
    if (!live) { if (layer.innerHTML) { layer.innerHTML = ''; drawRenderedKey = ''; } renderDrawPanels(false); return; }
    const frame = drawFrameRect();
    const view = typeof viewer.getView === 'function' ? viewer.getView() : [];
    const background = backgroundSpec();
    const key = [view.map(value => Math.round(value * 1e6)).join(','), Math.round(frame.left), Math.round(frame.top), Math.round(frame.width), Math.round(frame.height), drawVersion, root.querySelector('#gpv-label-style').value, background.color, background.alpha, figureFont(), displayedEntries().map(entry => entry.id).join(','), drawPanelsKey()].join('|');
    if (key !== drawRenderedKey) { drawRenderedKey = key; renderDrawLayer(frame); renderDrawPanels(true); }
    drawFrame = requestAnimationFrame(drawLoop);
  }

  /* The synchronized multi-view's other panels draw the shapes too, read-only, each in its own camera
     and for its own model — the rule a per-model export panel follows (drawingDrawnIn) — so the screen
     shows what the export will. They are edited on the first panel, the one the toolbar sits on. */
  function drawPanelsKey() {
    if (!root.querySelector('#gpv-view-grid.is-comparing')) return '';
    return comparePanels.map(panel => panel.entryId + ':' + (panel.stage ? panel.stage.clientWidth + 'x' + panel.stage.clientHeight : '')).join(',');
  }
  function renderDrawPanels(on) {
    const comparing = on && Boolean(root.querySelector('#gpv-view-grid.is-comparing'));
    comparePanels.forEach(panel => {
      if (!panel.stage) return;
      let layer = panel.stage.querySelector(':scope > svg.gpv-draw-panel');
      const canvas = panel.stage.querySelector('canvas');
      const primitives = comparing && panel.viewer && canvas ? drawingPrimitivesFor(panel.viewer, new Set([panel.entryId]), { width: canvas.clientWidth, height: canvas.clientHeight }, 1) : [];
      if (!primitives.length) { if (layer) layer.remove(); return; }
      if (!layer) { layer = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); layer.setAttribute('class', 'gpv-draw-panel'); layer.setAttribute('aria-hidden', 'true'); panel.stage.append(layer); }
      const stageRect = panel.stage.getBoundingClientRect(); const rect = canvas.getBoundingClientRect();
      Object.assign(layer.style, { position: 'absolute', pointerEvents: 'none', overflow: 'visible', left: (rect.left - stageRect.left - panel.stage.clientLeft) + 'px', top: (rect.top - stageRect.top - panel.stage.clientTop) + 'px', width: rect.width + 'px', height: rect.height + 'px' });
      layer.innerHTML = drawingSvgMarkup(primitives);
    });
  }

  /* The outline a pointer can catch: each primitive drawn again, transparent and wide, so a thin line
     is easy to pick up while the inside of a box still turns the molecule. */
  function drawingHitMarkup(primitives) {
    const n = value => String(Math.round(value * 100) / 100);
    const wide = ' fill="none" stroke="transparent" stroke-width="12"';
    return primitives.map(p => {
      if (p.type === 'text') return '<rect class="gpv-draw-hit" x="' + n(p.box.x) + '" y="' + n(p.box.y) + '" width="' + n(p.box.w) + '" height="' + n(p.box.h) + '" fill="transparent"/>';
      if (p.type === 'path') return '<path class="gpv-draw-hit" d="M' + p.points.map(q => n(q.x) + ' ' + n(q.y)).join(' L') + '"' + wide + '/>';
      if (p.type === 'polygon') return '<polygon class="gpv-draw-hit" points="' + p.points.map(q => n(q.x) + ',' + n(q.y)).join(' ') + '" fill="transparent"/>';
      if (p.type === 'rect') return '<rect class="gpv-draw-hit" x="' + n(p.x) + '" y="' + n(p.y) + '" width="' + n(p.w) + '" height="' + n(p.h) + '"' + wide + '/>';
      if (p.type === 'ellipse') return '<ellipse class="gpv-draw-hit" cx="' + n(p.cx) + '" cy="' + n(p.cy) + '" rx="' + n(p.rx) + '" ry="' + n(p.ry) + '"' + wide + '/>';
      return '';
    }).join('');
  }

  /* Where a resolved shape's handles are: an arrow's, a line's or a bracket's two ends, a box's or an
     ellipse's four corners; text has none (it moves whole, and a double-click edits it). */
  function drawingHandles(item) {
    if (item.kind === 'arrow' || item.kind === 'line' || item.kind === 'bracket') return item.points.map(point => ({ x: point.x, y: point.y }));
    if (item.kind === 'box' || item.kind === 'ellipse') {
      const c = item.points[0]; const w = item.w / 2; const h = item.h / 2;
      return [{ x: c.x - w, y: c.y - h }, { x: c.x + w, y: c.y - h }, { x: c.x + w, y: c.y + h }, { x: c.x - w, y: c.y + h }];
    }
    return [];
  }

  function drawScreenShown() { return new Set(displayedEntries().map(entry => entry.id)); }

  function renderDrawLayer(frame = drawFrameRect()) {
    const layer = drawLayer();
    Object.assign(layer.style, { left: frame.left + 'px', top: frame.top + 'px', width: frame.width + 'px', height: frame.height + 'px' });
    layer.setAttribute('viewBox', '0 0 ' + Math.max(1, frame.width) + ' ' + Math.max(1, frame.height));
    layer.classList.toggle('is-drawing', drawTool !== 'select');
    const shown = drawScreenShown(); const size = { width: frame.width, height: frame.height };
    const editing = drawTextEditor ? drawTextEditor.id : null;
    const parts = [];
    drawnShapes.forEach(shape => {
      if (shape.id === editing || !drawingDrawnIn(shape, shown)) return;
      const item = drawingResolveFor(shape, viewer, size, 1);
      const primitives = drawingPrimitives(item, 1);
      const selected = shape.id === drawSelectedId;
      parts.push('<g class="gpv-drawn' + (selected ? ' is-selected' : '') + '" data-draw-id="' + shape.id + '" data-draw-kind="' + shape.kind + '">' + drawingSvgMarkup(primitives) + drawingHitMarkup(primitives) + '</g>');
      if (!selected) return;
      const text = primitives.find(p => p.type === 'text');
      if (text) parts.push('<rect class="gpv-draw-outline" x="' + (text.box.x - 3) + '" y="' + (text.box.y - 3) + '" width="' + (text.box.w + 6) + '" height="' + (text.box.h + 6) + '" fill="none"/>');
      drawingHandles(item).forEach((point, index) => parts.push('<rect class="gpv-draw-handle" data-handle="' + index + '" x="' + (point.x - 5) + '" y="' + (point.y - 5) + '" width="10" height="10" rx="2"/>'));
    });
    const gesture = drawGesture;
    if (gesture && gesture.preview) parts.push('<g class="gpv-draw-preview">' + drawingSvgMarkup(drawingPrimitives(drawingResolveFor(gesture.preview, viewer, size, 1), 1)) + '</g>');
    if (gesture && gesture.snap) parts.push('<circle class="gpv-draw-snap" cx="' + gesture.snap.x + '" cy="' + gesture.snap.y + '" r="7"/>');
    layer.innerHTML = parts.join('');
  }

  /* ---- From the screen to a record ---- */

  /* The model point on the plane through `anchor` facing the camera that is drawn at (x, y) of the
     canvas. A plane facing the camera projects without distortion even in perspective, so the scale
     measured at the anchor holds across it and this is exact, not an estimate. */
  function drawUnproject(x, y, anchor) {
    const project = projectorFor(viewer);
    const view = viewer.getView();
    const right = screenAxisInModelSpace(view, { x: 1, y: 0, z: 0 }); const up = screenAxisInModelSpace(view, { x: 0, y: 1, z: 0 });
    const perAngstrom = pixelsPerAngstrom(viewer, anchor) || 20;
    const at = project(anchor);
    const dx = (x - at.x) / perAngstrom; const dy = (y - at.y) / perAngstrom;
    return { x: anchor.x + right.x * dx - up.x * dy, y: anchor.y + right.y * dx - up.y * dy, z: anchor.z + right.z * dx - up.z * dy };
  }

  /* The atom an end let go at (x, y) of the canvas goes onto: the one under the pointer when it is
     drawn within drawSnapPixels of it, else none. */
  function drawSnapAt(x, y, frame) {
    const hit = pickAtomAt(frame.pageLeft + x, frame.pageTop + y);
    if (!hit) return null;
    const at = projectorFor(viewer)({ x: hit.atom.x, y: hit.atom.y, z: hit.atom.z });
    return Math.hypot(at.x - x, at.y - y) <= drawSnapPixels ? { entry: hit.entry, atom: hit.atom, x: at.x, y: at.y } : null;
  }

  /* The depth a free point is put at: `fallback` (a point's old place while it is moved), else the
     atom under the pointer, else the scene centre. */
  function drawDepthAt(x, y, frame, fallback = null) {
    if (fallback) return fallback;
    const hit = pickAtomAt(frame.pageLeft + x, frame.pageTop + y);
    if (hit) return { x: hit.atom.x, y: hit.atom.y, z: hit.atom.z };
    return sceneCentre() || { x: 0, y: 0, z: 0 };
  }

  function drawPinnedPoint(x, y, frame, snap = null, fallback = null) {
    if (snap) return { x: snap.atom.x, y: snap.atom.y, z: snap.atom.z, atom: atomReference(snap.entry, snap.atom) };
    return drawUnproject(x, y, drawDepthAt(x, y, frame, fallback));
  }

  /* A shape from a drag a → b on the canvas, in the toolbar's current settings. */
  function drawShapeFromDrag(kind, a, b, frame, snaps = {}) {
    const fixed = drawDefaults.fixed;
    const base = { id: 0, kind, fixed, color: drawDefaults.color, width: drawDefaults.width, dashed: kind === 'text' ? false : drawDefaults.dashed, head: drawDefaults.head, text: '', w: 0, h: 0 };
    const fixedPoint = point => ({ fx: point.x / Math.max(1, frame.width), fy: point.y / Math.max(1, frame.height) });
    if (kind === 'arrow' || kind === 'line') {
      return { ...base, points: fixed ? [fixedPoint(a), fixedPoint(b)] : [drawPinnedPoint(a.x, a.y, frame, snaps.start), drawPinnedPoint(b.x, b.y, frame, snaps.end)] };
    }
    const centre = kind === 'text' ? a : { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const point = fixed ? fixedPoint(centre) : drawPinnedPoint(centre.x, centre.y, frame);
    const unit = fixed ? Math.max(1, frame.height) : pixelsPerAngstrom(viewer, point) || 20;
    const dx = b.x - a.x; const dy = b.y - a.y;
    const size = kind === 'bracket' ? { w: dx / unit, h: dy / unit } : kind === 'text' ? { w: 0, h: 0 } : { w: Math.abs(dx) / unit, h: Math.abs(dy) / unit };
    return { ...base, points: [point], ...size };
  }

  /* A shape as canvas pixels now: what moving, reshaping and switching between pinned and fixed work in. */
  function drawScreenGeometry(shape, frame) {
    return drawingResolveFor(shape, viewer, { width: frame.width, height: frame.height }, 1);
  }

  /* Writes canvas-pixel geometry back into a shape, pinned or fixed as the shape now is. A pinned point
     keeps the depth it had; one that had none (a fixed shape being pinned) takes the depth of the atom
     under it, or the scene centre's. options.keep leaves an end as it is, options.snaps puts an end on
     an atom. */
  function drawPlaceGeometry(shape, geometry, frame, options = {}) {
    const fixed = shape.fixed;
    const fixedPoint = point => ({ fx: point.x / Math.max(1, frame.width), fy: point.y / Math.max(1, frame.height) });
    const old = shape.points.map(point => (!fixed && point && Number.isFinite(point.x) ? drawingPointModel(point) : null));
    if (shape.kind === 'arrow' || shape.kind === 'line') {
      shape.points = geometry.points.map((point, index) => {
        if (fixed) return fixedPoint(point);
        if (options.keep && options.keep[index]) return shape.points[index];
        return drawPinnedPoint(point.x, point.y, frame, options.snaps ? options.snaps[index] : null, old[index]);
      });
      return;
    }
    let centre = geometry.points[0]; let w = geometry.w; let h = geometry.h;
    if (shape.kind === 'bracket') {
      const [a, b] = geometry.points;
      centre = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; w = b.x - a.x; h = b.y - a.y;
    }
    const point = fixed ? fixedPoint(centre) : drawPinnedPoint(centre.x, centre.y, frame, null, old[0]);
    const unit = fixed ? Math.max(1, frame.height) : pixelsPerAngstrom(viewer, point) || 20;
    shape.points = [point];
    if (shape.kind !== 'text') { shape.w = w / unit; shape.h = h / unit; }
  }

  /* Geometry moved by (dx, dy) pixels, or with one handle at (x, y). */
  function drawMovedGeometry(geometry, dx, dy) {
    return { ...geometry, points: geometry.points.map(point => ({ x: point.x + dx, y: point.y + dy })) };
  }
  function drawReshapedGeometry(kind, geometry, handle, x, y) {
    if (kind === 'arrow' || kind === 'line' || kind === 'bracket') {
      const points = geometry.points.map(point => ({ ...point })); points[handle] = { x, y };
      return { ...geometry, points };
    }
    const opposite = drawingHandles(geometry)[(handle + 2) % 4];
    return { ...geometry, points: [{ x: (opposite.x + x) / 2, y: (opposite.y + y) / 2 }], w: Math.abs(x - opposite.x), h: Math.abs(y - opposite.y) };
  }

  /* ---- Selecting and editing ---- */

  function selectDrawing(id, announceIt = false) {
    drawSelectedId = id;
    /* A shape and a label are never both the one the keys act on. */
    if (id !== null && activeCanvasText()) clearActiveText();
    syncDrawBar(); drawChanged();
    const shape = id === null ? null : drawingById(id);
    if (announceIt && shape) updateStatus(drawingSummary(shape) + ' selected · drag to move it, its handles to reshape it, arrow keys nudge it, Delete removes it');
  }

  function drawingSummary(shape) {
    if (shape.kind === 'text') return 'Text “' + clipText(shape.text.replace(/\n/g, ' '), 40) + '”' + (shape.fixed ? ' · fixed on the figure' : '');
    const ends = shape.points.map(point => (point.atom ? resolvePoint(point.atom) : null)).filter(Boolean).map(atom => residueName(atom, 'list') + ' ' + atom.atom);
    return drawToolNames[shape.kind] + (shape.fixed ? ' · fixed on the figure' : ends.length ? ' · on ' + ends.join(' and ') : ' · pinned to the molecule');
  }

  function removeDrawing(id) {
    const shape = drawingById(id); if (!shape) return;
    remember('drawn ' + drawToolNames[shape.kind].toLowerCase() + ' removal');
    drawnShapes = drawnShapes.filter(item => item.id !== id);
    if (drawSelectedId === id) drawSelectedId = null;
    renderDrawingList(); syncDrawBar(); drawChanged();
    updateStatus(drawToolNames[shape.kind] + ' removed');
  }

  function nudgeSelectedDrawing(dx, dy) {
    const shape = drawSelected(); if (!shape) return;
    const frame = drawFrameRect();
    remember('drawn ' + drawToolNames[shape.kind].toLowerCase() + ' nudge');
    drawPlaceGeometry(shape, drawMovedGeometry(drawScreenGeometry(shape, frame), dx, dy), frame);
    renderDrawingList(); drawChanged();
    updateStatus(drawToolNames[shape.kind] + ' moved ' + (dx ? Math.abs(dx) + ' px ' + (dx > 0 ? 'right' : 'left') : Math.abs(dy) + ' px ' + (dy > 0 ? 'down' : 'up')));
  }

  /* Fixed on the figure ↔ pinned to the molecule, without the shape moving on screen. */
  function setDrawingFixed(shape, fixed) {
    if (shape.fixed === fixed) return;
    const frame = drawFrameRect();
    const geometry = drawScreenGeometry(shape, frame);
    shape.fixed = fixed;
    drawPlaceGeometry(shape, geometry, frame);
  }

  /* ---- The toolbar ---- */

  function setDrawTool(tool) {
    drawTool = drawToolNames[tool] ? tool : 'select';
    if (drawTool !== 'select') {
      /* One mode at a time: a draw tool takes the clicks the other modes wait for. */
      if (annotationActive) toggleAnnotating(false);
      if (measurementActive) toggleMeasurement();
      if (boxSelectMode) setBoxSelectMode(false);
      cancelMeasureTo(false);
      closeLabelEditor(false);
      drawSelectedId = null;
    }
    syncDrawBar(); drawChanged();
  }

  function setDrawBarOpen(open) {
    if (open && !structures.length) { updateStatus('Load a model first — then Draw puts arrows, boxes and text on it'); return; }
    drawBarOpen = open;
    if (!open) { closeDrawTextEditor(true); drawTool = 'select'; drawSelectedId = null; }
    root.querySelector('#gpv-draw-bar').hidden = !open;
    root.querySelector('#gpv-draw').setAttribute('aria-pressed', String(open));
    syncDrawBar(); drawChanged();
    updateStatus(open ? 'Draw: pick Arrow, Line, Text, Box, Ellipse or Bracket and drag on the structure · Esc goes back to Select' : 'Draw toolbar closed · what is drawn stays; a click on a shape still selects it');
  }

  /* The toolbar shows the selected shape's settings and edits them in place; with nothing selected it
     shows, and sets, those the next shape is drawn with. */
  function syncDrawBar() {
    const bar = root.querySelector('#gpv-draw-bar'); if (!bar) return;
    bar.querySelectorAll('[data-draw-tool]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.drawTool === drawTool)));
    const shape = drawSelected();
    const settings = shape || drawDefaults;
    const kind = shape ? shape.kind : drawTool;
    const color = root.querySelector('#gpv-draw-color'); if (color.value !== settings.color) color.value = settings.color;
    root.querySelector('#gpv-draw-width').value = settings.width;
    root.querySelector('#gpv-draw-width').disabled = kind === 'text';
    const dashed = root.querySelector('#gpv-draw-dashed'); dashed.setAttribute('aria-pressed', String(settings.dashed === true)); dashed.disabled = kind === 'text';
    const head = root.querySelector('#gpv-draw-head'); head.value = settings.head === 'both' ? 'both' : 'end'; head.disabled = kind !== 'arrow';
    root.querySelector('#gpv-draw-fixed').checked = settings.fixed === true;
    root.querySelector('#gpv-draw-delete').disabled = !shape;
    root.querySelector('#gpv-draw-target').textContent = shape ? drawingSummary(shape) : drawTool === 'select' ? 'Nothing selected' : 'New ' + drawToolNames[drawTool].toLowerCase();
  }

  /* A toolbar control: the selected shape's setting, one undo step; or the next shape's. */
  function drawSetting(field, value, words) {
    const shape = drawSelected();
    if (!shape) { drawDefaults = { ...drawDefaults, [field]: value }; syncDrawBar(); return; }
    remember('drawn shape ' + words);
    if (field === 'fixed') setDrawingFixed(shape, value); else shape[field] = value;
    renderDrawingList(); syncDrawBar(); drawChanged();
    updateStatus(drawToolNames[shape.kind] + ' ' + words);
  }

  /* ---- Text: placed by a click with Text, typed in a box at that place, edited by a double-click ---- */

  function openDrawTextEditor(at, shape = null) {
    closeDrawTextEditor(true);
    const frame = drawFrameRect();
    const editor = document.createElement('textarea');
    editor.className = 'form-control gpv-draw-text-editor'; editor.id = 'gpv-draw-text-editor'; editor.rows = 2; editor.maxLength = 300;
    editor.value = shape ? shape.text : '';
    editor.setAttribute('aria-label', 'Text to draw on the figure — Enter finishes, Shift + Enter starts a new line, Esc cancels');
    editor.placeholder = 'Type, then Enter';
    editor.style.left = (frame.left + at.x) + 'px'; editor.style.top = (frame.top + at.y) + 'px';
    editor.style.fontFamily = figureFont();
    drawLayer().parentElement.append(editor);
    drawTextEditor = { element: editor, at, id: shape ? shape.id : null };
    editor.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); closeDrawTextEditor(true); }
      else if (event.key === 'Escape') { event.preventDefault(); closeDrawTextEditor(false); }
    });
    editor.addEventListener('blur', () => { if (drawTextEditor && drawTextEditor.element === editor) closeDrawTextEditor(true); });
    drawChanged();
    editor.focus();
  }

  function closeDrawTextEditor(commit) {
    const editing = drawTextEditor; if (!editing) return;
    drawTextEditor = null;
    const text = editing.element.value.replace(/\s+$/, '').replace(/^\s*\n/, '').slice(0, 300);
    editing.element.remove();
    drawChanged();
    if (!commit) { updateStatus(editing.id === null ? 'Text not placed' : 'Text left as it was'); return; }
    const shape = editing.id === null ? null : drawingById(editing.id);
    if (shape) {
      if (!text.trim()) { removeDrawing(shape.id); return; }
      if (text !== shape.text) { remember('drawn text edit'); shape.text = text; renderDrawingList(); syncDrawBar(); updateStatus('Text changed'); }
      return;
    }
    if (editing.id !== null || !text.trim()) return;
    remember('drawn text');
    const made = drawShapeFromDrag('text', editing.at, editing.at, drawFrameRect());
    made.id = nextDrawingId++; made.text = text;
    drawnShapes.push(made);
    drawSelectedId = made.id;
    if (drawTool === 'text') drawTool = 'select';
    renderDrawingList(); syncDrawBar();
    updateStatus('Text placed · double-click it to edit, drag to move it');
  }

  /* ---- The pointer on the overlay ---- */

  function drawLocal(event, frame) {
    return { x: event.clientX - (frame.pageLeft - window.scrollX), y: event.clientY - (frame.pageTop - window.scrollY) };
  }

  function drawPointerDown(event) {
    if (event.button !== 0) return;
    const layer = drawLayer(); const frame = drawFrameRect(); const at = drawLocal(event, frame);
    const handle = event.target instanceof Element ? event.target.closest('[data-handle]') : null;
    const group = event.target instanceof Element ? event.target.closest('[data-draw-id]') : null;
    if (drawTextEditor) closeDrawTextEditor(true);
    if (drawTool === 'select' && !handle && !group) return;
    event.preventDefault(); event.stopPropagation();
    /* The cancelled press would not move the focus, so it is put on the view: the shape's keys
       (Delete, the arrows) then reach it rather than whatever control was last used. */
    root.querySelector('#gpv-stage').focus({ preventScroll: true });
    try { layer.setPointerCapture(event.pointerId); } catch { /* capture is optional */ }
    closeLabelEditor(false);
    if (drawTool !== 'select') {
      const kind = drawTool;
      const snap = (kind === 'arrow' || kind === 'line') && !drawDefaults.fixed ? drawSnapAt(at.x, at.y, frame) : null;
      drawGesture = { type: 'draw', kind, start: snap ? { x: snap.x, y: snap.y } : at, startSnap: snap, frame, moved: false, preview: null, snap };
      drawChanged();
      return;
    }
    const shape = handle ? drawSelected() : drawingById(Number(group.dataset.drawId));
    if (!shape) return;
    /* A second press on the same text soon after the first edits it. Told here rather than by dblclick:
       the first press redraws the layer (selection handles), so the two clicks land on different
       elements and the browser never joins them into a double-click. */
    const last = drawLastPress; drawLastPress = { id: shape.id, time: event.timeStamp, x: at.x, y: at.y };
    if (shape.kind === 'text' && !handle && last && last.id === shape.id && event.timeStamp - last.time < 500 && Math.hypot(at.x - last.x, at.y - last.y) < 6) {
      drawLastPress = null; selectDrawing(shape.id);
      openDrawTextEditor(drawScreenGeometry(shape, frame).points[0], shape);
      return;
    }
    if (shape.id !== drawSelectedId) selectDrawing(shape.id);
    drawGesture = { type: handle ? 'handle' : 'move', id: shape.id, handle: handle ? Number(handle.dataset.handle) : null, start: at, frame, moved: false, geometry: drawScreenGeometry(shape, frame), snap: null };
  }

  function drawPointerMove(event) {
    const gesture = drawGesture; if (!gesture) return;
    event.preventDefault(); event.stopPropagation();
    const at = drawLocal(event, gesture.frame);
    if (gesture.type === 'draw') {
      const snap = (gesture.kind === 'arrow' || gesture.kind === 'line') && !drawDefaults.fixed ? drawSnapAt(at.x, at.y, gesture.frame) : null;
      gesture.snap = snap;
      const end = snap ? { x: snap.x, y: snap.y } : at;
      if (Math.hypot(end.x - gesture.start.x, end.y - gesture.start.y) >= 4) gesture.moved = true;
      if (gesture.moved && gesture.kind !== 'text') gesture.preview = drawShapeFromDrag(gesture.kind, gesture.start, end, gesture.frame, { start: gesture.startSnap, end: snap });
      drawChanged();
      return;
    }
    const shape = drawingById(gesture.id); if (!shape) return;
    const dx = at.x - gesture.start.x; const dy = at.y - gesture.start.y;
    if (!gesture.moved && Math.hypot(dx, dy) < 3) return;
    /* The undo step is taken on the first real move, not on the press, so a click that only selects
       leaves no empty step behind. */
    if (!gesture.moved) { remember('drawn ' + drawToolNames[shape.kind].toLowerCase() + (gesture.type === 'handle' ? ' reshape' : ' move')); gesture.moved = true; }
    if (gesture.type === 'move') drawPlaceGeometry(shape, drawMovedGeometry(gesture.geometry, dx, dy), gesture.frame);
    else {
      const endpoint = shape.kind === 'arrow' || shape.kind === 'line';
      const snap = endpoint && !shape.fixed ? drawSnapAt(at.x, at.y, gesture.frame) : null;
      gesture.snap = snap;
      const to = snap ? { x: snap.x, y: snap.y } : at;
      const keep = endpoint ? shape.points.map((point, index) => index !== gesture.handle) : null;
      const snaps = endpoint ? shape.points.map((point, index) => (index === gesture.handle ? snap : null)) : null;
      drawPlaceGeometry(shape, drawReshapedGeometry(shape.kind, gesture.geometry, gesture.handle, to.x, to.y), gesture.frame, { keep, snaps });
    }
    drawChanged();
  }

  function drawPointerUp(event) {
    const gesture = drawGesture; if (!gesture) return;
    drawGesture = null;
    if (event) { event.preventDefault(); event.stopPropagation(); }
    if (gesture.type === 'draw') {
      if (!event) { drawChanged(); return; }
      if (gesture.kind === 'text') { openDrawTextEditor(gesture.start); return; }
      if (!gesture.moved || !gesture.preview) { drawChanged(); updateStatus('Drag to draw the ' + drawToolNames[gesture.kind].toLowerCase() + ' — press where it starts and let go where it ends'); return; }
      remember('drawn ' + drawToolNames[gesture.kind].toLowerCase());
      const made = { ...gesture.preview, id: nextDrawingId++ };
      drawnShapes.push(made);
      /* As in a slide editor: back to Select with the new shape selected, ready to adjust. */
      drawTool = 'select'; drawSelectedId = made.id;
      renderDrawingList(); syncDrawBar(); drawChanged();
      const snapped = made.points.filter(point => point.atom).length;
      updateStatus(drawToolNames[made.kind] + ' drawn' + (snapped ? ' · ' + (snapped === 2 ? 'both ends' : 'one end') + ' on an atom' : '') + (made.fixed ? ' · fixed on the figure' : ' · pinned to the molecule') + ' · Undo takes it away');
      return;
    }
    const shape = drawingById(gesture.id);
    if (gesture.moved && shape) { renderDrawingList(); updateStatus(drawToolNames[shape.kind] + (gesture.type === 'handle' ? ' reshaped' : ' moved') + (gesture.snap ? ' · end on ' + residueName(gesture.snap.atom, 'list') + ' ' + gesture.snap.atom.atom : '')); }
    else if (shape) selectDrawing(shape.id, true);
    drawChanged();
  }

  /* Keys: Esc leaves the tool, then the selection; with a shape selected Delete or Backspace removes
     it and the arrows nudge it (Shift: 10 px). Taken in the capture phase, ahead of the page's own
     shortcuts (41), so the arrows move the shape rather than step to another model. */
  function drawKeydown(event) {
    if (!drawBarOpen && drawSelectedId === null) return;
    const target = event.target;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (target instanceof Element && (target.matches('input:not([type=checkbox]):not([type=color]):not([type=button]), select, textarea, [contenteditable]') || target.closest('#gpv-label-editor, #gpv-box-popover, dialog[open]'))) return;
    const stop = () => { event.preventDefault(); event.stopImmediatePropagation(); };
    /* The selected shape's keys are taken only from the view, the toolbar or the list of shapes: a tab,
       the splitter, a slider or the sequence letters keep their own arrows, Delete and Enter. */
    const ours = !(target instanceof Element) || target === document.body || target === document.documentElement || Boolean(target.closest('#gpv-stage, #gpv-draw-bar, #gpv-drawing-list, #gpv-draw, #gpv-draw-open'));
    if (event.key === 'Escape') {
      if (drawGesture) { drawGesture = null; stop(); drawChanged(); return; }
      if (drawTool !== 'select') { setDrawTool('select'); stop(); updateStatus('Draw: Select · click a shape to edit it'); return; }
      if (drawSelectedId !== null && ours) { selectDrawing(null); stop(); updateStatus('No shape selected'); }
      return;
    }
    if (drawSelectedId === null || !ours) return;
    if (event.key === 'Delete' || event.key === 'Backspace') { stop(); removeDrawing(drawSelectedId); return; }
    /* Enter edits the selected text from the keyboard, as a double-click does. */
    const selected = drawSelected();
    if (event.key === 'Enter' && selected && selected.kind === 'text' && !(target instanceof Element && target.closest('button, a, summary'))) { stop(); openDrawTextEditor(drawScreenGeometry(selected, drawFrameRect()).points[0], selected); return; }
    const step = event.shiftKey ? 10 : 1;
    const moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) { stop(); nudgeSelectedDrawing(moves[event.key][0], moves[event.key][1]); }
  }

  /* ---- Annotate → Figure annotations: every drawn shape, so one off screen can be found ---- */

  function renderDrawingList() {
    const list = root.querySelector('#gpv-drawing-list'); if (!list) return;
    const kept = rememberListFocus(list);
    list.replaceChildren();
    drawnShapes.forEach(shape => {
      const row = document.createElement('div'); row.className = 'gpv-entry'; row.dataset.rowId = String(shape.id);
      const swatch = document.createElement('i'); swatch.className = 'gpv-swatch'; swatch.style.background = shape.color;
      const name = document.createElement('span'); name.className = 'gpv-entry-name'; name.textContent = drawingSummary(shape);
      const select = document.createElement('button'); select.className = 'btn btn-ghost'; select.type = 'button'; select.textContent = 'Select'; select.dataset.control = 'select';
      select.setAttribute('aria-label', 'Select the ' + drawingSummary(shape));
      select.addEventListener('click', () => {
        if (!drawBarOpen) setDrawBarOpen(true);
        setDrawTool('select'); selectDrawing(shape.id, true);
        if (!drawingDrawnIn(shape, drawScreenShown())) updateStatus(drawingSummary(shape) + ' selected · it is on a model that is not shown');
      });
      const remove = document.createElement('button'); remove.className = 'btn btn-ghost'; remove.type = 'button'; remove.textContent = 'Remove'; remove.dataset.control = 'remove';
      remove.setAttribute('aria-label', 'Remove the ' + drawingSummary(shape));
      remove.addEventListener('click', () => removeDrawing(shape.id));
      row.append(swatch, name, select, remove); list.append(row);
    });
    root.querySelector('#gpv-drawing-empty').hidden = drawnShapes.length > 0;
    restoreListFocus(list, kept);
  }

  /* ---- Wiring (43) ---- */

  function watchDrawing() {
    const layer = drawLayer();
    layer.addEventListener('pointerdown', drawPointerDown);
    layer.addEventListener('pointermove', drawPointerMove);
    layer.addEventListener('pointerup', drawPointerUp);
    layer.addEventListener('pointercancel', () => drawPointerUp(null));
    /* A press on the structure or a label leaves the shape selection, as a click beside a shape does
       in a slide editor. */
    root.querySelector('#gpv-stage').addEventListener('pointerdown', () => { if (drawSelectedId !== null) selectDrawing(null); }, true);
    window.addEventListener('keydown', drawKeydown, true);
    /* Opened, the keyboard is put on the toolbar's current tool, so Tab walks its controls next. */
    root.querySelector('#gpv-draw').addEventListener('click', () => { setDrawBarOpen(!drawBarOpen); if (drawBarOpen) root.querySelector('[data-draw-tool="' + drawTool + '"]').focus(); });
    root.querySelector('#gpv-draw-open').addEventListener('click', () => { setDrawBarOpen(true); if (drawBarOpen) root.querySelector('[data-draw-tool="arrow"]').focus(); });
    root.querySelector('#gpv-draw-close').addEventListener('click', () => { setDrawBarOpen(false); root.querySelector('#gpv-draw').focus(); });
    root.querySelectorAll('[data-draw-tool]').forEach(button => button.addEventListener('click', () => {
      setDrawTool(button.dataset.drawTool);
      updateStatus(drawTool === 'select' ? 'Draw: Select · click a shape to edit it' : drawToolNames[drawTool] + ': ' + (drawTool === 'text' ? 'click where the text goes' : 'drag on the structure') + (drawTool === 'arrow' || drawTool === 'line' ? ' — an end let go on an atom stays on it' : '') + ' · Esc goes back to Select');
    }));
    const color = root.querySelector('#gpv-draw-color');
    color.addEventListener('input', () => {
      const shape = drawSelected();
      if (!shape) { drawDefaults = { ...drawDefaults, color: color.value }; return; }
      if (!color.dataset.remembered) { remember('drawn shape colour'); color.dataset.remembered = '1'; }
      shape.color = color.value; renderDrawingList(); drawChanged();
    });
    color.addEventListener('change', () => { const had = color.dataset.remembered; delete color.dataset.remembered; if (had) updateStatus('Colour changed to ' + colourName(color.value)); });
    root.querySelector('#gpv-draw-width').addEventListener('change', event => drawSetting('width', event.target.value, drawWidthNames[event.target.value].toLowerCase()));
    root.querySelector('#gpv-draw-dashed').addEventListener('click', () => { const settings = drawSelected() || drawDefaults; drawSetting('dashed', !settings.dashed, settings.dashed ? 'solid' : 'dashed'); });
    root.querySelector('#gpv-draw-head').addEventListener('change', event => drawSetting('head', event.target.value, event.target.value === 'both' ? 'with heads at both ends' : 'with a head at the end'));
    root.querySelector('#gpv-draw-fixed').addEventListener('change', event => drawSetting('fixed', event.target.checked, event.target.checked ? 'fixed on the figure' : 'pinned to the molecule'));
    root.querySelector('#gpv-draw-delete').addEventListener('click', () => { if (drawSelectedId !== null) removeDrawing(drawSelectedId); });
    new ResizeObserver(() => drawChanged()).observe(root.querySelector('#gpv-stage'));
    renderDrawingList(); syncDrawBar();
  }

  /* For the regression suite (43, with ?debug=1). */
  function drawDebugHooks() {
    return {
      drawnShapes: () => JSON.parse(JSON.stringify(drawnShapes)), drawSelected: () => drawSelectedId, drawTool: () => drawTool,
      drawScreenGeometry: id => { const shape = drawingById(id); return shape ? JSON.parse(JSON.stringify(drawScreenGeometry(shape, drawFrameRect()))) : null; },
      drawFrameRect, drawingExportPrimitives, drawingReportItems: () => drawingReportItems(structures), sceneDrawings: () => sceneDrawings()
    };
  }
