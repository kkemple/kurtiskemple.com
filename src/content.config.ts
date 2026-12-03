import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const homepageSectionSchema = z.enum([
	"applied-ai-agentic-systems",
	"market-research-competitive-intelligence",
	"developer-enablement-platform-strategy",
	"clarity-power-agency",
]);

const faqItemSchema = z.object({
	question: z.string(),
	answer: z.string(),
});

const definedTermSchema = z.object({
	name: z.string(),
	description: z.string(),
});

const blog = defineCollection({
	loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/blog" }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		updatedDate: z.coerce.date().optional(),
		image: z.string().optional(),
		math: z.boolean().optional(),
		about: definedTermSchema.optional(),
		faq: z.array(faqItemSchema).optional(),
		featured: z.boolean().optional(),
		hide: z.boolean().optional(),
		homepage: z
			.object({
				section: homepageSectionSchema,
				order: z.number().int().positive(),
			})
			.optional(),
	}),
});

export const collections = { blog };
