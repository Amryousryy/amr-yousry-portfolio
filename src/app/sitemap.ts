import type { MetadataRoute } from "next";
import { getPublicProjectEntries } from "@/lib/projects/public-projects";

const BASE_URL = "https://amryousry.com";

export const revalidate = 60;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticEntries: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${BASE_URL}/projects`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/contact`,
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];

  const projects = await getPublicProjectEntries();
  const projectEntries: MetadataRoute.Sitemap = projects.map(({ slug, lastModified }) => ({
      url: `${BASE_URL}/projects/${slug}`,
      lastModified,
      changeFrequency: "monthly",
      priority: 0.8,
  }));

  return [...staticEntries, ...projectEntries];
}
