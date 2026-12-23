/** Where the browser reads and changes things. Also names what's cached. */
export const apiPaths = {
  projects: (linkName: string) => `/api/workspaces/${linkName}/projects`,
  tasks: (linkName: string, prefix: string) =>
    `/api/workspaces/${linkName}/projects/${prefix}/tasks`,
  statuses: (linkName: string, prefix: string) =>
    `/api/workspaces/${linkName}/projects/${prefix}/statuses`,
  task: (linkName: string, key: string) =>
    `/api/workspaces/${linkName}/tasks/${key}`,
};
