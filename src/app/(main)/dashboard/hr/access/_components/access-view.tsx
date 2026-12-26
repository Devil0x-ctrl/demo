"use client";

import { useCallback, useEffect, useState } from "react";

import { Mail, UserPlus } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { toast } from "@/components/ui/toast";
import { formatDate } from "@/lib/hr/format";
import { ROLE_LABELS } from "@/lib/hr/permissions";
import type { OrgRole } from "@/lib/hr/types";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

import { useHr } from "../../_components/hr-provider";
import { EmptyState, PageHeader, RecordTable, RowActions, TwoLine } from "../../_components/page-kit";
import { ConfirmButton, RecordDialog } from "../../_components/record-dialog";
import { usePeople } from "../../_components/use-people";

const ROLE_ACCESS: Record<OrgRole, string> = {
  owner: "Everything, including choosing other owners.",
  admin: "Everything except owner access.",
  hr_manager: "All employee records, leave, documents, hiring and pay rates. Cannot run payroll.",
  manager: "Their direct reports only: leave, rotas, hours, goals and expenses. Cannot see pay.",
  payroll: "Employee list, approved hours, pay rates, pay runs and expenses.",
  legal: "Contracts, licences, insurance and policies. Cannot see pay or staff records.",
  it: "AI, integrations and their activity logs. Cannot see staff, pay or spending.",
  employee: "Their own record, leave, hours, published shifts, goals and expenses.",
};
const ROLES = Object.keys(ROLE_LABELS) as OrgRole[];
const INVITE_ROLES = ROLES.filter((role) => role !== "owner");

interface Member {
  membership_id: string;
  user_id: string;
  full_name: string | null;
  email: string;
  role: OrgRole;
}

interface Invite {
  id: string;
  email: string;
  role: OrgRole;
  expires_at: string;
}

const failed = (description: string) => toast.add({ type: "error", title: "Change not saved", description });

function LiveMembers() {
  const { workspace, reload } = useHr();
  const { options } = usePeople();
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const organisationId = workspace.organisation.id;

  const load = useCallback(async () => {
    const supabase = createSupabaseBrowserClient();
    const [memberResult, inviteResult] = await Promise.all([
      supabase.rpc("list_organisation_members", { target_org: organisationId }),
      supabase
        .from("organisation_invites")
        .select("id, email, role, expires_at")
        .eq("organisation_id", organisationId)
        .order("created_at"),
    ]);
    const error = memberResult.error ?? inviteResult.error;
    if (error) {
      toast.add({ type: "error", title: "Access list could not be loaded", description: error.message });
      return;
    }
    setMembers(memberResult.data as Member[]);
    setInvites(inviteResult.data as Invite[]);
  }, [organisationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const changeRole = async (member: Member, role: OrgRole) => {
    const { data, error } = await createSupabaseBrowserClient()
      .from("organisation_memberships")
      .update({ role })
      .eq("id", member.membership_id)
      .select("id");
    if (error) failed(error.message);
    else if (data.length === 0) failed("You do not have permission to change this person's access.");
    else toast.add({ type: "success", title: "Access updated" });
    await load();
  };

  const removeRow = async (table: "organisation_memberships" | "organisation_invites", id: string) => {
    const { data, error } = await createSupabaseBrowserClient().from(table).delete().eq("id", id).select("id");
    if (error) failed(error.message);
    else if (data.length === 0) failed("You do not have permission to remove this access.");
    else toast.add({ type: "success", title: "Access removed" });
    await load();
  };

  return (
    <>
      <PageHeader
        section="Administration / Access"
        title="Access & roles"
        description="Choose who can open the workspace and what they can see."
      >
        <RecordDialog
          label={
            <>
              <UserPlus data-icon="inline-start" />
              Invite person
            </>
          }
          title="Invite a person"
          description="No email is sent. Ask them to create an account with this address within 14 days."
          fields={[
            { name: "email", label: "Work email", type: "email", required: true, wide: true },
            {
              name: "role",
              label: "Access",
              type: "select",
              required: true,
              options: INVITE_ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] })),
            },
            {
              name: "employee_id",
              label: "Employee record",
              type: "select",
              options,
              help: "Needed for self-service and line managers.",
            },
          ]}
          initial={{ role: "employee" }}
          submitLabel="Create invitation"
          onSubmit={async (values) => {
            const { error } = await createSupabaseBrowserClient()
              .from("organisation_invites")
              .insert({
                organisation_id: organisationId,
                email: values.email.toLowerCase(),
                role: values.role,
                employee_id: values.employee_id || null,
              });
            if (error) {
              failed(error.code === "23505" ? "That address already has an invitation." : error.message);
              return false;
            }
            toast.add({ type: "success", title: "Invitation created" });
            await Promise.all([load(), reload()]);
            return true;
          }}
        />
      </PageHeader>
      <RecordTable
        title="People with access"
        rows={members.map((member) => ({ ...member, id: member.membership_id }))}
        emptyTitle="Loading access"
        emptyDescription="This list appears in a moment."
        searchText={(row) => `${row.full_name ?? ""} ${row.email}`}
        columns={[
          { header: "Person", cell: (row) => <TwoLine primary={row.full_name ?? row.email} secondary={row.email} /> },
          {
            header: "Access",
            cell: (row) =>
              row.user_id === workspace.user.id || (row.role === "owner" && workspace.role !== "owner") ? (
                ROLE_LABELS[row.role]
              ) : (
                <NativeSelect
                  aria-label={`Access for ${row.full_name ?? row.email}`}
                  value={row.role}
                  onChange={(event) => void changeRole(row, event.target.value as OrgRole)}
                >
                  {(workspace.role === "owner" ? ROLES : INVITE_ROLES).map((role) => (
                    <NativeSelectOption key={role} value={role}>
                      {ROLE_LABELS[role]}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              ),
          },
          {
            header: "Actions",
            align: "right",
            cell: (row) =>
              row.user_id !== workspace.user.id && (
                <RowActions>
                  <ConfirmButton
                    label="Remove"
                    title={`Remove ${row.full_name ?? row.email}?`}
                    description="They lose access straight away. Their employee record is kept."
                    confirmLabel="Remove access"
                    onConfirm={() => removeRow("organisation_memberships", row.membership_id)}
                  />
                </RowActions>
              ),
          },
        ]}
      />
      <RecordTable
        title="Invitations"
        rows={invites}
        emptyTitle="No open invitations"
        emptyDescription="Invitations disappear once the person joins."
        columns={[
          { header: "Email", cell: (row) => row.email },
          { header: "Access", cell: (row) => ROLE_LABELS[row.role] },
          { header: "Expires", cell: (row) => formatDate(row.expires_at) },
          {
            header: "Actions",
            align: "right",
            cell: (row) => (
              <RowActions>
                <ConfirmButton
                  label="Withdraw"
                  title="Withdraw this invitation?"
                  description={`${row.email} will not be able to join with it.`}
                  confirmLabel="Withdraw"
                  onConfirm={() => removeRow("organisation_invites", row.id)}
                />
              </RowActions>
            ),
          },
        ]}
      />
    </>
  );
}

export function AccessView() {
  const { workspace, can } = useHr();
  if (!can.admin) {
    return <EmptyState title="Access is managed by administrators" description="Ask an owner to change your access." />;
  }
  return (
    <>
      {workspace.mode === "live" ? (
        <LiveMembers />
      ) : (
        <>
          <PageHeader
            section="Administration / Access"
            title="Access & roles"
            description="Choose who can open the workspace and what they can see."
          />
          <Alert>
            <Mail />
            <AlertTitle>Invitations need a database</AlertTitle>
            <AlertDescription>Connect Supabase to add people and give them their own login.</AlertDescription>
          </Alert>
        </>
      )}
      <Card>
        <CardHeader>
          <CardTitle>What each role can do</CardTitle>
          <CardDescription>The database checks these rules on every request, not only this screen.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 md:grid-cols-2">
            {ROLES.map((role) => (
              <div key={role} className="flex flex-col gap-1">
                <dt className="font-medium">{ROLE_LABELS[role]}</dt>
                <dd className="text-muted-foreground text-sm">{ROLE_ACCESS[role]}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </>
  );
}
