"use client";
import { adminPath } from "../admin/path";

export default function ErrorView({ reset }: { reset: () => void }) {
  return (
    <main className="spaAdmin">
      <div className="login">
        <div className="panel inset">
          <h1>Workspace unavailable</h1>
          <p>Check your connection and reload the latest data before saving.</p>
          <button className="primary" onClick={() => reset()}>
            Try again
          </button>
          <a className="textLink" href={adminPath}>
            Back to the dashboard
          </a>
        </div>
      </div>
    </main>
  );
}
