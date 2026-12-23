import Navbar from '../components/layout/Navbar'
import Footer from '../components/layout/Footer'
import Hero from '../components/home/Hero'
import AboutUs from '../components/home/AboutUs'
// The 3D story book (About Us / Why Us / How It Works) is switched off while
// About Us is redesigned. Its code is kept — uncomment to bring it back.
// import StoryBook from '../components/home/StoryBook'
import ExploreNetwork from '../components/home/ExploreNetwork'
import Features from '../components/home/Features'
import HowItWorks from '../components/home/HowItWorks'
import Tokenomics from '../components/home/Tokenomics'
// The old "Plant your first tree today" call to action, replaced by JoinTheChange. Kept — swap back if needed.
// import CTA from '../components/home/CTA'
// The earlier forest version, replaced by WispInvites. Kept — swap back if needed.
// import JoinTheChange from '../components/home/JoinTheChange'
// V1 "Wisp invites you" / V2 "Wisp's garden", with a switch to compare them
import WispChoice from '../components/home/join/WispChoice'

export default function Home() {
  return (
    <div className="min-h-screen">
      <Navbar />
      <main>
        <Hero />
        <AboutUs />
        {/* <StoryBook /> */}
        <ExploreNetwork />
        <Features />
        <HowItWorks />
        <Tokenomics />
        {/* <CTA /> */}
        {/* <JoinTheChange /> */}
        <WispChoice />
      </main>
      <Footer />
    </div>
  )
}
