import type { Routes } from '@angular/router';
import { adminGuard, authGuard, guestGuard } from './core/guards';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    data: { mode: 'login' },
    title: 'Sign in · LoadIt',
    loadComponent: () => import('./pages/auth/auth-page.component').then((m) => m.AuthPageComponent),
  },
  {
    path: 'signup',
    canActivate: [guestGuard],
    data: { mode: 'signup' },
    title: 'Create account · LoadIt',
    loadComponent: () => import('./pages/auth/auth-page.component').then((m) => m.AuthPageComponent),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: '',
        title: 'Today · LoadIt',
        loadComponent: () => import('./pages/today/today-page.component').then((m) => m.TodayPageComponent),
      },
      {
        path: 'workout/:id',
        title: 'Workout · LoadIt',
        loadComponent: () => import('./pages/workout/workout-page.component').then((m) => m.WorkoutPageComponent),
      },
      {
        path: 'history',
        title: 'History · LoadIt',
        loadComponent: () => import('./pages/history/history-page.component').then((m) => m.HistoryPageComponent),
      },
      {
        path: 'progress',
        title: 'Progress · LoadIt',
        loadComponent: () => import('./pages/progress/progress-page.component').then((m) => m.ProgressPageComponent),
      },
      {
        path: 'plans',
        title: 'Plans · LoadIt',
        loadComponent: () => import('./pages/plans/plans-page.component').then((m) => m.PlansPageComponent),
      },
      {
        path: 'plans/new',
        title: 'New plan · LoadIt',
        loadComponent: () =>
          import('./pages/plans/plan-editor-page.component').then((m) => m.PlanEditorPageComponent),
      },
      {
        path: 'plans/:id',
        title: 'Edit plan · LoadIt',
        loadComponent: () =>
          import('./pages/plans/plan-editor-page.component').then((m) => m.PlanEditorPageComponent),
      },
      {
        path: 'admin',
        canActivate: [adminGuard],
        children: [
          {
            path: '',
            title: 'Users · Admin · LoadIt',
            loadComponent: () =>
              import('./pages/admin/admin-users-page.component').then((m) => m.AdminUsersPageComponent),
          },
          {
            path: 'exercises',
            title: 'Exercises · Admin · LoadIt',
            loadComponent: () =>
              import('./pages/admin/admin-exercises-page.component').then((m) => m.AdminExercisesPageComponent),
          },
          {
            path: 'users/:userId',
            title: 'Programs · Admin · LoadIt',
            loadComponent: () => import('./pages/plans/plans-page.component').then((m) => m.PlansPageComponent),
          },
          {
            path: 'users/:userId/plans/new',
            title: 'New program · Admin · LoadIt',
            loadComponent: () =>
              import('./pages/plans/plan-editor-page.component').then((m) => m.PlanEditorPageComponent),
          },
          {
            path: 'users/:userId/plans/:id',
            title: 'Edit program · Admin · LoadIt',
            loadComponent: () =>
              import('./pages/plans/plan-editor-page.component').then((m) => m.PlanEditorPageComponent),
          },
        ],
      },
      {
        path: 'settings',
        title: 'Settings · LoadIt',
        loadComponent: () => import('./pages/settings/settings-page.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
