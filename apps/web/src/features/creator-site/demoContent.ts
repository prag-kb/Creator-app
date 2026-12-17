/**
 * Demo content for the creator site preview, copied from Figma's 3g frame.
 * The username and avatar come from 3f; everything else is this demo until the creator
 * builds their real site.
 */
export const DEMO_SITE = {
  name: "Maya Chen",
  coverSrc: "/site_cover.png",
  avatarSrc: "/site_avatar.jpg",
  bio: "Yoga teacher & wellness coach · slow living advocate. Sharing what's helping me build a life that feels good, one mindful step at a time",
  highlights: ["Yoga", "Recipes", "Studio", "Q&A", "Notes", "Travel"],
  highlightSrc: "/highlight.png",
  feedFilters: ["All", "Members Only", "Public"],
  posts: [
    {
      id: "market-haul",
      pinned: true,
      age: "1h ago",
      layout: "five" as const,
      caption: "Sunday market haul + what's in my studio bag this week",
    },
    {
      id: "first-year",
      pinned: false,
      age: "2h ago",
      layout: "text" as const,
      text: "Three things I wish someone told me before my first year of teaching yoga: your body will not look like your students' bodies, rest is a practice not a reward, and the…",
    },
    {
      id: "studio-shoot",
      pinned: false,
      age: "5h ago",
      layout: "three" as const,
      caption: "Studio shoot",
    },
    { id: "older", pinned: false, age: "18h ago", layout: "three" as const },
  ],
  event: {
    label: "Upcoming event",
    title: "Live Q&A: Building a Slow Morning Routine",
    when: "Sun, Aug 24 · 7:00 PM",
    action: "Set Reminder",
    slides: 3,
  },
  subscriptions: [
    { id: "community", name: "Community", price: "₹199", period: "/mo", perks: "Community posts & Lives" },
    { id: "inner-circle", name: "Inner Circle", price: "₹599", period: "/mo", perks: "Everything + 1:1 access" },
  ],
} as const;

export type DemoPost = (typeof DEMO_SITE.posts)[number];
