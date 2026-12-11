"use client";

import React, { useState, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useSessionStore } from "@/core/session/session.store";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { sharingTypes } from "@/features/sharing";
import {
  ScheduleListView,
  ScheduleCalendarView,
  ScheduleFilterSidebar,
  ScheduleDetailDialog,
  ScheduleFormDialog,
  CancelScheduleDialog,
  useSchedulesQuery,
  useScheduleDetailQuery,
} from "@/features/sharing";
import type {
  ScheduleResponse,
  DeliveryMode,
  SharingType,
} from "@/features/sharing";
import { Calendar as CalendarIcon, List as ListIcon } from "lucide-react";

const ALL_DELIVERY_MODES: DeliveryMode[] = ["Offline", "Online", "Hybrid"];
const ALL_SHARING_TYPES = [...sharingTypes];

export default function SchedulePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const user = useSessionStore((state) => state.user);
  const isAdmin = user?.roles.includes("Admin") ?? false;
  const initialId = searchParams.get("id");

  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [selectedDeliveryModes, setSelectedDeliveryModes] =
    useState<DeliveryMode[]>(ALL_DELIVERY_MODES);
  const [selectedSharingTypes, setSelectedSharingTypes] =
    useState<SharingType[]>(ALL_SHARING_TYPES);

  // Fetch real schedules from API
  const {
    data: schedulePage,
    isLoading,
    refetch,
  } = useSchedulesQuery({
    pageSize: 100,
  });

  const allSchedules = useMemo(
    () => schedulePage?.items ?? [],
    [schedulePage?.items]
  );

  // Filter schedules based on checkbox selections
  const filteredSchedules = useMemo(() => {
    return allSchedules.filter((item) => {
      const matchesDelivery =
        selectedDeliveryModes.length === 0 ||
        selectedDeliveryModes.includes(item.deliveryMode);

      const matchesType =
        selectedSharingTypes.length === 0 ||
        selectedSharingTypes.includes(item.sharingType);

      return matchesDelivery && matchesType;
    });
  }, [allSchedules, selectedDeliveryModes, selectedSharingTypes]);

  // Counts for each mode and type
  const filterCounts = useMemo(() => {
    const deliveryCounts: Record<DeliveryMode, number> = {
      Offline: 0,
      Online: 0,
      Hybrid: 0,
    };
    const typeCounts: Record<SharingType, number> = {
      TechTalk: 0,
      Workshop: 0,
      StudyGroup: 0,
      InternalTraining: 0,
      Other: 0,
      Sharing: 0,
      Event: 0,
    };

    allSchedules.forEach((s) => {
      if (deliveryCounts[s.deliveryMode] !== undefined) {
        deliveryCounts[s.deliveryMode]++;
      }
      if (typeCounts[s.sharingType] !== undefined) {
        typeCounts[s.sharingType]++;
      }
    });

    return { deliveryModes: deliveryCounts, sharingTypes: typeCounts };
  }, [allSchedules]);

  const handleToggleDeliveryMode = (mode: DeliveryMode) => {
    setSelectedDeliveryModes((prev) =>
      prev.includes(mode) ? prev.filter((m) => m !== mode) : [...prev, mode]
    );
  };

  const handleToggleSharingType = (type: SharingType) => {
    setSelectedSharingTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
    );
  };

  const handleResetFilters = () => {
    setSelectedDeliveryModes(ALL_DELIVERY_MODES);
    setSelectedSharingTypes(ALL_SHARING_TYPES);
  };

  // Dialog states
  const [selectedSchedule, setSelectedSchedule] =
    useState<ScheduleResponse | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] =
    useState<ScheduleResponse | null>(null);
  const [cancelling, setCancelling] = useState<ScheduleResponse | null>(null);

  // Auto-open schedule if ?id=xyz in searchParams
  const { data: linkedSchedule } = useScheduleDetailQuery(
    initialId || "",
    Boolean(initialId)
  );

  const activeSchedule =
    selectedSchedule || (initialId ? linkedSchedule || null : null);

  const handleCreateNew = () => {
    setEditingSchedule(null);
    setIsFormOpen(true);
  };

  const closeDetails = () => {
    setSelectedSchedule(null);
    if (initialId) {
      const params = new URLSearchParams(searchParams.toString());
      params.delete("id");
      router.replace(params.size > 0 ? `/schedule?${params}` : "/schedule", {
        scroll: false,
      });
    }
  };

  const handleEdit = (schedule: ScheduleResponse) => {
    closeDetails();
    setEditingSchedule(schedule);
    setIsFormOpen(true);
  };

  const viewModeToggle = (
    <SegmentedControl
      label="Schedule view"
      value={viewMode}
      onValueChange={setViewMode}
      options={[
        {
          value: "calendar",
          label: "Calendar view",
          icon: <CalendarIcon className="size-4" />,
        },
        {
          value: "list",
          label: "List view",
          icon: <ListIcon className="size-4" />,
        },
      ]}
    />
  );

  return (
    <div className="@container/schedule">
      {/* Main View Area */}
      {viewMode === "calendar" ? (
        <ScheduleCalendarView
          schedules={filteredSchedules}
          onSelectSchedule={setSelectedSchedule}
          onAddSchedule={handleCreateNew}
          headerActions={viewModeToggle}
          sidebarFilters={
            <ScheduleFilterSidebar
              selectedDeliveryModes={selectedDeliveryModes}
              onToggleDeliveryMode={handleToggleDeliveryMode}
              selectedSharingTypes={selectedSharingTypes}
              onToggleSharingType={handleToggleSharingType}
              onResetFilters={handleResetFilters}
              counts={filterCounts}
            />
          }
        />
      ) : (
        <ScheduleListView
          schedules={filteredSchedules}
          isLoading={isLoading}
          onSelectSchedule={setSelectedSchedule}
          onAddSchedule={handleCreateNew}
          headerActions={viewModeToggle}
          sidebarFilters={
            <ScheduleFilterSidebar
              selectedDeliveryModes={selectedDeliveryModes}
              onToggleDeliveryMode={handleToggleDeliveryMode}
              selectedSharingTypes={selectedSharingTypes}
              onToggleSharingType={handleToggleSharingType}
              onResetFilters={handleResetFilters}
              counts={filterCounts}
            />
          }
        />
      )}

      {/* Event Detail Dialog */}
      <ScheduleDetailDialog
        schedule={activeSchedule}
        isOpen={Boolean(activeSchedule)}
        onClose={closeDetails}
        onEdit={handleEdit}
        onCancel={setCancelling}
        canManage={
          isAdmin ||
          (Boolean(user) && activeSchedule?.createdByUserId === user?.id)
        }
      />

      <CancelScheduleDialog
        schedule={cancelling}
        onClose={() => setCancelling(null)}
      />

      {/* Form Dialog for Create / Edit */}
      {isFormOpen && (
        <ScheduleFormDialog
          isOpen={isFormOpen}
          onClose={() => {
            setIsFormOpen(false);
            setEditingSchedule(null);
          }}
          initialData={editingSchedule}
          isAdmin={isAdmin}
          onSuccess={() => {
            refetch();
          }}
        />
      )}
    </div>
  );
}
