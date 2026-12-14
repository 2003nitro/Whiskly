import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CATEGORIES } from '../categories';

@Component({
  imports: [ RouterLink ],
  selector: 'app-home',
  styleUrl: './home.css',
  templateUrl: './home.html',
})
export class Home {
  private router = inject(Router);
  categories = CATEGORIES;

  search(term: string): void {
    const q = term.trim();
    if (!q) return;
    this.router.navigate(['/category', 'all'], { queryParams: { q } });
  }
}
