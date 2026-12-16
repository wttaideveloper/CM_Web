/** English copy for the shared Group Chat lifecycle notification formatter. */
export const GROUP_CHAT_LIFECYCLE_NOTIFICATION_COPY = {
  closed: {
    fallbackTitle: "Group closed",
    titleWithName: (groupName: string) => `Group closed: ${groupName}`,
    message: "This group is now read-only.",
  },
  reopened: {
    fallbackTitle: "Group reopened",
    titleWithName: (groupName: string) => `Group reopened: ${groupName}`,
    message: "The group is open again.",
  },
} as const;

/** English copy for the authorized Group report notification preview. */
export const GROUP_CHAT_REPORT_NOTIFICATION_COPY = {
  generic: {
    fallbackTitle: "Group report",
    titleWithName: (groupName: string) => `Group report: ${groupName}`,
    message: "A new report requires your review.",
  },
  group: {
    fallbackTitle: "Group report",
    titleWithName: (groupName: string) => `Group report: ${groupName}`,
    message: "A reported group requires your review.",
  },
  message: {
    fallbackTitle: "Message report",
    titleWithName: (groupName: string) => `Message report: ${groupName}`,
    message: "A reported message requires your review.",
  },
} as const;
