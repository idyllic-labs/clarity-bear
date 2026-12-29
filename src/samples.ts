/* Two invented ideas for the `idea` guide. Each has prepared answers, some of
   them poor on purpose. The last answer in each list is the specific one. */
export type Sample = { id: string; name: string; text: string; replies: Record<string, string[]> };

export const SAMPLES: Sample[] = [
  {
    id: "cafe",
    name: "Café leftovers",
    text: "Something to help with the food we throw away at the café.",
    replies: {
      who: ["Everyone who hates waste.", "The baker.", "Dana Reyes, who closes the café on Pine Street."],
      trouble: ["A lot of things get wasted.", "Last Tuesday Dana threw out 14 croissants at closing."],
      proof: ["People would love it.", "The bin goes from 14 croissants a night to 3, counted on June 1."],
      today: ["They sort of deal with it.", "Every night Dana spends 20 minutes calling the shelter."],
      step: ["We will figure it out later.", "Next month I start on the app.", "Tomorrow Dana writes the count on the whiteboard."],
      when: ["Soon.", "In two weeks."],
      limits: ["It could do many things later.", "No app. The most I will spend is $40."],
    },
  },
  {
    id: "goldfish",
    name: "Goldfish raincoat",
    text: "A raincoat for a goldfish.",
    replies: {
      who: ["Harold, who lives in the pond in Mill Park."],
      trouble: ["Last Tuesday it rained for 3 hours and Harold got wet."],
      proof: ["By May 1 Harold goes from 100% wet to 0% wet."],
      today: ["Every day Harold spends 24 hours under water."],
      step: ["Tomorrow Dana measures Harold."],
      when: ["By May 1."],
      limits: ["No sleeves. At most $12."],
    },
  },
];
