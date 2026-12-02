
import CallToAction from "../components/CallToAction"
import DashboardPreview from "../components/DashboardPreview"
import Features from "../components/Features"
import Hero from "../components/Hero"
import HowItWorks from "../components/HowItWorks"
import Navbar from "../components/Navbar"


function LandingPage() {
  return (<>
  <Navbar/>
    <Hero/>
    <Features/>
   <DashboardPreview/> 
   <HowItWorks/>
   <CallToAction/>
  </>
    
  )
}

export default LandingPage