import { Logo } from "./logo";
import { TextSizeMenu } from "./text-size-menu";
import "./page.css";
import "./top-bar.css";

/**
 * The bar at the top of Home and Plans: the screen's title, the Aa text-size
 * menu and the logo top-right. The opening flies its logo onto this one
 * (data-home-logo).
 */
export function TopBar({ title }: { title: string }) {
  return (
    <header className="top-bar">
      <h1 className="top-bar-title">{title}</h1>
      <div className="top-bar-actions">
        <TextSizeMenu />
        <span className="top-bar-logo" data-home-logo>
          <Logo className="top-bar-logo-image" size={192} />
        </span>
      </div>
    </header>
  );
}
