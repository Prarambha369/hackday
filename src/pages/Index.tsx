import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import About from "@/components/About";
import Schedule from "@/components/Schedule";
import Challenges from "@/components/Challenges";
import Judges from "@/components/Judges";
import Sponsors from "@/components/Sponsors";
import Team from "@/components/Team";
import Community from "@/components/Community";
import FAQ from "@/components/FAQ";
import Footer from "@/components/Footer";
import { usePageMeta } from "@/hooks/use-page-meta";
import { PAGES } from "@/data/seo";
import Chatbot from "@/components/Chatbot";

const Index = () => {
  usePageMeta(PAGES.home);
  return (
    <div className="min-h-screen">
      <Navbar />
      <Hero />
      <About />
      <Schedule />
      <Challenges />
      <Judges />
      <Sponsors />
      <Team />
      <Community />
      <FAQ />
      <Footer />
      <Chatbot />
    </div>
  );
};

export default Index;
