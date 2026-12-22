import type { Metadata, Viewport } from "next";
import { Cairo, Readex_Pro, Geist, Geist_Mono, Inter } from "next/font/google";
import "./globals.css";
import { cn } from "cn";
import { getLocale } from "next-intl/server";
import { Providers } from "@/shared/providers";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  weight: ["400", "500", "600", "700", "800", "900"],
});

const readexPro = Readex_Pro({
  subsets: ["arabic", "latin"],
  variable: "--font-readex",
  weight: ["400", "500", "600", "700"],
});

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const viewport: Viewport = {
  themeColor: "#0B7B5E",
  width: "device-width",
  initialScale: 1,
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const isArabic = locale === "ar";

  const title = isArabic
    ? "ميدورا الدكتور إسلام شكري | عيادة جراحة المسالك البولية والتناسلية والذكورة"
    : "Medora Dr. Islam Shoukry | Urology & Andrology Specialist Clinic";

  const description = isArabic
    ? "عيادة د. إسلام شكري - أخصائي جراحة المسالك البولية والتناسلية والذكورة والعقم ومناظير الكلى والمثانة وتفتيت الحصوات. احجز موعدك الآن."
    : "Clinic of Dr. Islam Shoukry - Specialist in Urology, Andrology, Male Infertility, Kidney Stones, and Endoscopic Urology Surgeries.";

  return {
    title,
    description,
    keywords: isArabic
      ? [
          "د. إسلام شكري",
          "دكتور مسالك بولية",
          "جراحة المسالك البولية والتناسلية",
          "تفتيت الحصوات",
          "مناظير الكلى والحالب والمثانة",
          "أمراض الذكورة والعقم",
          "تضخم البروستاتا",
          "عيادة مسالك بولية",
        ]
      : [
          "Dr. Islam Shoukry",
          "Urology Clinic",
          "Urologist",
          "Kidney Stones",
          "Endoscopic Urology",
          "Prostate BPH",
          "Andrology & Infertility",
          "Varicocele",
        ],
    authors: [{ name: "د. إسلام شكري" }],
    creator: "د. إسلام شكري",
    publisher: "د. إسلام شكري",
    formatDetection: {
      telephone: true,
      email: true,
      address: true,
    },
    openGraph: {
      type: "website",
      locale: isArabic ? "ar_EG" : "en_US",
      url: "/",
      title,
      description,
      siteName: isArabic ? "ميدورا الدكتور إسلام شكري" : "Medora Dr. Islam Shoukry",
      images: [
        {
          url: "/profile-doctor.png",
          width: 1008,
          height: 1420,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/profile-doctor.png"],
    },
    icons: {
      icon: "/favicon.ico",
    },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={cn("h-full", "antialiased", "scroll-smooth", cairo.variable, readexPro.variable, "font-sans", geistSans.variable, geistMono.variable)}
    >
      <body className="min-h-full flex flex-col" dir={locale === "ar" ? "rtl" : "ltr"}>
        <Providers locale={locale}>{children}</Providers>
      </body>
    </html>
  );
}
