import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Rayline Field — ระบบงานติดตั้งหน้างาน",
    short_name: "Rayline Field",
    description: "แอพทีมช่างหน้างานสำหรับรับใบสั่งงาน อัปเดตสถานะ ถ่ายรูป และปิดจ๊อบส่งมอบ",
    start_url: "/jobs",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f8fafc",
    theme_color: "#0f172a",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
    ],
  };
}
