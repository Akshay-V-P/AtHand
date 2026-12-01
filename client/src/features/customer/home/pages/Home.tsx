import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/shared/components/Button";
import CategoryCard from "@/features/customer/home/components/CategoryCard";
import ServiceCard from "@/features/customer/home/components/ServiceCard";
import FaqItem from "@/features/customer/home/components/FaqItem";
import ReviewCard from "@/features/customer/home/components/ReviewCard";
import { categoryServices } from "@/features/categories/services/categoryServices";
import { useGeolocation } from "@/hooks/useGeolocation";

const Home = () => {
  const navigate = useNavigate();
  const geo = useGeolocation();
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("");

  const categoriesQuery = useQuery({
    queryKey: ["public", "categories"],
    queryFn: categoryServices.fetchPublicCategories,
    staleTime: 5 * 60 * 1000,
  });

  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data]
  );

  const selectedCategory = useMemo(
    () => categories.find((cat) => cat.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId]
  );

  const totalExpertsCount = useMemo(
    () => categories.reduce((sum, cat) => sum + (cat.expertCount || 0), 0),
    [categories]
  );

  const popularServicesQuery = useQuery({
    queryKey: [
      "public",
      "popular-services",
      selectedCategoryId,
      geo.latitude,
      geo.longitude,
    ],
    queryFn: () =>
      categoryServices.fetchPopularServices({
        limit: 8,
        categoryId: selectedCategoryId || undefined,
        lat: geo.latitude,
        lng: geo.longitude,
        radius: 25,
      }),
    enabled: !geo.isLoading,
    staleTime: 2 * 60 * 1000,
  });

  const popularServices = popularServicesQuery.data ?? [];
  const isServicesLoading = geo.isLoading || popularServicesQuery.isLoading;

  const browseCategoryUrl = selectedCategoryId
    ? `/services?categoryId=${encodeURIComponent(selectedCategoryId)}`
    : "/services";

  return (
    <>
      {/* 2. HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 mt-4">
        <div className="bg-gradient-to-b from-[#d4f0ff] via-[#BFE7FF] to-[#FEFFE8] rounded-[2.5rem] p-6 sm:p-6 md:p-24 text-center flex flex-col items-center justify-center">
          <p className="text-sm font-bold tracking-widest text-gray-500 uppercase mb-4 ">
            Troubleshoot problem before hiring
          </p>
          <h1 className="text-5xl md:text-7xl font-extrabold text-gray-900 leading-[1.1] mb-6 max-w-3xl mx-auto">
            Simple way to hire with confidence
          </h1>
          <p className="text-gray-600 font-medium text-lg mb-10 max-w-xl mx-auto">
            Book verified local experts for home, office or personal needs - safe, reliable, and hassle-free.
          </p>

          {/* Ask AI Search Bar */}
          <div className="flex items-center bg-white/90 backdrop-blur-lg p-1.5 rounded-2xl w-full max-w-2xl h-14 shadow-xl border border-white/50">
            <span className="sm:pl-4 text-gray-400">✨</span>
            <input
              type="text"
              placeholder="What do you need help with?"
              className="flex-1 bg-transparent px-2 sm:px-4 py-3 text-xs md:text-sm focus:outline-none text-gray-800 placeholder-gray-400"
            />
            <Button className="rounded-xl !px-2 md:h-auto">Ask AI</Button>
          </div>
        </div>
      </section>

      {/* 3. CATEGORIES */}
      <section className="max-w-7xl mx-auto px-4 py-16">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <h2 className="text-2xl font-extrabold text-gray-900">Select Category</h2>
          <Link
            to={browseCategoryUrl}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:text-gray-900 transition-colors"
          >
            {selectedCategory
              ? `Browse ${selectedCategory.name}`
              : "Browse all services"}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {categoriesQuery.isLoading ? (
          <div className="flex overflow-x-auto gap-4 pb-4 hide-scrollbar">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="min-w-[155px] min-h-32 sm:min-h-28 rounded-2xl border border-gray-200 bg-gray-100 animate-pulse p-4 shrink-0"
              />
            ))}
          </div>
        ) : categoriesQuery.isError ? (
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-500">
            Unable to load categories right now.
            <button
              type="button"
              onClick={() => void categoriesQuery.refetch()}
              className="ml-2 font-semibold text-gray-900 underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : categories.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-500">
            No active service categories available yet.
          </div>
        ) : (
          <div className="flex overflow-x-auto gap-4 pb-4 hide-scrollbar">
            <CategoryCard
              slug="all"
              title="All Services"
              subtitle={`${totalExpertsCount} ${totalExpertsCount === 1 ? "Expert" : "Experts"}`}
              isActive={selectedCategoryId === ""}
              onClick={() => setSelectedCategoryId("")}
            />
            {categories.map((category) => (
              <CategoryCard
                key={category.id}
                icon={category.icon}
                slug={category.slug || category.name}
                title={category.name}
                subtitle={`${category.expertCount} ${category.expertCount === 1 ? "Expert" : "Experts"}`}
                isActive={selectedCategoryId === category.id}
                onClick={() =>
                  setSelectedCategoryId((prev) =>
                    prev === category.id ? "" : category.id
                  )
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* 4. STATS & SERVICES (Gray Background Area) */}
      <div className="bg-[#F8F9FA] py-20">
        <div className="max-w-7xl  mx-auto px-4">
          <div className="flex flex-col gap-12 items-start justify-items-center mb-20">
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 leading-snug lg:w-1/2">
              At<span className="text-red-500">.</span>Hand connects you with top-rated neighborhood technicians for mechanical breakdowns, utility faults, and daily errands —{" "}
              <span className="text-gray-400">
                so you can feel at home instantly without worrying about overcharging.
              </span>
            </h2>
            <div className="md:flex md:items-center md:justify-around w-full grid grid-cols-2 gap-8">
              <div>
                <h4 className="text-3xl font-extrabold text-gray-900 text-center md:text-left">700k+</h4>
                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mt-1">Electronics repaired</p>
              </div>
              <div>
                <h4 className="text-3xl font-extrabold text-gray-900 text-center md:text-left">1.5M+</h4>
                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mt-1">Homes repaired</p>
              </div>
              <div>
                <h4 className="text-3xl font-extrabold text-gray-900 text-center md:text-left">1M+</h4>
                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mt-1">Parts replaced</p>
              </div>
              <div>
                <h4 className="text-3xl font-extrabold text-gray-900 text-center md:text-left">80k+</h4>
                <p className="text-xs text-gray-500 font-bold uppercase tracking-wider mt-1">Happy clients</p>
              </div>
            </div>
          </div>

          <div className="text-center mb-10">
            <h2 className="text-3xl font-extrabold text-gray-900">
              {selectedCategory
                ? `Popular ${selectedCategory.name} Services`
                : "Popular Services near you"}
            </h2>
            <p className="text-gray-500 font-medium mt-2">
              {selectedCategory
                ? `Top-rated experts offering ${selectedCategory.name.toLowerCase()} services`
                : "Find experts to help you get things done"}
            </p>
          </div>

          {isServicesLoading ? (
            <div className="flex overflow-x-auto gap-6 pb-8 hide-scrollbar">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white p-4 rounded-2xl border border-gray-100 min-w-[260px] w-[270px] h-[310px] shrink-0 animate-pulse"
                >
                  <div className="w-full h-40 bg-gray-200 rounded-xl mb-4" />
                  <div className="h-4 bg-gray-200 rounded w-1/2 mb-3" />
                  <div className="h-5 bg-gray-200 rounded w-3/4 mb-6" />
                  <div className="h-4 bg-gray-100 rounded w-full" />
                </div>
              ))}
            </div>
          ) : popularServicesQuery.isError ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-sm text-gray-500 max-w-xl mx-auto">
              Could not load popular services right now.
              <button
                type="button"
                onClick={() => void popularServicesQuery.refetch()}
                className="ml-2 font-semibold text-gray-900 underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : popularServices.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center max-w-xl mx-auto">
              <Sparkles className="w-8 h-8 text-gray-400 mx-auto mb-3" />
              <p className="font-bold text-gray-800">
                {selectedCategory
                  ? `No active services found in ${selectedCategory.name} yet`
                  : "No popular services available right now"}
              </p>
              <p className="text-sm text-gray-500 mt-1">
                Explore all providers or switch categories to discover available experts.
              </p>
              <div className="mt-5 flex items-center justify-center gap-3">
                {selectedCategoryId && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId("")}
                    className="px-4 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                  >
                    Show all categories
                  </button>
                )}
                <Link
                  to={browseCategoryUrl}
                  className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-semibold hover:bg-black transition-colors"
                >
                  Browse services
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div
                className={`flex overflow-x-auto gap-6 pb-6 hide-scrollbar ${
                  popularServices.length <= 3 ? "md:justify-center" : ""
                }`}
              >
                {popularServices.map((service) => (
                  <ServiceCard
                    key={service.id}
                    title={service.name}
                    location={service.providerLocation || "Local Area"}
                    price={service.startingPrice}
                    pricingType={service.pricingType}
                    rating={service.providerRating}
                    reviewCount={service.providerTotalReviews}
                    mediaKeys={service.media}
                    providerName={service.providerName}
                    categoryName={service.categoryName}
                    distanceKm={service.distanceKm}
                    onClick={() => navigate(`/providers/${service.providerId}`)}
                  />
                ))}
              </div>

              <div className="text-center mt-4">
                <Link
                  to={browseCategoryUrl}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-gray-200 text-sm font-semibold text-gray-800 hover:bg-gray-50 shadow-xs transition-colors"
                >
                  {selectedCategory
                    ? `Explore all ${selectedCategory.name} providers`
                    : "Explore all services"}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 5. FAQ SECTION */}
      <section className="max-w-5xl mx-auto px-4 py-24 flex flex-col md:flex-row gap-16">
        <div className="md:w-1/3">
          <div className="w-16 h-16 border-2 border-gray-900 rounded-full flex items-center justify-center text-4xl font-light mb-6">?</div>
          <h2 className="text-4xl font-extrabold text-gray-900 leading-tight">Frequently<br/>asked<br/>questions</h2>
        </div>
        <div className="md:w-2/3 bg-gray-50/50 rounded-3xl p-6 md:p-8 border border-gray-100">
          <div className="space-y-2">
            <FaqItem question="How do I book a service?" />
            <FaqItem question="Are all providers verified?" />
            <FaqItem question="Can I reschedule or cancel a booking?" />
            <FaqItem question="What payment method do you accept?" />
            <FaqItem question="What is At.Hand AI?" />
          </div>
        </div>
      </section>

      {/* 6. TESTIMONIALS */}
      <section className="max-w-7xl mx-auto px-4 pb-24">
        <div className="mb-8">
          <div className="text-green-500 text-xl mb-2">
            ★★★★★ <span className="text-sm text-gray-900 font-bold underline ml-2">4892 Reviews</span>
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900">Hear from our customers</h2>
        </div>

        <div className="flex overflow-x-auto gap-6 pb-4 hide-scrollbar">
          <ReviewCard name="Sarah J." review="Booking a cleaner took less than 5 minutes, and the service was excellent. I love how easy it is to rebook." />
          <ReviewCard name="Mike T." review="The AI troubleshooting actually helped me fix my washing machine without needing to call someone! Saved me money." isHighlighted={true} />
          <ReviewCard name="Emily R." review="Professional and on time. The pricing was transparent and exactly what I was quoted in the app." />
        </div>
      </section>
    </>
  );
};

export default Home;
