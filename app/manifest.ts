import type { MetadataRoute } from "next";

// 让手机浏览器可以「添加到主屏幕」,以独立窗口打开。
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "词境",
    short_name: "词境",
    start_url: "/studio",
    display: "standalone",
    background_color: "#F7F7FA",
    theme_color: "#F7F7FA",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
