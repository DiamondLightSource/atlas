import { type SectionGroup, createRouter } from "@atlas/app-shell";
import { LucideLayoutDashboard, ScanQrCode } from "lucide-react";
import { PlanBrowser } from "@atlas/blueapi-ui";
import { Dashboard } from "./Dashboard";

const INSTRUMENT = "b21";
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
        name: "Acquisition",
        icon: <ScanQrCode />,
        path: "acquisition",
        isProtected: true,
        pages: [
          {
            name: "Plans",
            element: <PlanBrowser />,
          },
        ],
      },
    ],
  },
];

export const router = createRouter({
  title: INSTRUMENT,
  navigation,
});
