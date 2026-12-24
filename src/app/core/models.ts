export interface CurrentUser {
  id: string;
  username: string;
  displayName: string;
  role: string;
}

export interface NewsListItem {
  id: string;
  title: string;
  slug: string;
  summary: string;
  publishedAtUtc: string;
}

export interface NewsDetail extends NewsListItem {
  body: string;
}

export interface NewsAdmin extends NewsDetail {
  isPublished: boolean;
}

export interface SchoolEvent {
  id: string;
  title: string;
  description: string;
  startsAtUtc: string;
  location: string;
}

export interface SocialLink {
  id: string;
  network: string;
  url: string;
}

export interface InstitutionalPage {
  id: string;
  title: string;
  slug: string;
  body: string;
}

export interface BannerItem {
  id: string;
  title: string;
  summary: string;
  imageUrl: string;
  linkUrl: string;
  callToAction: string;
  sortOrder: number;
  isVisible: boolean;
  publishedAtUtc: string | null;
  unpublishedAtUtc: string | null;
}

export interface PublicHome {
  news: NewsListItem[];
  events: SchoolEvent[];
  socialLinks: SocialLink[];
  about: InstitutionalPage | null;
  banners: BannerItem[];
}

export interface AcademicStructure {
  levels: { id: string; name: string; code?: string }[];
  grades: { id: string; academicLevelId: string; name: string; order: number }[];
  groups: { id: string; gradeId: string; name: string }[];
  subjects: { id: string; name: string; code?: string }[];
  assignments: { id: string; teacherUserId: string; teacherName: string; subjectId: string; subjectName: string; schoolGroupId: string; groupName: string }[];
  enrollments: { id: string; studentUserId: string; studentName: string; schoolGroupId: string; groupName: string; enrolledOn: string }[];
  schedule: ScheduleSlot[];
}

export interface ScheduleSlot {
  id: string;
  schoolGroupId: string;
  groupName: string;
  subjectId: string;
  subjectName: string;
  teacherUserId: string;
  teacherName: string;
  dayOfWeek: string;
  startsAt: string;
  endsAt: string;
}

export interface CourseListItem {
  id: string;
  title: string;
  summary: string;
  schoolGroupId: string;
  groupName: string;
  teacherUserId: string;
  teacherName: string;
}

export interface CourseDetail {
  id: string;
  title: string;
  summary: string;
  groupName: string;
  teacherName: string;
  materials: { id: string; title: string; description: string; resourceUrl: string; publishedAtUtc: string }[];
  announcements: { id: string; title: string; body: string; publishedAtUtc: string }[];
}

export interface FeeItem {
  id: string;
  studentUserId: string;
  studentName: string;
  concept: string;
  amount: number;
  status: string;
  dueDate: string;
}

export interface CounselingNote {
  id: string;
  studentUserId: string;
  studentName: string;
  authorUserId: string;
  summary: string;
  details: string;
  createdAtUtc: string;
}

export interface StudentOption {
  id: string;
  displayName: string;
  username: string;
}

export interface UserListItem {
  id: string;
  username: string;
  displayName: string;
  role: string;
  isActive: boolean;
}

export const ROLE_HOME: Record<string, string> = {
  Admin: '/admin',
  'Super Admin': '/admin',
  Profesor: '/admin/academic',
  Estudiante: '/admin/academic',
  Tesorero: '/admin/treasury',
  Psicoorientadora: '/admin/counseling',
};
