"use client";

import { useTranslation } from "@/core/i18n/i18n.context";
import {
  useClubRolesQuery,
  useDepartmentsQuery,
} from "@/features/member-management";
import type { AudienceRequest } from "../../types/sharing.types";

const nontechnicalDepartments = new Set([
  "marketing",
  "media",
  "community",
  "nontech",
]);

function toggle(ids: string[], id: string) {
  return ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
}

function AudienceTargets({
  value,
  onChange,
}: {
  value: AudienceRequest;
  onChange: (value: AudienceRequest) => void;
}) {
  const { t } = useTranslation();
  const departments = useDepartmentsQuery();
  const roles = useClubRolesQuery();
  const nontech =
    departments.data
      ?.filter((item) => nontechnicalDepartments.has(item.slug))
      .map((item) => item.id) ?? [];
  const hasNontech =
    nontech.length > 0 &&
    nontech.every((id) => value.departmentIds.includes(id));
  const roleIds = value.clubRoleIds ?? [];

  return (
    <div className="border-border space-y-3 border-t pt-3">
      {(departments.isPending || roles.isPending) && (
        <p role="status" className="text-muted-foreground text-xs">
          {t("sharing.composer.audienceLoading")}
        </p>
      )}
      {(departments.isError || roles.isError) && (
        <p role="alert" className="text-destructive text-xs">
          {t("sharing.composer.audienceError")}
        </p>
      )}
      {nontech.length > 0 && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={hasNontech}
            onChange={() =>
              onChange({
                ...value,
                departmentIds: hasNontech
                  ? value.departmentIds.filter((id) => !nontech.includes(id))
                  : [...new Set([...value.departmentIds, ...nontech])],
              })
            }
          />
          {t("sharing.composer.nontech")}
        </label>
      )}
      {departments.data && (
        <fieldset className="space-y-1">
          <legend className="text-muted-foreground text-xs font-medium">
            {t("sharing.composer.departments")}
          </legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {departments.data.map((item) => (
              <label key={item.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={value.departmentIds.includes(item.id)}
                  onChange={() =>
                    onChange({
                      ...value,
                      departmentIds: toggle(value.departmentIds, item.id),
                    })
                  }
                />
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {roles.data && (
        <fieldset className="space-y-1">
          <legend className="text-muted-foreground text-xs font-medium">
            {t("sharing.composer.roles")}
          </legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {roles.data.map((item) => (
              <label key={item.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={roleIds.includes(item.id)}
                  onChange={() =>
                    onChange({
                      ...value,
                      clubRoleIds: toggle(roleIds, item.id),
                    })
                  }
                />
                {item.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <p className="text-muted-foreground text-xs">
        {t("sharing.composer.audienceUnion")}
      </p>
    </div>
  );
}

export function ScheduleAudienceFields({
  value,
  onChange,
}: {
  value: AudienceRequest;
  onChange: (value: AudienceRequest) => void;
}) {
  const { t } = useTranslation();
  return (
    <fieldset className="border-border space-y-3 rounded-xl border p-3">
      <legend className="px-1 text-xs font-semibold">
        {t("sharing.composer.audience")}
      </legend>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={value.audienceScope === "AllMembers"}
            onChange={() => onChange({ ...value, audienceScope: "AllMembers" })}
          />
          {t("sharing.composer.allMembers")}
        </label>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            checked={value.audienceScope === "SelectedAudience"}
            onChange={() =>
              onChange({ ...value, audienceScope: "SelectedAudience" })
            }
          />
          {t("sharing.composer.selectedAudience")}
        </label>
      </div>
      {value.audienceScope === "SelectedAudience" && (
        <AudienceTargets value={value} onChange={onChange} />
      )}
    </fieldset>
  );
}

export function scheduleAudienceRequest(
  value: AudienceRequest
): AudienceRequest {
  return value.audienceScope === "AllMembers"
    ? {
        audienceScope: "AllMembers",
        generationIds: [],
        departmentIds: [],
        clubRoleIds: [],
      }
    : value;
}
