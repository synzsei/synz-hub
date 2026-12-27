import { ForgetPendingEmail } from "@/components/auth/forget-pending-email";
import { SessionRefresh } from "@/components/auth/session-refresh";
import { LoadingStatus } from "@/components/loading";
import { QueryProvider } from "@/components/query-provider";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    // Inside a Workspace, its own layout decides how to use the screen.
    <main className="relative mx-auto flex w-full max-w-2xl flex-col gap-4 p-6 has-data-wide:max-w-none has-data-wide:p-0">
      <LoadingStatus />
      <SessionRefresh />
      <ForgetPendingEmail />
      <QueryProvider>{children}</QueryProvider>
    </main>
  );
}
