import Nav from "@/components/Nav";


export default function TabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell">
      
      <main className="content">{children}</main>
      <Nav />
    </div>
  );
}
