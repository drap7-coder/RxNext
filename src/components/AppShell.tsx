"use client";

import { WorkspaceNav } from "./WorkspaceNav";
import type { ReactNode } from "react";

type AppShellProps = {
  driver?: string;
  active: "Analytics" | "Opportunities";
  contextLeft: ReactNode;
  contextRight?: ReactNode;
  children: ReactNode;
  className?: string;
  organizationName: string;
};

export function AppShell({
  active,
  driver,
  contextLeft,
  contextRight,
  children,
  className = "",
  organizationName,
}: AppShellProps) {
  return (
    <main className={`beta-app work-shell ${className}`.trim()}>
      <WorkspaceNav
        active={active}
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
