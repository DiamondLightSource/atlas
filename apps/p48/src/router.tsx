import { type SectionGroup, createRouter } from "@atlas/app-shell";
import { LucideLayoutDashboard } from "lucide-react";
import { Console } from "./Console";
import { ARPESExplorePage } from "./ARPESViewer";

const navigation: SectionGroup[] = [
  {
    sections: [
      {
        name: "ARPES",
        icon: <LucideLayoutDashboard />,
        path: "arpes",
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
