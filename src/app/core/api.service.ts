import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { Plan, WorkoutDetail } from '../shared/validation/api.types';
import type { PlanInput, WorkoutSaveInput, WorkoutStartInput } from '../shared/validation/gym.schema';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  createPlan(input: PlanInput) {
    return firstValueFrom(this.http.post<Plan>('/api/plans', input));
  }

  updatePlan(id: string, input: PlanInput) {
    return firstValueFrom(this.http.put<Plan>(`/api/plans/${id}`, input));
  }

  activatePlan(id: string) {
    return firstValueFrom(this.http.post(`/api/plans/${id}/activate`, {}));
  }

  deletePlan(id: string) {
    return firstValueFrom(this.http.delete(`/api/plans/${id}`));
  }

  startWorkout(input: WorkoutStartInput) {
    return firstValueFrom(this.http.post<WorkoutDetail>('/api/workouts', input));
  }

  saveWorkout(id: string, input: WorkoutSaveInput) {
    return firstValueFrom(this.http.put(`/api/workouts/${id}`, input));
  }

  startWorkoutTimer(id: string) {
    return firstValueFrom(this.http.post<{ timerStartedAt: string }>(`/api/workouts/${id}/start`, {}));
  }

  setWorkoutDuration(id: string, durationSec: number) {
    return firstValueFrom(this.http.put<{ durationSec: number }>(`/api/workouts/${id}/duration`, { durationSec }));
  }

  completeWorkout(id: string, input: WorkoutSaveInput) {
    return firstValueFrom(this.http.post<WorkoutDetail>(`/api/workouts/${id}/complete`, input));
  }

  deleteWorkout(id: string) {
    return firstValueFrom(this.http.delete(`/api/workouts/${id}`));
  }
}
