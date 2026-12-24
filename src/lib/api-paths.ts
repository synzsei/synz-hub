/** Where the browser reads and changes things. Also names what's cached. */
export const apiPaths = {
  workspace: (linkName: string) => `/api/workspaces/${linkName}`,
  members: (linkName: string) => `/api/workspaces/${linkName}/members`,
  invitations: (linkName: string) => `/api/workspaces/${linkName}/invitations`,
  projects: (linkName: string) => `/api/workspaces/${linkName}/projects`,
  search: (linkName: string, query: string) =>
    `/api/workspaces/${linkName}/search?q=${encodeURIComponent(query)}`,
  trash: (linkName: string) => `/api/workspaces/${linkName}/trash`,
  myTasks: (linkName: string) => `/api/workspaces/${linkName}/my-tasks`,
  notifications: (linkName: string) =>
    `/api/workspaces/${linkName}/notifications`,
  unread: (linkName: string) =>
    `/api/workspaces/${linkName}/notifications/unread`,
  project: (linkName: string, prefix: string) =>
    `/api/workspaces/${linkName}/projects/${prefix}`,
  tasks: (linkName: string, prefix: string) =>
    `/api/workspaces/${linkName}/projects/${prefix}/tasks`,
  statuses: (linkName: string, prefix: string) =>
    `/api/workspaces/${linkName}/projects/${prefix}/statuses`,
  task: (linkName: string, key: string) =>
    `/api/workspaces/${linkName}/tasks/${key}`,
  timeline: (linkName: string, key: string) =>
    `/api/workspaces/${linkName}/tasks/${key}/timeline`,
  comments: (linkName: string, key: string) =>
    `/api/workspaces/${linkName}/tasks/${key}/comments`,
};
