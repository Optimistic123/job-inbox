import type { ReactNode } from "react";
import "./globals.css";

export const metadata = {
  title: "Job Inbox — LinkedIn job alerts",
  description:
    "Read-only Gmail ingest of LinkedIn job alerts. Rank remote or relocation-abroad roles. Open Easy Apply in your own LinkedIn tab.",
};

export const dynamic = "force-dynamic";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Source+Sans+3:wght@400;600;650&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
