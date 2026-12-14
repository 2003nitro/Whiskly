import { RecipeSummary } from './recipe.service';

export function matchesQuery(recipe: RecipeSummary, query: string): boolean {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (terms.length === 0) return true;

    const title = recipe.title.toLowerCase();
    const tags = (recipe.tags ?? []).map(t => t.toLowerCase());

    return terms.every(term => {
        if (term.startsWith('#')) {
            const wanted = term.slice(1).replace(/[-_]/g, ' ');
            return wanted === '' || tags.some(t => t.includes(wanted));
        }
        return title.includes(term);
    });
}