import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { lastValueFrom } from 'rxjs';
import { AuthService } from './auth.service';
import { CampusItem } from './models';

@Injectable({ providedIn: 'root' })
export class CampusScopeStore {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  readonly campuses = signal<CampusItem[]>([]);
  readonly selectedCampusId = signal<string | 'all' | 'general'>('all');

  readonly canSeeAll = computed(() => this.auth.currentUser()?.canSeeAllCampuses === true);
  readonly queryCampusId = computed(() => {
    const selected = this.selectedCampusId();
    if (!this.canSeeAll() || selected === 'all' || selected === 'general') {
      return this.canSeeAll() ? null : this.auth.currentUser()?.campusId ?? null;
    }
    return selected;
  });

  async loadCampuses(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      return;
    }

    const campuses = await lastValueFrom(this.http.get<CampusItem[]>('/api/admin/campuses'));
    this.campuses.set(campuses);
    if (!this.canSeeAll() && this.auth.currentUser()?.campusId) {
      this.selectedCampusId.set(this.auth.currentUser()!.campusId!);
    }
  }

  select(value: string): void {
    this.selectedCampusId.set(value as string | 'all' | 'general');
  }

  campusQuery(): string {
    const campusId = this.queryCampusId();
    return campusId ? `?campusId=${campusId}` : '';
  }
}
