import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/guards/auth.guard';
import { LayoutComponent } from './shared/components/layout/layout.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/login/login.component').then((m) => m.LoginComponent),
    title: 'Connexion — Raffia Studio',
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        canActivate: [permissionGuard(['DASHBOARD_VIEW'])],
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent
          ),
        title: 'Tableau de bord — Raffia Studio',
      },
      {
        path: 'dashboard/kpi/:slug',
        canActivate: [permissionGuard(['DASHBOARD_KPI_DRILLDOWN'])],
        loadComponent: () =>
          import('./features/dashboard-detail/dashboard-detail.component').then(
            (m) => m.DashboardDetailComponent
          ),
        title: 'Détail Indicateur — Raffia Studio',
      },
      {
        path: 'demandes',
        canActivate: [permissionGuard(['DEMANDES_VIEW'])],
        loadComponent: () =>
          import('./features/demandes/demandes.component').then(
            (m) => m.DemandesComponent
          ),
        title: 'Demandes Gabarits — Raffia Studio',
      },
      {
        path: 'conception',
        canActivate: [permissionGuard(['CONCEPTION_VIEW'])],
        loadComponent: () =>
          import('./features/conception/conception.component').then(
            (m) => m.ConceptionComponent
          ),
        title: 'Conception 2D — Raffia Studio',
      },
      {
        path: 'decoupe',
        canActivate: [permissionGuard(['DECOUPE_VIEW'])],
        loadComponent: () =>
          import('./features/decoupe/decoupe.component').then(
            (m) => m.DecoupeComponent
          ),
        title: 'Découpe — Raffia Studio',
      },
      {
        path: 'moules',
        canActivate: [permissionGuard(['MOULES_VIEW'])],
        loadComponent: () =>
          import('./features/moules/moules.component').then(
            (m) => m.MoulesComponent
          ),
        title: 'Conception 3D & Moules — Raffia Studio',
      },
      {
        path: 'surface-bontex',
        canActivate: [permissionGuard(['BONTEX_VIEW'])],
        loadComponent: () =>
          import('./features/surface-bontex/surface-bontex.component').then(
            (m) => m.SurfaceBontexComponent
          ),
        title: 'Surface Bontex — Raffia Studio',
      },
      {
        path: 'admin',
        canActivate: [permissionGuard(['ADMIN_VIEW', 'ADMIN_USERS_MANAGE', 'ADMIN_MATRIX_MANAGE'])],
        loadComponent: () =>
          import('./features/admin/admin.component').then(
            (m) => m.AdminComponent
          ),
        title: 'Administration — Raffia Studio',
      },
      {
        path: 'mon-compte',
        loadComponent: () =>
          import('./features/profile/profile.component').then(
            (m) => m.ProfileComponent
          ),
        title: 'Mon compte — Raffia Studio',
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];