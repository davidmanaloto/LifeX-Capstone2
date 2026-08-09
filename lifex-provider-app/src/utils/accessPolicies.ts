import type { MedplumClient } from '@medplum/core';
import type { AccessPolicy, ProjectMembership, Reference } from '@medplum/fhirtypes';
import { createRoleChangeAuditEvent } from './auditLog';
import type { RoleValue } from './practitionerRoles';

// Maps each role to the AccessPolicy resource name (as created in Medplum).
// If someone is assigned multiple roles, the FIRST match in this priority
// order wins — broadest/most-privileged role determines their access.
//
// NOTE: Pharmacist, Researcher, and ICT are intentionally absent — no
// dedicated AccessPolicy exists for them yet (see status report, Section 1).
// A person assigned only one of these roles will NOT have their access
// policy touched by resolveAccessPolicyForRoles; see the caller in
// syncAccessPolicyAndLogRoleChange for how that's now surfaced instead of
// silently leaving their previous, possibly more-privileged, policy in place.
const ROLE_POLICY_PRIORITY: { role: RoleValue; policyName: string }[] = [
  { role: 'doctor', policyName: 'Doctor Access Policy' },
  { role: 'nurse', policyName: 'Nurse Access Policy' },
  { role: 'receptionist', policyName: 'Receptionist Access Policy' },
];

export async function resolveAccessPolicyForRoles(
  medplum: MedplumClient,
  roles: RoleValue[]
): Promise<Reference<AccessPolicy> | undefined> {
  const matched = ROLE_POLICY_PRIORITY.find((p) => roles.includes(p.role));
  if (!matched) {
    return undefined;
  }

  const results = await medplum.searchResources('AccessPolicy', { name: matched.policyName, _count: 1 });
  const policy = results[0];
  if (!policy?.id) {
    console.warn(`AccessPolicy "${matched.policyName}" not found — invited user will have no access restrictions.`);
    return undefined;
  }
  return { reference: `AccessPolicy/${policy.id}` };
}

export async function resolveHospitalAdminAccessPolicy(
  medplum: MedplumClient
): Promise<Reference<AccessPolicy> | undefined> {
  const results = await medplum.searchResources('AccessPolicy', { name: 'Hospital Admin Access Policy', _count: 1 });
  const policy = results[0];
  return policy?.id ? { reference: `AccessPolicy/${policy.id}` } : undefined;
}

export interface RoleChangeSyncResult {
  /** True only if the ProjectMembership's AccessPolicy was actually patched. */
  accessPolicySynced: boolean;
  /**
   * Set whenever accessPolicySynced is false for a membership that should
   * have been synced (i.e. not the "all roles removed, use Deactivate"
   * case). Callers MUST surface this to the person making the change —
   * it means the role badge and the person's actual server-enforced
   * permissions may now disagree.
   */
  accessPolicyWarning?: string;
  /** True if the role-change audit event failed to write. */
  auditWriteFailed: boolean;
}

/**
 * Applies a role change consistently: syncs the ProjectMembership's AccessPolicy
 * to match the new role(s), then records the audit event. Used by both single-person
 * role editing and bulk role assignment so the two paths can't drift apart.
 *
 * Admin accounts are protected — their AccessPolicy stays pinned to the Hospital
 * Admin policy regardless of role. Removing all roles intentionally leaves the
 * current AccessPolicy untouched (use Deactivate to actually revoke access).
 *
 * This function never throws for access-policy or audit failures — the
 * PractitionerRole update (the "real" change) has already been committed by
 * the caller before this runs, so we don't want a sync/logging problem to
 * look like the whole operation failed. Instead, failures are reported back
 * via the return value so the caller can surface them to the admin. Silently
 * swallowing these (the previous behavior) meant an admin could change
 * someone's displayed role while their actual permissions silently stayed
 * on the old policy — exactly the access/role drift this sync function
 * exists to prevent.
 */
export async function syncAccessPolicyAndLogRoleChange(
  medplum: MedplumClient,
  membership: ProjectMembership | null | undefined,
  practitionerRef: string,
  name: string,
  previousRoles: RoleValue[],
  finalRoles: RoleValue[],
  reason?: string,
  notes?: string
): Promise<RoleChangeSyncResult> {
  let accessPolicySynced = false;
  let accessPolicyWarning: string | undefined;

  if (membership?.id) {
    if (membership.admin) {
      try {
        const newAccessPolicy = await resolveHospitalAdminAccessPolicy(medplum);
        if (newAccessPolicy) {
          await medplum.patchResource('ProjectMembership', membership.id, [
            { op: 'add', path: '/accessPolicy', value: newAccessPolicy },
          ]);
          accessPolicySynced = true;
        } else {
          accessPolicyWarning = `Could not find the Hospital Admin Access Policy on the server — ${name}'s access was not updated.`;
        }
      } catch (err) {
        console.error('Failed to sync access policy for', name, err);
        accessPolicyWarning = `${name}'s access policy could not be updated due to an error. Their actual permissions may not match their displayed role — check the console.`;
      }
    } else if (finalRoles.length > 0) {
      try {
        const newAccessPolicy = await resolveAccessPolicyForRoles(medplum, finalRoles);
        if (newAccessPolicy) {
          await medplum.patchResource('ProjectMembership', membership.id, [
            { op: 'add', path: '/accessPolicy', value: newAccessPolicy },
          ]);
          accessPolicySynced = true;
        } else {
          // Either none of the assigned roles has a defined AccessPolicy yet
          // (Pharmacist / Researcher / ICT), or the expected policy resource
          // is missing/renamed on the server. Either way, their PREVIOUS
          // access policy is left in place untouched — which can mean
          // stale, over-privileged access (e.g. someone moved off "Doctor"
          // onto a role with no defined policy keeps full clinical write
          // access indefinitely). This must be surfaced, not swallowed, so
          // an admin can fix it manually via the Medplum console per the
          // documented process for non-standard access needs.
          accessPolicyWarning = `${name}'s role doesn't have a defined access policy on the server yet. Their access was NOT changed and may not match their displayed role — set this manually in the Medplum console.`;
        }
      } catch (err) {
        console.error('Failed to sync access policy for', name, err);
        accessPolicyWarning = `${name}'s access policy could not be updated due to an error. Their actual permissions may not match their displayed role — check the console.`;
      }
    }
    // finalRoles.length === 0 with a non-admin membership: intentionally
    // leave the current AccessPolicy untouched (documented above) — use
    // Deactivate to actually revoke access. No warning needed here.
  }

  let auditWriteFailed = false;
  try {
    await createRoleChangeAuditEvent(medplum, practitionerRef, name, previousRoles, finalRoles, reason, notes);
  } catch (err) {
    console.error('Failed to record role-change audit event for', name, err);
    auditWriteFailed = true;
  }

  return { accessPolicySynced, accessPolicyWarning, auditWriteFailed };
}