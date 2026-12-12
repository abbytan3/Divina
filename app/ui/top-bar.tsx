import { Logo } from "./logo";
import "./page.css";
import { UserMenu } from "./user-menu";
import "./top-bar.css";

/**
 * The bar at the top of the tab pages: the logo top-left, the screen's title
 * next to it and the user menu top-right. The opening flies its logo onto
 * this one (data-home-logo).
 */
export function TopBar({ title }: { title: string }) {
  return (
    <header className="top-bar">
      <span className="top-bar-logo" data-home-logo>
        <Logo className="top-bar-logo-image" size={192} />
      </span>
      <h1 className="top-bar-title">{title}</h1>
      <UserMenu />
    </header>
  );
}
