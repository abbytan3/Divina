import { AccountGate } from "./account/account-gate";
import { HomeScreen } from "./home/home-screen";
import { OpeningGate } from "./opening/opening-gate";

/**
 * Home. First launch: the opening, then "Go to Home" reveals the name screen
 * (AccountGate), then Home. Later launches go straight to Home.
 */
export default function Home() {
  return (
    <OpeningGate>
      <AccountGate>
        <HomeScreen />
      </AccountGate>
    </OpeningGate>
  );
}
