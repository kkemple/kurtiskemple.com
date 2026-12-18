import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

/** The five Writing topics shown in the desktop's Writing app. */
export const blogCategories = [
	"Agents & AI",
	"Developer strategy",
	"Markets",
	"Power & agency",
	"Mind & behavior",
] as const;

const blog = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		category: z.enum(blogCategories).default("Developer strategy"),
		image: z.string().optional(),
		featured: z.boolean().optional(),
		hide: z.boolean().optional(),
	}),
});

export const collections = { blog };
