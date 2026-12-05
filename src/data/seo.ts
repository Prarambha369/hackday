/**
 * Per-page <title> and meta description. Used by the build-time prerender
 * (scripts/prerender.mjs) to write each page's served HTML head, and by the
 * pages themselves to keep document.title right after client-side navigation.
 * Keep titles about 30-60 characters and descriptions about 120-160.
 */
export const SITE_URL = "https://hackday.butwalhacks.com";

export type PageMeta = { path: string; title: string; description: string };

export const PAGES: Record<"home" | "cod", PageMeta> = {
  home: {
    path: "/",
    title: "HackDay Butwal | MLH Student Hackathon in Butwal, Nepal",
    description:
      "HackDay Butwal was a free, 10-hour, beginner-friendly MLH student hackathon in Butwal, Nepal, held January 17, 2026 at Lumbini World School by Butwal Hacks.",
  },
  cod: {
    path: "/cod",
    title: "Code of Conduct | HackDay Butwal Student Hackathon",
    description:
      "The HackDay Butwal Code of Conduct: expected and unacceptable behaviour, scope, how to report a concern, and how organizers enforce it at this teen hackathon.",
  },
};
