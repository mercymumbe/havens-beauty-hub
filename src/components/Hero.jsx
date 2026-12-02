
import {
  ArrowRight,
  Package,
  TrendingUp,
  ChartNoAxesCombined,
} from "lucide-react";

function Hero() {
  return (
    <section id="home" className="bg-purple-100 m-5 boder rounded-lg text-purple-dark overflow-hidden">

      <div className="max-w-7xl mx-auto px-5 lg:px-8 py-20 lg:py-28">

        <div className="grid lg:grid-cols-2 gap-14 items-center">

          {/* Hero Content */}
          <div>

            <span className="inline-block border border-champagne/40 bg-white text-purple px-4 py-2 rounded-full text-sm mb-7">
              Smart inventory management for beauty businesses
            </span>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold leading-tight mb-6">
              Manage Your
              <span className="block text-champagne">
                Beauty Business
              </span>
              With Confidence.
            </h1>

            <p className="text-purple-100 text-base sm:text-lg leading-8 max-w-xl mb-9">
              Take control of your cosmetics inventory, track sales,
              monitor profits and make smarter business decisions
              with one simple management system.
            </p>

            {/* Buttons */}
            <div className="flex flex-col sm:flex-row gap-4">

              <a
                href="#get-started"
                className="flex justify-center items-center gap-3 bg-champagne text-purple-dark px-7 py-4 rounded-lg font-semibold hover:bg-white transition"
              >
                Get Started
                <ArrowRight size={19} />
              </a>

              <a
                href="#features"
                className="flex justify-center items-center border border-white/30 px-7 py-4 rounded-lg font-medium hover:bg-white transition"
              >
                Explore Features
              </a>

            </div>

          
          </div>

         {/* heros image */}
          <div className="relative">

            <div className="absolute -top-12 -right-10 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl"></div>

           

          </div>

        </div>

      </div>
    </section>
  );
}

export default Hero;
