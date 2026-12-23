/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  images: {
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
    // The widths of the generated files (lib/image-loader.ts); the last one is
    // the published original.
    imageSizes: [160, 240, 400],
    deviceSizes: [640, 800, 1200, 1600, 3840],
  },
};

export default nextConfig;
