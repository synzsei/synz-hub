import { LoadingStatus } from "@/components/loading";
import { ThemeMenu } from "@/components/theme";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-4 p-6">
      <LoadingStatus />
      <p className="text-xl font-semibold">Synz Hub</p>
      {children}
      <ThemeMenu className="self-start" />
    </main>
  );
}
