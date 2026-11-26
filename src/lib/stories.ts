// Content for the /stories page. Edit the text or swap the photos here — no page code to touch.
// Photos live in public/stories/. They are mood/inspiration imagery, NOT product photos
// (they don't show MahgulRathore pieces) — replace them with the brand's own photography when available.

export interface StoryChapter {
  number: string;
  eyebrow: string;
  title: string;
  body: string[];
  image: string;
  alt: string;
  orientation: "portrait" | "landscape";
  focus: "top" | "center";
}

export const chapters: StoryChapter[] = [
  {
    number: "01",
    eyebrow: "LAYERS",
    title: "The Jacket",
    body: [
      "A good jacket does the quiet work. It sits over everything, keeps its shape, and looks better the longer you wear it.",
      "We start every jacket from one question: what does it need to do, and what can we leave out?",
    ],
    image: "/stories/layers.jpg",
    alt: "A man in a black leather jacket standing in a forest at dusk",
    orientation: "portrait",
    focus: "top",
  },
  {
    number: "02",
    eyebrow: "BASICS",
    title: "The Everyday Tee",
    body: [
      "The t-shirt is the piece you reach for without thinking. That is exactly why the details matter — the neckline, the drop of the shoulder, the way it hangs.",
      "Simple is not the same as easy. It takes more decisions to make something look effortless.",
    ],
    image: "/stories/basics.jpg",
    alt: "A neat stack of folded t-shirts in black, white and olive",
    orientation: "landscape",
    focus: "center",
  },
  {
    number: "03",
    eyebrow: "DETAILS",
    title: "Small Decisions",
    body: [
      "Nothing on a piece is there by accident. Stitching, seams, proportions — small choices you might never consciously notice, and would immediately miss if they were gone.",
    ],
    image: "/stories/details.jpg",
    alt: "Hands guiding fabric through a sewing machine",
    orientation: "portrait",
    focus: "center",
  },
  {
    number: "04",
    eyebrow: "OUT IN THE WORLD",
    title: "Made to Be Worn",
    body: [
      "Clothes only mean something once they leave the rack. On the street, on the train, in the rain — they become part of your day.",
      "We design with that in mind: pieces that move with you and quietly do their job.",
    ],
    image: "/stories/street.jpg",
    alt: "A person in a black hoodie standing on a city street",
    orientation: "portrait",
    focus: "center",
  },
];

export interface MoodImage {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export const moodBoard: MoodImage[] = [
  { src: "/stories/g1.jpg", alt: "A man in a black leather jacket in soft studio light", width: 900, height: 1347 },
  { src: "/stories/g6.jpg", alt: "A man in a black jacket against a white wall", width: 1100, height: 733 },
  { src: "/stories/g2.jpg", alt: "A white jacket hanging on a rail, in black and white", width: 900, height: 1358 },
  { src: "/stories/g5.jpg", alt: "A man in a leather jacket, in black and white", width: 900, height: 1125 },
  { src: "/stories/g3.jpg", alt: "Clothes hanging on a white rail against a soft green wall", width: 900, height: 1350 },
  { src: "/stories/g4.jpg", alt: "A person in a grey hoodie seen from behind, studio backdrop", width: 900, height: 1350 },
];
