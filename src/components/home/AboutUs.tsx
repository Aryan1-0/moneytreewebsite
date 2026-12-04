/**
 * About Us section of the home page — intentionally empty, ready to be
 * redesigned.
 *
 * The previous version (the 3D page-turning "Green World Story" book) is
 * switched off in src/pages/Home.tsx but its code is kept as it was:
 *   src/components/home/StoryBook.tsx  (the section)
 *   src/components/book/               (book, pages, page-flip sound)
 * To bring it back, uncomment <StoryBook /> and its import in Home.tsx.
 * A standalone copy also lives in the separate `greenworld-book` project.
 */
export default function AboutUs() {
  return <section id="about" aria-label="About us" />
}
