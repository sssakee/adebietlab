import type { MetadataRoute } from "next";

// Installable on a phone: Қырантай on the brand blue, opens straight into the lab.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ӘдебиетLab — қазақ әдебиеті зертханасы",
    short_name: "ӘдебиетLab",
    description: "Өлең өлшегіш, кейіпкер картасы, бәйге және ЖИ көмекшісі: 5–11-сыныпқа арналған әдебиет зертханасы.",
    lang: "kk",
    start_url: "/kiru",
    display: "standalone",
    background_color: "#f4f7ff",
    theme_color: "#0f5cf2",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
