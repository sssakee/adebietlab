import { cookies } from "next/headers";
import { BarChart3, FolderOpen, LayoutDashboard, PieChart, Shuffle, Users, Wand2 } from "lucide-react";
import { Notices } from "@/components/Notices";
import { requireRole } from "@/lib/auth";
import { Shell } from "@/components/Shell";
import type { TourStep } from "@/components/Tour";

const NAV = [
  { href: "/mugalim", label: "Шолу", short: "Шолу", icon: <LayoutDashboard />, exact: true },
  { href: "/mugalim/synyptar", label: "Сыныптарым", short: "Сынып", icon: <Users /> },
  {
    href: "/mugalim/zhasau", label: "Тапсырма жасау", short: "Жасау", icon: <Wand2 />,
    sub: [{ href: "/mugalim/zhasau", label: "Сабақ тапсырмасы" }, { href: "/mugalim/zhasau/bzhb", label: "БЖБ" }, { href: "/mugalim/zhasau/tzhb", label: "ТЖБ" }],
  },
  { href: "/mugalim/bank", label: "Тапсырмалар банкі", short: "Банк", icon: <FolderOpen /> },
  { href: "/mugalim/toptar", label: "Топқа бөлу", short: "Топ", icon: <Shuffle /> },
  { href: "/mugalim/natizheler", label: "Нәтижелер", short: "Нәтиже", icon: <BarChart3 /> },
  { href: "/mugalim/analitika", label: "Аналитика", short: "Талдау", icon: <PieChart /> },
];

const nav = (href: string) => `nav a[href="${href}"]`;
const TOUR: TourStep[] = [
  { title: "Қош келдіңіз!", text: "ӘдебиетLab-тың негізгі бөлімдерін бір минутта көрсетейін." },
  { target: nav("/mugalim/synyptar"), title: "Сыныптарым", text: "Сынып ашыңыз. Жүйе 6 таңбалы код береді, оқушылар сол кодпен кіреді." },
  { target: nav("/mugalim/zhasau"), title: "Тапсырма жасау", text: "Өз материалыңызды жүктеңіз. ЖИ тапсырма құрастырады, сіз тексеріп бекітесіз." },
  { target: nav("/mugalim/bank"), title: "Тапсырмалар банкі", text: "Бекітілген жинақтар осында. Оларды сыныпқа мерзімімен бересіз." },
  { target: nav("/mugalim/toptar"), title: "Топқа бөлу", text: "Оқушылардың атын енгізіп, бір басумен топқа бөлесіз. ЖИ тақырыпқа сай топ атауы мен рөлдерін ұсынады, карточкаларды басып шығарасыз." },
  { target: nav("/mugalim/natizheler"), title: "Нәтижелер", text: "Кім қай тапсырмада қиналғанын кестеден көресіз. Жұмыстарды ЖИ бірден тексеріп, пікір жазады, ал сіз нәтижені бақылап, қажет болса өзгертесіз." },
  { target: nav("/mugalim/analitika"), title: "Аналитика", text: "Қай шығарма мен дағды қиын, кім артта қалып жатқаны себебімен көрінеді." },
  { target: "[data-tour=sound]", title: "Дыбыс пен әуен", text: "Батырма дыбысын осы батырмамен қосасыз. Жанындағы «Әуен» фондық домбыра әуенін өшіреді не қосады. Нұсқаулықты «?» батырмасымен қайта ашасыз." },
];

export default async function TeacherLayout({ children }: LayoutProps<"/mugalim">) {
  const u = await requireRole("teacher");
  const compact = (await cookies()).get("density")?.value !== "roomy";
  return (
    <Shell tour={{ key: "al_tour_teacher", steps: TOUR }} nav={NAV} subtitle="Мұғалім панелі" aside={<Notices teacherId={u.id} />} compact={compact} user={{ name: u.full_name, note: "Қазақ әдебиеті, 5–11 сынып" }}>
      {children}
    </Shell>
  );
}
