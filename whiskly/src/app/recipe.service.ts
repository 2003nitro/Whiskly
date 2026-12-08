import { Injectable } from '@angular/core';
import { createClient } from '@supabase/supabase-js';
import { environment } from '../environments/environment';

export interface RecipeSummary {
  id: number;
  title: string;
  servings: number | null;
  yield_unit: string | null;
  total_minutes: number | null;
  tags: string[];
  rating: number | null;
  image_path: string | null;
}

export interface RecipeIngredient {
  id: number;
  quantity: number | null;
  unit: string | null;
  grams: number | null;
  note: string | null;
  section: string | null;
  sort_order: number;
  ingredients: { name: string };
}

export interface RecipeDetail extends RecipeSummary {
  instructions: string | null;
  prep_minutes: number | null;
  cook_minutes: number | null;
  source_url: string | null;
  recipe_ingredients: RecipeIngredient[];
  required_tools: string[] | null;

}

@Injectable({ providedIn: 'root' })
export class RecipeService {
  private supabase = createClient(environment.supabaseUrl, environment.supabaseKey);

  // all recipes, for the list page
  async getRecipes(category?: string): Promise<RecipeSummary[]> {
    let query = this.supabase
      .from('recipes')
      .select('id, title, servings, yield_unit, total_minutes, tags, rating, image_path')
      .order('title');

      if (category && category !== 'all'){
        query = query.contains('categories', [category]);
      
      }
      const { data, error } = await query;
      if (error) throw error;
      return data ?? [];
  }

  // one recipe with its ingredients, for the recipe page
  async getRecipe(id: number): Promise<RecipeDetail | null> {
    const { data, error } = await this.supabase
      .from('recipes')
      .select(`
        id, title, servings, yield_unit, total_minutes, prep_minutes, cook_minutes,
        tags, source_url, instructions, image_path, required_tools,
        recipe_ingredients (
          id, quantity, unit, grams, note, section, sort_order,
          ingredients ( name )
        )
      `)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    return data as unknown as RecipeDetail | null;
  }

  photoUrl(path: string | null | undefined): string | null {
    if (!path) return null;
    return this.supabase.storage.from('recipe-photos').getPublicUrl(path).data.publicUrl;
  }

  toolIconUrl(name: string): string {
  return this.supabase.storage.from('required-tool-icons').getPublicUrl(`${name}.png`).data.publicUrl;
  }
}