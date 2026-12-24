/** Why someone gets a Notification. */
export const notificationReasons = ["assigned", "commented"] as const;
export type NotificationReason = (typeof notificationReasons)[number];
