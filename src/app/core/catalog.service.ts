import { httpResource } from '@angular/common/http';
import { Injectable, computed } from '@angular/core';
import type { CatalogExercise } from '../shared/validation/api.types';

@Injectable({ providedIn: 'root' })
export class CatalogService {
  readonly list = httpResource<CatalogExercise[]>(() => '/api/catalog');
  readonly byId = computed(() => new Map((this.list.value() ?? []).map((e) => [e.id, e])));
}
