import { type SectionGroup, createRouter } from "@atlas/app-shell";
import { LucideLayoutDashboard } from "lucide-react";
import { Dashboard } from "./Dashboard";
import { Console } from "./Console";
import { ARPESViewer } from "./ARPESViewer";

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
          {
            name: "ARPES Viewer",
            path: "arpes",
            element: <ARPESViewer />,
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
