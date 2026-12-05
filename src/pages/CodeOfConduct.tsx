import Navbar from "@/components/Navbar";
import CodeOfConduct from "@/components/CodeOfConduct";
import Footer from "@/components/Footer";
import { usePageMeta } from "@/hooks/use-page-meta";
import { PAGES } from "@/data/seo";

const CodeOfConductPage = () => {
  usePageMeta(PAGES.cod);
  return (
    <div className="min-h-screen">
      <Navbar />
      <div className="pt-32 md:pt-40">
        <CodeOfConduct />
      </div>
      <Footer />
    </div>
  );
};

export default CodeOfConductPage;
