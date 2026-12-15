await document.fonts.load("bold 40px 'Archivo Black'");
const E = await import("./engine.js");
const N = await import("./news.js");
await N.loadReporter();
const { total } = await N.loadEpisode();
window.TOTAL = total;
window.renderFrame = (f) => { N.frameState(f); E.render(); };
window.ready = true;
