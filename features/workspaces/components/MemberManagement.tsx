"use client";

import { useActionState } from "react";

import { SelectField, TextField } from "@/features/forms/components/Fields";
import { FormMessage } from "@/features/forms/components/FormMessage";
import { SubmitButton } from "@/features/forms/components/SubmitButton";
import { initialFormState } from "@/lib/form";

import { cancelInvitation, deleteMember, editMember, resendInvitation } from "../actions";

interface MemberManagementProps {
  workspace: string;
  member: {
    id: string;
    name: string;
    email: string;
    role: "Admin" | "Member";
    joined: boolean;
  };
  canChangeRole: boolean;
  canRemove: boolean;
}

export function MemberManagement({
  workspace,
  member,
  canChangeRole,
  canRemove,
}: MemberManagementProps) {
  const [editState, editAction] = useActionState(
    editMember.bind(null, workspace, member.id),
    initialFormState,
  );
  const [deleteState, deleteAction] = useActionState(
    deleteMember.bind(null, workspace, member.id),
    initialFormState,
  );
  const [cancelState, cancelAction] = useActionState(
    cancelInvitation.bind(null, workspace, member.id),
    initialFormState,
  );
  const [resendState, resendAction] = useActionState(
    resendInvitation.bind(null, workspace, member.id),
    initialFormState,
  );
  const roleValue = member.role === "Admin" ? "ADMIN" : "MEMBER";

  return (
    <details className="border-line mt-4 border-t-2 pt-3">
      <summary className="cursor-pointer text-sm font-bold">Manage member</summary>
      <div className="mt-4 space-y-5">
        <form action={editAction} className="space-y-4">
          <TextField
            label="Name"
            name={`name-${member.id}`}
            required
            defaultValue={editState.values?.name ?? member.name}
            error={editState.errors?.name}
          />
          <TextField
            label="Email"
            name={`email-${member.id}`}
            type="email"
            required
            defaultValue={editState.values?.email ?? member.email}
            error={editState.errors?.email}
          />
          {canChangeRole ? (
            <SelectField
              label="Role"
              name={`role-${member.id}`}
              defaultValue={editState.values?.role ?? roleValue}
              options={[
                { value: "MEMBER", label: "Member" },
                { value: "ADMIN", label: "Admin" },
              ]}
              error={editState.errors?.role}
            />
          ) : (
            <div>
              <p className="text-sm font-bold">Role</p>
              <p className="text-ink-soft mt-1 text-sm">
                {member.role} — you cannot change your own role.
              </p>
              <input type="hidden" name={`role-${member.id}`} value={roleValue} />
            </div>
          )}
          <FormMessage state={editState} />
          <SubmitButton pendingLabel="Saving...">Save changes</SubmitButton>
        </form>

        {canRemove && (
          <form
            action={member.joined ? deleteAction : cancelAction}
            className="border-line border-t-2 pt-4"
          >
            <p className="text-ink-soft mb-3 text-xs">
              {member.joined
                ? "Removing a member unassigns their tasks. Reassign any projects they own first."
                : "Canceling this invitation prevents the person from joining this workspace."}
            </p>
            <FormMessage state={member.joined ? deleteState : cancelState} />
            <button
              type="submit"
              className="mt-3 rounded-full border-2 border-red-500 px-4 py-2 text-sm font-bold text-red-500 hover:bg-red-500 hover:text-white"
            >
              {member.joined ? "Remove member" : "Cancel invitation"}
            </button>
          </form>
        )}
        {!member.joined && canRemove && (
          <form action={resendAction} className="border-line border-t-2 pt-4">
            <FormMessage state={resendState} />
            <SubmitButton pendingLabel="Sending...">Resend invitation email</SubmitButton>
          </form>
        )}
      </div>
    </details>
  );
}
