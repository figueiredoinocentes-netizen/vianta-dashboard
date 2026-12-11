import TopNav from './TopNav';

interface DashboardLayoutProps {
  children: React.ReactNode;
}

/** Protótipo: navegação só no topo (lançador de módulos + separadores), sem menu lateral. */
const DashboardLayout = ({ children }: DashboardLayoutProps) => (
  <div className="min-h-screen bg-background">
    <TopNav />
    <main className="min-h-screen">
      <div className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">{children}</div>
    </main>
  </div>
);

export default DashboardLayout;
