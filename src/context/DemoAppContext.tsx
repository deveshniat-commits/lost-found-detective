import React, { createContext, useContext, useMemo, useState } from 'react';
import {
  INITIAL_DEMO_PROFILE,
  INITIAL_SAMPLE_ACTIVITY,
  INITIAL_SAMPLE_NOTIFICATIONS,
  INITIAL_SAMPLE_REPORTS,
} from '../data/mockData';
import type {
  ActivityItem,
  DemoUserProfile,
  FoundItemFormValues,
  ItemCategory,
  ItemReport,
  LostItemFormValues,
  NotificationItem,
  ReportStatus,
} from '../types';

interface DemoAppContextValue {
  reports: ItemReport[];
  myReports: ItemReport[];
  activity: ActivityItem[];
  notifications: NotificationItem[];
  unreadCount: number;
  profile: DemoUserProfile;
  addLostReport: (values: LostItemFormValues) => ItemReport;
  addFoundReport: (values: FoundItemFormValues) => ItemReport;
  updateReportStatus: (reportId: string, status: ReportStatus) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  updateProfile: (updated: DemoUserProfile) => void;
}

const DemoAppContext = createContext<DemoAppContextValue | undefined>(undefined);

export function DemoAppProvider({ children }: { children: React.ReactNode }) {
  const [reports, setReports] = useState<ItemReport[]>(INITIAL_SAMPLE_REPORTS);
  const [activity, setActivity] = useState<ActivityItem[]>(INITIAL_SAMPLE_ACTIVITY);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    INITIAL_SAMPLE_NOTIFICATIONS
  );
  const [profile, setProfile] = useState<DemoUserProfile>(INITIAL_DEMO_PROFILE);

  const myReports = useMemo(
    () =>
      reports.filter(
        (item) => !item.isSample || item.reportedBy.includes('Demo User')
      ),
    [reports]
  );

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications]
  );

  const addLostReport = (values: LostItemFormValues): ItemReport => {
    const newId = `DEMO-L-${Math.floor(1000 + Math.random() * 9000)}`;
    const newReport: ItemReport = {
      id: newId,
      type: 'lost',
      itemName: values.itemName.trim(),
      category: (values.category || 'Other') as ItemCategory,
      description: values.description.trim(),
      imageUrl: values.imageUrl || '/samples/placeholder-item.svg',
      imageAlt: values.imageName || values.itemName.trim(),
      location: values.lastSeenLocation.trim(),
      date: values.lastSeenDate,
      approximateTime: values.approximateTime || 'Unspecified',
      additionalNotes: values.identifyingFeatures.trim() || undefined,
      status: 'active',
      reportedBy: `Demo User (${profile.fullName})`,
      createdAt: new Date().toISOString(),
      isSample: false,
    };

    setReports((prev) => [newReport, ...prev]);
    setActivity((prev) => [
      {
        id: `ACT-${Date.now()}`,
        title: `Local Lost Report Added: ${newReport.itemName}`,
        description: `Recorded locally for ${newReport.location} (Phase 1 session only).`,
        timestamp: 'Just now',
        type: 'report',
        isSample: false,
      },
      ...prev,
    ]);
    setNotifications((prev) => [
      {
        id: `NTF-${Date.now()}`,
        title: `Lost Report Saved Locally (${newId})`,
        message: `"${newReport.itemName}" was added to your local Phase 1 demo session. Backend storage and AI matching will be connected in later phases.`,
        timestamp: 'Just now',
        read: false,
        category: 'demo',
        relatedReportId: newId,
        isSample: false,
      },
      ...prev,
    ]);

    return newReport;
  };

  const addFoundReport = (values: FoundItemFormValues): ItemReport => {
    const newId = `DEMO-F-${Math.floor(1000 + Math.random() * 9000)}`;
    const newReport: ItemReport = {
      id: newId,
      type: 'found',
      itemName: values.itemName.trim(),
      category: (values.category || 'Other') as ItemCategory,
      description: values.description.trim(),
      imageUrl: values.imageUrl || '/samples/placeholder-item.svg',
      imageAlt: values.imageName || values.itemName.trim(),
      location: values.foundLocation.trim(),
      date: values.foundDate,
      approximateTime: values.approximateTime || 'Unspecified',
      additionalNotes: values.observations.trim() || undefined,
      status: 'active',
      reportedBy: `Demo User (${profile.fullName})`,
      createdAt: new Date().toISOString(),
      isSample: false,
    };

    setReports((prev) => [newReport, ...prev]);
    setActivity((prev) => [
      {
        id: `ACT-${Date.now()}`,
        title: `Local Found Report Added: ${newReport.itemName}`,
        description: `Recorded locally at ${newReport.location} (Phase 1 session only).`,
        timestamp: 'Just now',
        type: 'report',
        isSample: false,
      },
      ...prev,
    ]);
    setNotifications((prev) => [
      {
        id: `NTF-${Date.now()}`,
        title: `Found Report Saved Locally (${newId})`,
        message: `"${newReport.itemName}" was added to your local Phase 1 demo session. Backend storage and AI matching will be connected in later phases.`,
        timestamp: 'Just now',
        read: false,
        category: 'demo',
        relatedReportId: newId,
        isSample: false,
      },
      ...prev,
    ]);

    return newReport;
  };

  const updateReportStatus = (reportId: string, status: ReportStatus) => {
    setReports((prev) =>
      prev.map((item) => (item.id === reportId ? { ...item, status } : item))
    );
    setActivity((prev) => [
      {
        id: `ACT-${Date.now()}`,
        title: `Demo Status Updated (${reportId})`,
        description: `Report status changed locally to "${status.replace('_', ' ')}".`,
        timestamp: 'Just now',
        type: 'status',
        isSample: false,
      },
      ...prev,
    ]);
  };

  const markNotificationRead = (notificationId: string) => {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === notificationId ? { ...item, read: true } : item
      )
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  };

  const updateProfile = (updated: DemoUserProfile) => {
    setProfile(updated);
    setActivity((prev) => [
      {
        id: `ACT-${Date.now()}`,
        title: 'Demo Profile Settings Updated',
        description: 'Profile preferences saved in local browser state.',
        timestamp: 'Just now',
        type: 'system',
        isSample: false,
      },
      ...prev,
    ]);
  };

  return (
    <DemoAppContext.Provider
      value={{
        reports,
        myReports,
        activity,
        notifications,
        unreadCount,
        profile,
        addLostReport,
        addFoundReport,
        updateReportStatus,
        markNotificationRead,
        markAllNotificationsRead,
        updateProfile,
      }}
    >
      {children}
    </DemoAppContext.Provider>
  );
}

export function useDemoApp(): DemoAppContextValue {
  const ctx = useContext(DemoAppContext);
  if (!ctx) {
    throw new Error('useDemoApp must be used inside DemoAppProvider');
  }
  return ctx;
}
