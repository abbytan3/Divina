import { OpeningGate } from "../opening/opening-gate";
import { HomeScreen } from "./home-screen";

// Phase 1 preview of Home and the opening while "/" still shows the old Arrive
// screen. When app/page.tsx renders Home (after T34 merges), this route goes.
export default function HomePreview() {
  return (
    <OpeningGate>
      <HomeScreen />
    </OpeningGate>
  );
}
