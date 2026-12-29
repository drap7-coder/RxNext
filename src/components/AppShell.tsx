"use client";

import { WorkspaceNav } from "./WorkspaceNav";
import type { ReactNode } from "react";

type AppShellProps = {
  driver?: string;
  claims?: boolean;
  active: "home" | "reports" | "solutions";
  contextLeft: ReactNode;
  contextRight?: ReactNode;
  children: ReactNode;
  className?: string;
  organizationName?: string;
};

export function AppShell({
  active,
  driver,
  claims,
  contextLeft,
  contextRight,
  children,
  className = "",
  organizationName = "ACME Holdings",
}: AppShellProps) {
  return (
    <main className={`beta-app work-shell ${className}`.trim()}>
      <WorkspaceNav
        active={
          claims ? "Claims" : active === "reports" ? "Reports" : "Opportunities"
        }
        driver={driver}
        summit={organizationName === "Summit Industries"}
      />
      <div>
        <div className="beta-context">
          <div>
            <strong>{organizationName}</strong> / {contextLeft}
          </div>
          <div>{contextRight}</div>
        </div>
        {children}
      </div>
    </main>
  );
}
