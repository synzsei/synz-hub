import { SessionRefresh } from "@/components/auth/session-refresh";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-6">
      <SessionRefresh />
      {children}
    </main>
  );
}
