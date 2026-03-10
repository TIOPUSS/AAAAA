import Sidebar from "./Sidebar";

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <div className="flex flex-col w-0 flex-1 overflow-hidden border-l border-border">
        <main className="flex-1 overflow-y-auto bg-background px-4 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
