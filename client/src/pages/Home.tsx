import { Hero } from "@/components/home/Hero";
import { DestinationsGrid } from "@/components/home/DestinationsGrid";
import { FeaturedTours } from "@/components/home/FeaturedTours";
import { PromotionalCarousel } from "@/components/home/PromotionalCarousel";
import { Collections } from "@/components/home/Collections";
import { PlanTrip } from "@/components/home/PlanTrip";
import { SupportSection } from "@/components/home/SupportSection";
import { Testimonials } from "@/components/home/Testimonials";
import { FaqSection } from "@/components/home/FaqSection";
import { RecentlyViewedTours } from "@/components/home/RecentlyViewedTours";
import { PageTitle } from "@/components/PageTitle";
import { PAGE_META, graph, websiteJsonLd } from "@/lib/seo";
import { FeatureGate } from "@/components/FeatureGate";
import { TravelSearchTabs } from "@/components/home/TravelSearchTabs";

export const Home = () => {
    return (
        <div className="bg-background min-h-screen">
            <PageTitle
                title={PAGE_META.home.title}
                description={PAGE_META.home.description}
                jsonLd={graph(websiteJsonLd())}
            />
            <h1 className="sr-only">{PAGE_META.home.h1}</h1>
            <Hero />
            <FeatureGate any>
                <TravelSearchTabs />
            </FeatureGate>
            <FeaturedTours />
            <RecentlyViewedTours />
            <DestinationsGrid />
            <PromotionalCarousel />
            <Collections />
            <PlanTrip />
            <Testimonials />
            <FaqSection />
            <SupportSection />
        </div>
    );
};
