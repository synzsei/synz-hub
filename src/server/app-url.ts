/**
 * The app's own address, without a slash at the end, and any others it answers
 * at. Vercel gives each preview two: one per branch, one per deploy.
 */
export function appUrls(): [string, ...string[]] {
  if (process.env.BETTER_AUTH_URL) return [process.env.BETTER_AUTH_URL];
  const previews = [process.env.VERCEL_BRANCH_URL, process.env.VERCEL_URL]
    .filter((host) => host !== undefined)
    .map((host) => `https://${host}`);
  const [first = "http://localhost:3000", ...rest] = previews;
  return [first, ...rest];
}
