import React from 'react';
import Hero from '../components/landing/Hero';
import StatsBar from '../components/landing/StatsBar';
import SocialProof from '../components/landing/SocialProof';
import FeaturesGrid from '../components/landing/FeaturesGrid';
import HowItWorks from '../components/landing/HowItWorks';
import InteractiveDemo from '../components/landing/InteractiveDemo';
import PricingCards from '../components/landing/PricingCards';
import FinalCTA from '../components/landing/FinalCTA';
import Footer from '../components/landing/Footer';

const Landing = () => {
  return (
    <div className="min-h-screen bg-white">
      <Hero />
      <StatsBar />
      <SocialProof />
      <FeaturesGrid />
      <HowItWorks />
      <InteractiveDemo />
      <PricingCards />
      <FinalCTA />
      <Footer />
    </div>
  );
};

export default Landing;