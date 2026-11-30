interface MarkdownNode {
	type: string;
	lang?: string | null;
	children?: MarkdownNode[];
}

interface MarkdownFile {
	data: {
		astro?: {
			frontmatter?: Record<string, unknown>;
		};
	};
}

function containsMath(node: MarkdownNode): boolean {
	if (node.type === "math" || node.type === "inlineMath") return true;
	if (node.type === "code" && node.lang === "math") return true;
	return node.children?.some(containsMath) ?? false;
}

/** Sets `frontmatter.math` from the parsed tree so the layout cannot drift from the post. */
export function remarkMarkMath() {
	return (tree: MarkdownNode, file: MarkdownFile) => {
		file.data.astro ??= {};
		file.data.astro.frontmatter ??= {};
		file.data.astro.frontmatter.math = containsMath(tree);
	};
}
