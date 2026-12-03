"use client";

import { useState } from "react";

import { MemberManagement } from "@/features/workspaces/components/MemberManagement";
import { cn } from "@/lib/cn";
import { fieldClass } from "@/lib/ui";
import type { MemberItem } from "@/features/workspaces/data";

type RoleFilter = "ALL" | MemberItem["role"];
type StatusFilter = "ALL" | "JOINED" | "PENDING";

function isRoleFilter(value: string): value is RoleFilter {
  return value === "ALL" || value === "Owner" || value === "Admin" || value === "Member";
}

function isStatusFilter(value: string): value is StatusFilter {
  return value === "ALL" || value === "JOINED" || value === "PENDING";
}

const colors = [
  "bg-brand text-white",
  "bg-lime text-ink",
  "bg-amber text-ink",
  "bg-signal text-ink",
];

export function MemberDirectory({
  members,
  workspace,
  currentMemberId,
  canManage,
}: {
  members: MemberItem[];
  workspace: string;
  currentMemberId: string;
  canManage: boolean;
}) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const normalizedQuery = query.trim().toLowerCase();
  const visibleMembers = members.filter((member) => {
    const matchesQuery =
      !normalizedQuery ||
      member.name.toLowerCase().includes(normalizedQuery) ||
      member.email.toLowerCase().includes(normalizedQuery);
    const matchesRole = roleFilter === "ALL" || member.role === roleFilter;
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "JOINED" ? member.joined : !member.joined);
    return matchesQuery && matchesRole && matchesStatus;
  });

  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <label htmlFor="member-search" className="text-sm font-bold">
            Search members
          </label>
          <input
            id="member-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name or email"
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor="member-role-filter" className="text-sm font-bold">
            Role
          </label>
          <select
            id="member-role-filter"
            value={roleFilter}
            onChange={(event) => {
              const { value } = event.currentTarget;
              if (isRoleFilter(value)) setRoleFilter(value);
            }}
            className={fieldClass}
          >
            <option value="ALL">All roles</option>
            <option value="Owner">Owner</option>
            <option value="Admin">Admin</option>
            <option value="Member">Member</option>
          </select>
        </div>
        <div>
          <label htmlFor="member-status-filter" className="text-sm font-bold">
            Invitation status
          </label>
          <select
            id="member-status-filter"
            value={statusFilter}
            onChange={(event) => {
              const { value } = event.currentTarget;
              if (isStatusFilter(value)) setStatusFilter(value);
            }}
            className={fieldClass}
          >
            <option value="ALL">All statuses</option>
            <option value="PENDING">Pending invitation</option>
            <option value="JOINED">Joined</option>
          </select>
        </div>
        <p className="text-ink-soft self-end pb-2 text-sm" aria-live="polite">
          Showing {visibleMembers.length} of {members.length}
        </p>
      </div>

      {visibleMembers.length > 0 ? (
        <ul className="mt-6 grid gap-6 sm:grid-cols-2">
          {visibleMembers.map((member, index) => (
            <li key={member.id} className="sticker sticker-hover p-5">
              <div className="flex items-center gap-4">
                <span
                  className={cn(
                    "border-edge font-display grid size-14 shrink-0 place-items-center rounded-full border-2 text-xl font-extrabold",
                    colors[index % colors.length],
                  )}
                  aria-hidden="true"
                >
                  {member.name.charAt(0)}
                </span>
                <div className="min-w-0">
                  <p className="font-display truncate text-lg font-bold">{member.name}</p>
                  <p className="text-ink-soft truncate text-sm">{member.email}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold">
                    <span className="border-edge rounded-full border-2 px-2 py-0.5">
                      {member.role}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-1",
                        member.joined ? "bg-lime text-ink" : "bg-amber text-ink",
                      )}
                    >
                      {member.joined ? "Joined" : "Pending invitation"}
                    </span>
                  </div>
                  <p className="text-ink-soft mt-2 text-xs">
                    {member.ownedProjects} project(s) · {member.openTasks} open task(s)
                  </p>
                </div>
              </div>

              {canManage &&
                (member.role === "Owner" ? (
                  <p className="text-ink-soft mt-4 text-xs">
                    Workspace owners cannot be edited or removed here.
                  </p>
                ) : (
                  <MemberManagement
                    workspace={workspace}
                    member={{
                      id: member.id,
                      name: member.name,
                      email: member.email,
                      role: member.role === "Admin" ? "Admin" : "Member",
                      joined: member.joined,
                    }}
                    canChangeRole={member.id !== currentMemberId}
                    canRemove={member.id !== currentMemberId}
                  />
                ))}
            </li>
          ))}
        </ul>
      ) : (
        <p className="sticker text-ink-soft mt-6 p-5 text-sm">
          No members match these filters.
        </p>
      )}
    </div>
  );
}
