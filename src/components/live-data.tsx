import {
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";

/**
 * Gives a page's components the data that the server already read. `data` holds
 * it by API address, exactly as that address would answer.
 */
export function LiveData({
  data,
  children,
}: {
  data: Record<string, unknown>;
  children: React.ReactNode;
}) {
  const client = new QueryClient();
  for (const [path, value] of Object.entries(data)) {
    client.setQueryData([path], value);
  }
  return (
    <HydrationBoundary state={dehydrate(client)}>{children}</HydrationBoundary>
  );
}
