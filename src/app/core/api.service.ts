import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { CatalogExercise, Plan, Profile, WeighIn, WorkoutDetail } from '../shared/validation/api.types';
import type { CatalogExerciseInput, MissedWorkoutInput, PlanInput, ProfileInput, WeighInInput, WorkoutSaveInput, WorkoutStartInput, WorkoutSwapInput } from '../shared/validation/gym.schema';

/** Plan endpoints for the signed-in user, or for another user when an admin passes `userId`. */
export const plansUrl = (userId?: string) => (userId ? `/api/admin/users/${userId}/plans` : '/api/plans');

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  createPlan(input: PlanInput, userId?: string) {
    return firstValueFrom(this.http.post<Plan>(plansUrl(userId), input));
  }

  updatePlan(id: string, input: PlanInput, userId?: string) {
    return firstValueFrom(this.http.put<Plan>(`${plansUrl(userId)}/${id}`, input));
  }

  activatePlan(id: string, userId?: string) {
    return firstValueFrom(this.http.post(`${plansUrl(userId)}/${id}/activate`, {}));
  }

  deletePlan(id: string, userId?: string) {
    return firstValueFrom(this.http.delete(`${plansUrl(userId)}/${id}`));
  }

  updateProfile(input: ProfileInput) {
    return firstValueFrom(this.http.put<Profile>('/api/profile', input));
  }

  logWeight(input: WeighInInput) {
    return firstValueFrom(this.http.put<WeighIn>('/api/weights', input));
  }

  createCatalogExercise(input: CatalogExerciseInput) {
    return firstValueFrom(this.http.post<CatalogExercise>('/api/admin/catalog', input));
  }

  updateCatalogExercise(id: string, input: CatalogExerciseInput) {
    return firstValueFrom(this.http.put<CatalogExercise>(`/api/admin/catalog/${id}`, input));
  }

  startWorkout(input: WorkoutStartInput) {
    return firstValueFrom(this.http.post<WorkoutDetail>('/api/workouts', input));
  }

  moveMissedWorkout(input: MissedWorkoutInput) {
    return firstValueFrom(this.http.post<WorkoutDetail>('/api/workouts/missed/move', input));
  }

  skipMissedWorkout(input: MissedWorkoutInput) {
    return firstValueFrom(this.http.post('/api/workouts/missed/skip', input));
  }

  saveWorkout(id: string, input: WorkoutSaveInput) {
    return firstValueFrom(this.http.put(`/api/workouts/${id}`, input));
  }

  swapExercise(id: string, input: WorkoutSwapInput) {
    return firstValueFrom(this.http.post<WorkoutDetail>(`/api/workouts/${id}/swap`, input));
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
