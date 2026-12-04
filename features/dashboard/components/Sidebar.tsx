"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { faLayerGroup } from "@fortawesome/free-solid-svg-icons";

import { LogoutButton } from "@/features/auth/components/LogoutButton";
import { getNavItems, isItemActive } from "@/features/dashboard/nav";
import { Icon } from "@/features/icons/Icon";
import { cn } from "@/lib/cn";

import { NavIcon } from "./NavIcon";

export function Sidebar({
  workspace,
  workspaceName,
}: {
  workspace: string;
  workspaceName: string;
}) {
  const pathname = usePathname();
  const items = getNavItems(workspace);

  return (
    <aside className="border-line bg-surface text-ink fixed inset-y-0 left-0 hidden w-64 flex-col border-r lg:flex">
      <Link
        href="/"
        className="font-display flex items-center gap-2 px-6 py-6 text-xl font-extrabold"
      >
        <span className="bg-brand grid size-8 place-items-center rounded-lg text-white">
          <Icon icon={faLayerGroup} className="size-4" />
        </span>
        TeamFlow
      </Link>

      <div className="border-line bg-paper mx-4 mb-6 rounded-xl border px-4 py-3">
        <p className="text-ink-soft text-[11px] font-bold tracking-widest uppercase">
          Workspace
        </p>
        <p className="font-display mt-0.5 text-lg font-bold">{workspaceName}</p>
      </div>

      <nav aria-label="Workspace" className="flex-1 space-y-1.5 px-4">
        {items.map((item) => {
          const active = isItemActive(pathname, item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors",
                active
                  ? "bg-brand/10 text-brand"
                  : "text-ink-soft hover:bg-paper hover:text-ink",
              )}
            >
              <NavIcon icon={item.icon} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-line bg-brand/5 m-4 rounded-2xl border p-4">
        <p className="font-display text-ink text-base font-bold">Invite your team</p>
        <p className="text-ink-soft mt-1 text-xs leading-relaxed">
          Projects move faster with more hands on deck.
        </p>
        <Link
          href={`/app/${workspace}/team/invite`}
          className="btn-brand mt-3 !px-3 !py-1.5 !text-xs"
        >
          Invite people
        </Link>
      </div>

      <LogoutButton className="text-ink-soft hover:bg-paper hover:text-ink mx-4 mb-4 w-[calc(100%-2rem)] rounded-xl px-3.5 py-2.5 text-left text-sm font-medium" />
    </aside>
  );
}
