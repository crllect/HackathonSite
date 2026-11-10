export type Side = "left" | "right" | "center";

export type BridgeKind = "brick" | "footbridge" | "smoot" | "longfellow";

export type StopId = "schedule" | "location" | "faq" | "sponsors" | "signup";

export type StopMeta = {
  id: StopId;
  side: Side;
  landmark: string;
  bridge?: BridgeKind;
  title: string;
  navLabel?: string;
  accent: string;
};

export type ScheduleItem = { time?: string; title: string; note?: string };

export type ScheduleDay = { label: string; items: ScheduleItem[] };

export type FaqItem = { question: string; answer: string; link?: { href: string; label: string } };

export type Sponsor = { name: string; url: string; logo: string };

export const event = {
  name: "RindgeHacks",
  tagline: "A day of building weird, wonderful things with other students, hosted at CRLS.",
  date: "Date: N/A",
  city: "Cambridge, MA",
  signupUrl: "#",
  contactEmail: "27lglorioso@cpsd.us",
  riverLengthSmoots: 3500,
};

export const riverPhoto: string | undefined = undefined;

export const venue = {
  name: "CRLS",
  directions: "Directions and entrance info coming soon.",
  mapUrl: "https://www.openstreetmap.org/search?query=Cambridge%20Rindge%20and%20Latin%20School",
};

export const stops: StopMeta[] = [
  { id: "schedule", side: "left", landmark: "Anderson Memorial Bridge", bridge: "brick", title: "The schedule", navLabel: "Schedule", accent: "var(--red)" },
  { id: "location", side: "right", landmark: "Weeks Footbridge", bridge: "footbridge", title: "Where we're docking", navLabel: "Location", accent: "var(--blue)" },
  { id: "faq", side: "left", landmark: "Harvard Bridge", bridge: "smoot", title: "Questions? Answers.", navLabel: "FAQ", accent: "var(--orange)" },
  { id: "sponsors", side: "right", landmark: "Longfellow Bridge", bridge: "longfellow", title: "Our sponsors", navLabel: "Sponsors", accent: "var(--green)" },
  { id: "signup", side: "center", landmark: "Boston Harbor", title: "Come hack with us", accent: "var(--red)" },
];

export const schedule: ScheduleDay[] = [
  {
    label: "Date and times: N/A",
    items: [
      { title: "Doors open", note: "Check in, grab breakfast and a name tag" },
      { title: "Opening ceremony" },
      { title: "Hacking starts", note: "Find a team or fly solo" },
      { title: "Beginner workshop", note: "Never coded? Start here" },
      { title: "Lunch" },
      { title: "Snacks + mini events" },
      { title: "Dinner" },
      { title: "Demos", note: "Show off what you made" },
      { title: "Awards + closing" },
    ],
  },
];

export const faqs: FaqItem[] = [
  {
    question: "Who can come?",
    answer: "Any middle or high schooler, up to age 19. You don't have to go to CRLS: come from anywhere.",
  },
  {
    question: "How much does it cost?",
    answer: "Nothing. Food, swag, and a full day of hacking are free.",
  },
  {
    question: "I've never coded before. Can I still come?",
    answer: "Yes! We'll run beginner workshops and have mentors around all day. Plenty of people build their very first project at a hackathon.",
  },
  {
    question: "What should I bring?",
    answer: "A laptop, a charger, a water bottle, and anything that keeps you comfy. We've got the food covered.",
  },
  {
    question: "What can I make?",
    answer: "Anything you want: games, apps, websites, hardware, art, music. Work alone or in a small team. Around four people is a good size; please don't form a team of ten.",
  },
  {
    question: "My parents have questions.",
    answer: "We love that. Have them email us and we'll walk them through safety, supervision, and the schedule.",
    link: { href: `mailto:${event.contactEmail}`, label: event.contactEmail },
  },
  {
    question: "What's Hack Club?",
    answer: "A nonprofit network of high school coders and makers around the world. RindgeHacks is run by students, with support from Hack Club.",
    link: { href: "https://hackclub.com/", label: "hackclub.com" },
  },
  {
    question: "Is there a code of conduct?",
    answer: "Yes. Everyone at RindgeHacks, from hackers to organizers, follows the Hack Club Code of Conduct.",
    link: { href: "https://hackclub.com/conduct/", label: "Read the code of conduct" },
  },
];

export const sponsors: Sponsor[] = [];

export const openSponsorSlots = 4;

export const footerLinks = [
  { label: "Hack Club", href: "https://hackclub.com/" },
  { label: "Slack", href: "https://hackclub.com/slack/" },
  { label: "Clubs", href: "https://hackclub.com/clubs/" },
  { label: "Hackathons", href: "https://hackathons.hackclub.com/" },
  { label: "Code of Conduct", href: "https://hackclub.com/conduct/" },
];
