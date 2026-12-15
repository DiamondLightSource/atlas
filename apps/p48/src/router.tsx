import { type SectionGroup, createRouter } from "@atlas/app-shell";
import { LucideChartSpline } from "lucide-react";
import { Console } from "./Console";
import { ARPESExplorePage } from "./ARPES/ARPESExplorePage";

const navigation: SectionGroup[] = [
  {
    sections: [
      {
        name: "ARPES",
        icon: <LucideChartSpline />,
        path: "arpes",
        isProtected: true,
        // the index redirects here, so redirecting away would loop
        authRedirect: false,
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
