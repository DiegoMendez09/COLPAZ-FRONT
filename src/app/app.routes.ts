import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./public/public-layout').then((m) => m.PublicLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./public/home-page').then((m) => m.HomePage),
        title: 'Inicio | Nuestra Señora de la Paz',
      },
      {
        path: 'noticias',
        loadComponent: () => import('./public/news-list-page').then((m) => m.NewsListPage),
        title: 'Noticias | Nuestra Señora de la Paz',
      },
      {
        path: 'noticias/:slug',
        loadComponent: () => import('./public/news-detail-page').then((m) => m.NewsDetailPage),
        title: 'Noticia | Nuestra Señora de la Paz',
      },
      {
        path: 'eventos',
        loadComponent: () => import('./public/events-page').then((m) => m.EventsPage),
        title: 'Eventos | Nuestra Señora de la Paz',
      },
      {
        path: 'institucion/:slug',
        loadComponent: () => import('./public/institution-page').then((m) => m.InstitutionPage),
        title: 'Institución | Nuestra Señora de la Paz',
      },
      {
        path: 'convivencia',
        loadComponent: () => import('./public/coexistence-page').then((m) => m.CoexistencePage),
        title: 'Convivencia | Nuestra Señora de la Paz',
      },
      {
        path: 'redes',
        loadComponent: () => import('./public/social-page').then((m) => m.SocialPage),
        title: 'Redes | Nuestra Señora de la Paz',
      },
    ],
  },
  {
    path: 'login',
    loadComponent: () => import('./public/login-page').then((m) => m.LoginPage),
    title: 'Ingreso | Nuestra Señora de la Paz',
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () => import('./admin/admin-layout').then((m) => m.AdminLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./admin/admin-home-page').then((m) => m.AdminHomePage),
        title: 'Administración',
      },
      {
        path: 'academic',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/academic-hub-page').then((m) => m.AcademicHubPage),
        title: 'Académico',
      },
      {
        path: 'academic/levels',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/academic-crud-page').then((m) => m.AcademicCrudPage),
        data: { crud: 'levels' },
        title: 'Niveles',
      },
      {
        path: 'academic/grades',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/academic-crud-page').then((m) => m.AcademicCrudPage),
        data: { crud: 'grades' },
        title: 'Grados',
      },
      {
        path: 'academic/groups',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/academic-crud-page').then((m) => m.AcademicCrudPage),
        data: { crud: 'groups' },
        title: 'Grupos',
      },
      {
        path: 'academic/subjects',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/academic-crud-page').then((m) => m.AcademicCrudPage),
        data: { crud: 'subjects' },
        title: 'Asignaturas',
      },
      {
        path: 'academic/assignments',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/academic-crud-page').then((m) => m.AcademicCrudPage),
        data: { crud: 'assignments' },
        title: 'Asignaciones docentes',
      },
      {
        path: 'academic/enrollments',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/academic-crud-page').then((m) => m.AcademicCrudPage),
        data: { crud: 'enrollments' },
        title: 'Matrículas',
      },
      {
        path: 'academic/periods',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/periods-page').then((m) => m.PeriodsPage),
        title: 'Periodos académicos',
      },
      {
        path: 'calendar',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./campus/calendar-page').then((m) => m.CalendarPage),
        title: 'Calendario',
      },
      {
        path: 'academic/courses',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/academic-crud-page').then((m) => m.AcademicCrudPage),
        data: { crud: 'courses' },
        title: 'Cursos',
      },
      {
        path: 'schedule',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/schedule-page').then((m) => m.SchedulePage),
        title: 'Horario',
      },
      {
        path: 'cms',
        redirectTo: 'cms/news',
        pathMatch: 'full',
      },
      {
        path: 'cms/news',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/news-admin-page').then((m) => m.NewsAdminPage),
        title: 'Noticias',
      },
      {
        path: 'cms/events',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/events-admin-page').then((m) => m.EventsAdminPage),
        title: 'Eventos',
      },
      {
        path: 'cms/banners',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/banners-page').then((m) => m.BannersPage),
        title: 'Banners',
      },
      {
        path: 'courses/:id',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/course-page').then((m) => m.CoursePage),
        title: 'Curso',
      },
      {
        path: 'courses/:id/assessments/:assessmentId',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/course-assessment-page').then((m) => m.CourseAssessmentPage),
        title: 'Evaluación',
      },
      {
        path: 'courses/:id/forum',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/course-forum-page').then((m) => m.CourseForumPage),
        title: 'Foro',
      },
      {
        path: 'courses/:id/forum/:forumId',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/course-forum-page').then((m) => m.CourseForumPage),
        title: 'Foro',
      },
      {
        path: 'courses/:id/grades',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/course-gradebook-page').then((m) => m.CourseGradebookPage),
        title: 'Notas',
      },
      {
        path: 'treasury',
        canActivate: [roleGuard(['Coordinador', 'Rector', 'Tesorero'])],
        loadComponent: () => import('./admin/treasury-page').then((m) => m.TreasuryPage),
        title: 'Tesorería',
      },
      {
        path: 'counseling',
        canActivate: [roleGuard(['Coordinador', 'Rector', 'Psicoorientadora'])],
        loadComponent: () => import('./admin/counseling-page').then((m) => m.CounselingPage),
        title: 'Psicoorientación',
      },
      {
        path: 'coexistence',
        canActivate: [roleGuard(['Coordinador', 'Rector', 'Psicoorientadora'])],
        loadComponent: () => import('./admin/coexistence-page').then((m) => m.CoexistenceAdminPage),
        title: 'Convivencia',
      },
      {
        path: 'campuses',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/campuses-page').then((m) => m.CampusesPage),
        title: 'Sedes',
      },
      {
        path: 'users',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/users-page').then((m) => m.UsersPage),
        title: 'Usuarios',
      },
      {
        path: 'publications',
        canActivate: [roleGuard(['Coordinador', 'Rector'])],
        loadComponent: () => import('./admin/publications-page').then((m) => m.PublicationsPage),
        title: 'Solicitudes',
      },
      {
        path: 'sena',
        canActivate: [roleGuard(['Coordinador', 'Rector', 'Profesor'])],
        loadComponent: () => import('./admin/sena-page').then((m) => m.SenaPage),
        title: 'Convenio SENA',
      },
      {
        path: 'denied',
        loadComponent: () => import('./admin/denied-page').then((m) => m.DeniedPage),
        title: 'Acceso denegado',
      },
    ],
  },
  {
    path: 'campus',
    canActivate: [authGuard, roleGuard(['Profesor', 'Estudiante'])],
    loadComponent: () => import('./campus/campus-layout').then((m) => m.CampusLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./campus/campus-home-page').then((m) => m.CampusHomePage),
        title: 'Área personal',
      },
      {
        path: 'courses',
        loadComponent: () => import('./admin/academic-page').then((m) => m.AcademicPage),
        title: 'Mis cursos',
      },
      {
        path: 'courses/:id',
        loadComponent: () => import('./admin/course-page').then((m) => m.CoursePage),
        title: 'Curso',
      },
      {
        path: 'courses/:id/assessments/:assessmentId',
        loadComponent: () => import('./admin/course-assessment-page').then((m) => m.CourseAssessmentPage),
        title: 'Evaluación',
      },
      {
        path: 'courses/:id/forum',
        loadComponent: () => import('./admin/course-forum-page').then((m) => m.CourseForumPage),
        title: 'Foro',
      },
      {
        path: 'courses/:id/forum/:forumId',
        loadComponent: () => import('./admin/course-forum-page').then((m) => m.CourseForumPage),
        title: 'Foro',
      },
      {
        path: 'courses/:id/grades',
        loadComponent: () => import('./admin/course-gradebook-page').then((m) => m.CourseGradebookPage),
        title: 'Notas',
      },
      {
        path: 'calendar',
        loadComponent: () => import('./campus/calendar-page').then((m) => m.CalendarPage),
        title: 'Calendario',
      },
      {
        path: 'sena',
        loadComponent: () => import('./campus/campus-sena-page').then((m) => m.CampusSenaPage),
        title: 'Convenio SENA',
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
