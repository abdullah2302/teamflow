import {
  faFolderOpen,
  faGear,
  faHouse,
  faListCheck,
  faUsers,
} from "@fortawesome/free-solid-svg-icons";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";

export interface DashboardNavItem {
  label: string;
  href: string;
  icon: IconDefinition;
  exact?: boolean;
}

export function getNavItems(workspace: string): DashboardNavItem[] {
  const base = `/app/${workspace}`;
  return [
    {
      label: "Overview",
      href: base,
      icon: faHouse,
      exact: true,
    },
    {
      label: "Projects",
      href: `${base}/projects`,
      icon: faFolderOpen,
    },
    {
      label: "Tasks",
      href: `${base}/tasks`,
      icon: faListCheck,
    },
    {
      label: "Team",
      href: `${base}/team`,
      icon: faUsers,
    },
    {
      label: "Settings",
      href: `${base}/settings`,
      icon: faGear,
    },
  ];
}

export function isItemActive(pathname: string, item: DashboardNavItem): boolean {
  return item.exact ? pathname === item.href : pathname.startsWith(item.href);
}
