import { defineConfig } from "vite";

/**
 * CSS is authored in Figma px. This PostCSS step turns every px value above 1 into rem (1rem = 16px at the
 * 1280 design width). On desktop <html> font-size scales with the viewport (see base.css), so the whole page
 * scales uniformly; below 1024 the root stays 16px, so rem = px for the mobile layout.
 * Hairlines (0.5–1px) stay in px. Media queries are untouched (they live in at-rule params, not declarations).
 */
const px2rem = {
  postcssPlugin: "px2rem",
  Declaration(decl: { value: string }) {
    if (!decl.value.includes("px")) return;
    decl.value = decl.value.replace(/(-?\d*\.?\d+)px\b/g, (m, n) => (Math.abs(+n) <= 1 ? m : `${+(+n / 16).toFixed(5)}rem`));
  },
};

export default defineConfig({
  // GitHub Pages serves the site from /<repo>/; the deploy workflow sets BASE_PATH
  base: process.env.BASE_PATH || "/",
  css: { postcss: { plugins: [px2rem as any] } },
  server: { port: 5190, host: true },
  build: { target: "es2020", assetsInlineLimit: 0 },
});
