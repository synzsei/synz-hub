/** Why someone gets a Notification. */
export const notificationReasons = [
  "assigned",
  "commented",
  "mentioned",
] as const;
export type NotificationReason = (typeof notificationReasons)[number];
