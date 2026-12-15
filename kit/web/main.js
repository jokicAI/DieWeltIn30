await document.fonts.load("bold 40px 'Archivo Black'");
// design v2 (2D, painted backgrounds) is the default; "engine": "3d" in episode.json uses the old toon world
const ep = await (await fetch("/work/episode.json")).json();
if (ep.engine === "3d") {
  const E = await import("./engine.js"); const N = await import("./news.js");
  await N.loadReporter(); const { total } = await N.loadEpisode();
  window.TOTAL = total; window.renderFrame = (f) => { N.frameState(f); E.render(); };
} else {
  const S = await import("./studio2d.js"); const { total } = await S.load();
  window.TOTAL = total; window.renderFrame = (f) => S.renderFrame(f);
}
window.ready = true;
