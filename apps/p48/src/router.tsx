import { type SectionGroup, createRouter } from "@atlas/app-shell";
import { LucideChartSpline, LucideLayoutDashboard } from "lucide-react";
import { Dashboard } from "./Dashboard";
import { Console } from "./Console";
import { ARPESExplorePage } from "./ARPES/ARPESExplorePage";

const navigation: SectionGroup[] = [
  {
    sections: [
      {
        name: "Dashboard",
        icon: <LucideLayoutDashboard />,
        path: "dashboard",
        pages: [
          {
            name: "Dashboard",
            element: <Dashboard />,
          },
        ],
      },
      {
        name: "ARPES",
        icon: <LucideChartSpline />,
        path: "arpes",
        isProtected: true,
        pages: [
          {
            name: "Explore",
            path: "explore",
            element: <ARPESExplorePage />,
          },
        ],
      },
    ],
  },
];

export const router = createRouter({
  title: "P48",
  navigation,
  panelComponents: {
    components: [
      {
        label: "Console",
        content: <Console />,
      },
    ],
  },
});
