export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center gap-6 p-6">
      <p className="text-center text-2xl font-semibold tracking-tight">
        Synz Hub
      </p>
      {children}
    </main>
  );
}
