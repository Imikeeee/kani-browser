export default {
  build: { chunkSizeWarningLimit: 800 },
  // the playground loads Kani's own ui/roll.js and ui/pairs.js
  server: { fs: { allow: ['..'] } },
};
