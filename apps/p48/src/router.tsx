import { type SectionGroup, createRouter } from "@atlas/app-shell";
import { LucideLayoutDashboard } from "lucide-react";
import { Console } from "./Console";
import { ARPESExplorePage } from "./ARPESViewer";

const navigation: SectionGroup[] = [
  {
    sections: [
      {
        name: "Dashboard",
        icon: <LucideLayoutDashboard />,
        path: "dashboard",
        pages: [
          {
            name: "ARPES explore",
            path: "arpes-explore",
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
