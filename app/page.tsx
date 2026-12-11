import { AccountGate } from "./account/account-gate";
import { HomeScreen } from "./home/home-screen";

/**
 * Home, under the opening. First launch: the opening asks for the reader's
 * name under the logo, then the logo moves to the top bar and Home opens.
 * Later launches: the logo, then Home.
 */
export default function Home() {
  return (
    <AccountGate entry="opening">
      <HomeScreen />
    </AccountGate>
  );
}
