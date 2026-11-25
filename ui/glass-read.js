// Kani's glass reader, a page that is never shown (main.js readGlassNow). It takes one frame of the whole desktop and
// hands back the part under a box (fractions of the desktop) as RGBA. Chromium captures on its own threads here;
// main.js used to call desktopCapturer.getSources, which held Kani's main process 0.4 to 0.7 s on every read, and
// nothing in the window answered meanwhile.
window.readBox = async (w, h, box) => {
  const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: 'screen:-1:0', maxWidth: w, maxHeight: h, maxFrameRate: 5 } } });
  const track = s.getVideoTracks()[0];
  try {
    const frames = new MediaStreamTrackProcessor({ track }).readable.getReader();
    const { value: frame } = await frames.read();
    try {
      const W = frame.displayWidth;
      const H = frame.displayHeight;
      const x = Math.max(0, Math.round(box[0] * W));
      const y = Math.max(0, Math.round(box[1] * H));
      const cw = Math.min(W - x, Math.round(box[2] * W));
      const ch = Math.min(H - y, Math.round(box[3] * H));
      if (cw < 1 || ch < 1) return null;
      const g = new OffscreenCanvas(cw, ch).getContext('2d', { willReadFrequently: true });
      g.drawImage(frame, x, y, cw, ch, 0, 0, cw, ch);
      return { w: cw, h: ch, px: g.getImageData(0, 0, cw, ch).data };
    } finally {
      frame.close();
      frames.cancel().catch(() => {});
    }
  } finally {
    track.stop();
  }
};
