import { ThemeMenu } from "@/components/theme";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-4 p-6">
      <p className="text-xl font-semibold">Synz Hub</p>
      {children}
      <ThemeMenu className="self-start" />
    </main>
  );
}
