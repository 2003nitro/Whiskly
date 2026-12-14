import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink, Router } from '@angular/router';
import { RecipeDetail, RecipeIngredient, RecipeService } from '../recipe.service';
import { Location } from '@angular/common';

@Component({
  selector: 'app-recipe-page',
  imports: [RouterLink],
  templateUrl: './recipe-page.html',
  styleUrl: './recipe-page.css',
})
export class RecipePage {
  private service = inject(RecipeService);
  private route = inject(ActivatedRoute);
  private recipeId = 0;
  private location = inject(Location);
  private router = inject(Router);

  checked = signal<Set<number>>(new Set());
  doneSteps = signal<Set<number>>(new Set());

  recipe = signal<RecipeDetail | null>(null);
  loading = signal(true);
  error = signal(false);

  // Multiplier Variables
  multiplier = signal(1);
  preset = [0.5, 1, 2, 3]


  photoFailed = signal(false);
  clearView = signal(false);


  totalIngredients = computed(() => this.recipe()?.recipe_ingredients.length ?? 0);
  checkedCount = computed(() => {
  const ids = new Set(this.recipe()?.recipe_ingredients.map(i => i.id));
  return [...this.checked()].filter(id => ids.has(id)).length;
});


  goBack(): void {
    if (window.history.length > 1) {
      this.location.back();                          // back to the list you came from
    } else {
      this.router.navigate(['/category', 'all']);    // opened directly: go to all recipes
    }
  }


  setMultiplier(value: number) {
    if (Number.isFinite(value) && value > 0 && value <= 5) {
      this.multiplier.set(value);
    }
  }

  onMultiplierInput(event: Event): void {
    this.setMultiplier(parseFloat((event.target as HTMLInputElement).value));
  }

  formatGrams(grams: number): string {
    return String(Math.round(grams * this.multiplier()));
  }


  photo = computed(() => this.photoFailed() ? null : this.service.photoUrl(this.recipe()?.image_path));

  toggleClear(): void {
    if (this.photo()) this.clearView.update(v => !v);
  }


  toolIcon(name: string): string {
    return this.service.toolIconUrl(name);
  }

  hideBroken(event: Event): void {
    (event.target as HTMLImageElement).style.display = 'none';
  }

   isChecked(id: number): boolean {
    return this.checked().has(id);
  }

  isStepDone(index: number): boolean {
    return this.doneSteps().has(index);
  }

  toggle(id: number): void{
    const next = new Set(this.checked());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.checked.set(next);
    this.save();
  }

  toggleStep(index: number): void{
    const next = new Set(this.doneSteps());
    if (next.has(index)) next.delete(index);
    else next.add(index);
    this.doneSteps.set(next);
    this.saveSteps();
  }

  clearSteps(): void{
    this.doneSteps.set(new Set());
    this.saveSteps();
  }

  private saveSteps(): void {
    try{
      localStorage.setItem(this.stepsStorageKey(), JSON.stringify([...this.doneSteps()]));
    } catch {
    }
  }

  clearChecks(): void{
    this.checked.set(new Set());
    this.save();
  }

  private storeageKey(): string {
    return `whiskly:checked:${this.recipeId}`;
  }

  private stepsStorageKey(): string {
    return `whiskly:steps:${this.recipeId}`;
  }

  private load(): void {
    try{
      const ing = localStorage.getItem(this.storeageKey());
      if (ing) this.checked.set(new Set(JSON.parse(ing) as number[]));
      const steps = localStorage.getItem(this.stepsStorageKey());
      if (steps) this.doneSteps.set(new Set(JSON.parse(steps) as number[]));
    } catch {
    }
  }

  private save(): void {
    try{
      localStorage.setItem(this.storeageKey(), JSON.stringify([...this.checked()]));
    } catch {
    }
  }

  // ingredients grouped by section (Streusel, Cookies, Glaze...) in their saved order
  sections = computed(() => {
    const r = this.recipe();
    if (!r) return [];
    const sorted = [...r.recipe_ingredients].sort((a, b) => a.sort_order - b.sort_order);
    const groups: { name: string | null; items: RecipeIngredient[] }[] = [];
    for (const item of sorted) {
      let group = groups.find(g => g.name === item.section);
      if (!group) {
        group = { name: item.section, items: [] };
        groups.push(group);
      }
      group.items.push(item);
    }
    return groups;
  });


  scaleText(text: string): string {
    const m = this.multiplier();
    return text.replace(
      /\{(\d+\s\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*([^}]*)\}/g,
      (_match: string, qty: string, rest: string) => {
        const value = this.parseQty(qty) * m;
        return `${this.formatQty(value)} ${this.pluralize(rest.trim(), value)}`.trim();
      }
    );
  }

  private parseQty(s: string): number {
    return s.trim().split(/\s+/).reduce((sum, part) => {
      if (part.includes('/')) {
        const [a, b] = part.split('/').map(Number);
        return sum + a / b;
      }
      return sum + Number(part);
    }, 0);
  }

  private pluralize(unit: string, value: number): string {
    const plurals: Record<string, string> = {
      cup: 'cups', tablespoon: 'tablespoons', teaspoon: 'teaspoons', gram: 'grams', ounce: 'ounces', pound: 'pounds', clove: 'cloves', slice: 'slices', milliliter: 'milliliters', liter: 'liters', pinch: 'pinches', dash: 'dashes', piece: 'pieces', stick: 'sticks', can: 'cans', package: 'packages', box: 'boxes', bag: 'bags'
    }
    return value > 1 && plurals[unit] ? plurals[unit] : unit;
  }


  // splits the instructions text into lines; ALL-CAPS lines become headings
  instructionLines = computed(() => {
    const text = this.recipe()?.instructions ?? '';
    return text
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => {
        const heading = /^[A-Z ]+$/.test(line);
        return { text: heading ? line : this.scaleText(line), heading };
      });
  });

  constructor() {
    this.recipeId = Number(this.route.snapshot.paramMap.get('id'));
    this.service.getRecipe(this.recipeId)
      .then(r => {
        this.recipe.set(r);
        this.load();
      })
      .catch(() => this.error.set(true))
      .finally(() => this.loading.set(false));
  }

  formatTime(minutes: number): string {
    if (minutes < 60) return `${minutes} min`;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return m ? `${h} hr ${m} min` : `${h} hr`;
  }

  // 0.75 -> "3/4", 2.5 -> "2 1/2"; falls back to a rounded decimal
  formatQty(n: number): string {
    const fractions: [number, string][] = [
      [0, ''], [1 / 8, '1/8'], [1 / 4, '1/4'], [1 / 3, '1/3'], [3 / 8, '3/8'],
      [1 / 2, '1/2'], [5 / 8, '5/8'], [2 / 3, '2/3'], [3 / 4, '3/4'], [7 / 8, '7/8'], [1, ''],
    ];
    const whole = Math.floor(n);
    const frac = n - whole;
    let best = fractions[0];
    for (const f of fractions) {
      if (Math.abs(f[0] - frac) < Math.abs(best[0] - frac)) best = f;
    }
    if (Math.abs(best[0] - frac) > 0.04) return String(Math.round(n * 100) / 100);
    if (best[0] === 1) return String(whole + 1);
    if (!best[1]) return String(whole);
    return whole ? `${whole} ${best[1]}` : best[1];
  }

 
}