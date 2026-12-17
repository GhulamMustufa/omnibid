import Navigation from "@/components/Navigation";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import SampleProofSection from "@/components/landing/SampleProofSection";
import PricingSection from "@/components/landing/PricingSection";
import FAQSection from "@/components/landing/FAQSection";
import LandingFooter from "@/components/landing/LandingFooter";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Navigation />

      {/* 1. Hero */}
      <HeroSection />

      {/* 2. How it works — 3 steps */}
      <HowItWorksSection />

      {/* 3. Sample result + honest proof */}
      <SampleProofSection />

      {/* 4. Pricing / waitlist */}
      <PricingSection />

      {/* 5. FAQ */}
      <FAQSection />

      <LandingFooter />
    </div>
  );
}
