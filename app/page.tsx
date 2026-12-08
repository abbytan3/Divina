import { TextSizeSetting } from "./text-size-setting";

export default function Arrive() {
  return (
    <main className="screen">
      <div className="welcome">
        <h1>Divina</h1>
        <p>
          A quiet space to pray with scripture. Take a breath, and begin when you
          are ready.
        </p>
        <button type="button" className="begin">
          Begin
        </button>
      </div>
      <TextSizeSetting />
    </main>
  );
}
