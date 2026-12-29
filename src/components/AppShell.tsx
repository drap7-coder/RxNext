"use client";

import Link from "next/link";
import type { ReactNode } from "react";

type AppShellProps = {
  active: "home" | "reports" | "solutions";
  contextLeft: ReactNode;
  contextRight?: ReactNode;
  children: ReactNode;
  className?: string;
  organizationName?: string;
};

export function AppShell({
  active,
  contextLeft,
  contextRight,
  children,
  className = "",
  organizationName = "ACME Holdings",
}: AppShellProps) {
  return (
    <main className={`beta-app ${className}`.trim()}>
      <header className="beta-top">
        <Link className="beta-logo" href="/">
          <b>RxNext</b>
          <span>Benefit intelligence</span>
        </Link>
        <nav aria-label="Primary">
          <Link className={active === "home" ? "active" : undefined} href="/">
            Home
          </Link>
          <Link
            className={active === "reports" ? "active" : undefined}
            href="/reports"
          >
            Reports
          </Link>
          <Link
            className={active === "solutions" ? "active" : undefined}
            href="/solutions"
          >
            Opportunities
          </Link>
          <button type="button" disabled title="Coming soon">
            Actions
          </button>
        </nav>
        <div className="beta-org">
          <span>{organizationName}</span>
          <i>Illustrative demo</i>
          <b>{organizationName.slice(0, 2).toUpperCase()}</b>
        </div>
      </header>
      <div className="beta-context">
        <div>{contextLeft}</div>
        <div>{contextRight}</div>
      </div>
      {children}
      <nav className="beta-bottom-nav" aria-label="Mobile primary">
        <Link className={active === "home" ? "active" : undefined} href="/">
          <i>⌂</i>
          <span>Home</span>
        </Link>
        <Link
          className={active === "reports" ? "active" : undefined}
          href="/reports"
        >
          <i>⌁</i>
          <span>Reports</span>
        </Link>
        <Link
          className={active === "solutions" ? "active" : undefined}
          href="/solutions"
        >
          <i>◇</i>
          <span>Opportunities</span>
        </Link>
        <span className="disabled" aria-disabled="true">
          <i>↗</i>
          <span>Actions</span>
        </span>
      </nav>
    </main>
  );
}
