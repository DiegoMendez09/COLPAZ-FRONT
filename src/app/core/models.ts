export interface CurrentUser {
  id: string;
  username: string;
  displayName: string;
  role: string;
  campusId: string | null;
  campusName: string | null;
  canSeeAllCampuses: boolean;
  canPublishDirectly: boolean;
  canReviewRequests: boolean;
  teachingLevel: string | null;
  campusIsPrimary: boolean;
  canSeeSena: boolean;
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
  groups: { id: string; gradeId: string; campusId: string; name: string }[];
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
  campusId: string;
  campusName: string;
  subjectId: string;
  schoolYear: number;
  isArchived: boolean;
}

export interface AcademicPeriodItem {
  id: string;
  name: string;
  schoolYear: number;
  order: number;
  startsOn: string;
  endsOn: string;
  isCurrent: boolean;
}

export interface CourseActivityItem {
  id: string;
  courseId: string;
  courseTitle: string;
  groupName: string;
  teacherName: string;
  academicPeriodId: string;
  periodName: string;
  schoolYear: number;
  title: string;
  description: string;
  dueAtUtc: string;
  createdAtUtc: string;
  kind?: string;
  sectionId: string | null;
}

export interface CourseResourceItem {
  id: string;
  title: string;
  description: string;
  resourceUrl: string;
  publishedAtUtc: string;
  sectionId: string | null;
  kind: string;
  storageProvider: string;
  storageKey: string | null;
  fileName: string | null;
  contentType: string | null;
  body: string;
}

export interface CourseSectionItem {
  id: string;
  title: string;
  summary: string;
  sortOrder: number;
  resources: CourseResourceItem[];
  academicPeriodId: string | null;
}

export interface CourseForumItem {
  id: string;
  title: string;
  description: string;
  sortOrder: number;
  postCount: number;
  createdAtUtc: string;
}

export interface CourseForumPostItem {
  id: string;
  authorUserId: string;
  authorName: string;
  parentPostId: string | null;
  title: string;
  body: string;
  createdAtUtc: string;
  forumId: string | null;
}

export interface CourseGradebook {
  courseId: string;
  courseTitle: string;
  groupName: string;
  teacherName: string;
  schoolYear: number;
  academicPeriodId: string;
  periodName: string;
  assessments: { id: string; title: string; kind: string; maxScore: number }[];
  students: {
    studentUserId: string;
    studentName: string;
    scores: (number | null)[];
    average: number | null;
    compucolScore: number | null;
    performance: string;
  }[];
  compucolUrl: string;
  compucolInstitution: string;
}

export interface CourseQuestionOptionItem {
  id: string;
  text: string;
  isCorrect: boolean | null;
  sortOrder: number;
}

export interface CourseQuestionItem {
  id: string;
  prompt: string;
  kind: string;
  sortOrder: number;
  points: number;
  options: CourseQuestionOptionItem[];
}

export interface CourseAttemptAnswerItem {
  questionId: string;
  selectedOptionId: string | null;
  textAnswer: string;
  fileUrl: string;
  storageKey: string | null;
  fileName: string | null;
  awardedPoints: number | null;
}

export interface CourseAttemptItem {
  id: string;
  assessmentId: string;
  studentUserId: string;
  studentName: string;
  startedAtUtc: string;
  submittedAtUtc: string | null;
  score: number | null;
  answers: CourseAttemptAnswerItem[];
  endsAtUtc: string | null;
  remainingSeconds: number;
}

export interface CourseAssessmentDetail {
  assessment: CourseAssessmentItem;
  questions: CourseQuestionItem[];
  attempt: CourseAttemptItem | null;
  attempts: CourseAttemptItem[];
  attemptsUsed: number;
  bestScore: number | null;
  canStartAttempt: boolean;
}

export interface CourseAssessmentItem {
  id: string;
  courseId: string;
  courseTitle: string;
  groupName: string;
  teacherName: string;
  academicPeriodId: string;
  periodName: string;
  schoolYear: number;
  sectionId: string | null;
  kind: string;
  title: string;
  description: string;
  dueAtUtc: string;
  maxScore: number;
  createdAtUtc: string;
  opensAtUtc: string;
  timeLimitMinutes: number;
  maxAttempts: number;
}

export interface CourseDetail {
  id: string;
  title: string;
  summary: string;
  groupName: string;
  teacherName: string;
  materials: CourseResourceItem[];
  announcements: { id: string; title: string; body: string; publishedAtUtc: string }[];
  activities: CourseActivityItem[];
  periods: AcademicPeriodItem[];
  sections: CourseSectionItem[];
  assessments: CourseAssessmentItem[];
  forumPosts: CourseForumPostItem[];
  schoolYear: number;
  isArchived: boolean;
  forums: CourseForumItem[];
}

export interface CalendarEntry {
  id: string;
  title: string;
  detail: string;
  when: string;
  href?: string;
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
  campusId: string | null;
  campusName: string;
  teachingLevel: string | null;
}

export interface BudgetFund {
  id: string;
  campusId: string | null;
  campusName: string;
  source: string;
  concept: string;
  amount: number;
  receivedOn: string;
}

export interface BudgetExpense {
  id: string;
  campusId: string | null;
  campusName: string;
  fundId: string | null;
  destination: string;
  concept: string;
  amount: number;
  spentOn: string;
}

export interface TreasurySummary {
  campusId: string | null;
  scopeName: string;
  received: number;
  spent: number;
  available: number;
  funds: BudgetFund[];
  expenses: BudgetExpense[];
}

export interface InstitutionProfile {
  name: string;
  daneCode: string;
  municipality: string;
  department: string;
  divipolaCode: string;
  sector: string;
  calendar: string;
  character: string;
  zone: string;
  activeCampusCount: number;
  address: string;
  email: string;
  phones: string;
  rectorName: string;
  shifts: string;
  levels: string;
  models: string;
  enrollmentYear: number;
  enrollmentCount: number;
  icfesClassification: string;
  saberYear: number;
  saberEvaluated: number;
  saberGlobalScore: number;
  saberMunicipalityRank: string;
  saberDepartmentRank: string;
  sources: string;
}

export interface CampusItem {
  id: string;
  daneCode: string;
  name: string;
  zone: string;
  address: string;
  phone: string;
  status: string;
  levels: string;
  models: string;
  grades: string;
  isMain: boolean;
  kind: string;
  isPrimary: boolean;
  canHaveCoordinator: boolean;
  canHaveRector: boolean;
  latitude: number | null;
  longitude: number | null;
}

export interface CmsWriteResponse<T> {
  submittedForReview: boolean;
  requestId: string | null;
  message: string;
  data: T | null;
}

export interface PublicationRequestItem {
  id: string;
  campusId: string;
  campusName: string;
  requesterUserId: string;
  requesterName: string;
  contentType: string;
  actionType: string;
  targetId: string | null;
  summary: string;
  status: string;
  reviewNotes: string;
  scheduledPublishOn: string | null;
  createdAtUtc: string;
}

export interface SenaProgramItem {
  id: string;
  campusId: string;
  campusName: string;
  name: string;
  isActive: boolean;
}

export interface SenaAssignmentItem {
  id: string;
  programId: string;
  programName: string;
  campusId: string;
  campusName: string;
  schoolYear: number;
  schoolGroupId: string;
  groupName: string;
  gradeOrder: number;
  instructorId: string;
  instructorName: string;
  accompanyingTeacherId: string;
  accompanyingTeacherName: string;
  juryTeacherId: string | null;
  juryTeacherName: string | null;
  notes: string;
}

export interface SenaInstructorItem {
  id: string;
  fullName: string;
  documentNumber: string;
  isActive: boolean;
}

export interface SenaCatalog {
  campuses: { id: string; name: string }[];
  grades: { id: string; name: string; order: number }[];
  groups: { id: string; name: string; gradeId: string; campusId: string; gradeOrder: number }[];
  teachers: { id: string; displayName: string; campusId: string | null }[];
  instructors: SenaInstructorItem[];
  programs: SenaProgramItem[];
}

export interface CoexistenceProtocol {
  situationType: string;
  title: string;
  description: string;
  route: string;
}

export interface CoexistenceCase {
  id: string;
  studentUserId: string | null;
  studentName: string;
  authorUserId: string;
  situationType: string;
  summary: string;
  details: string;
  actionsTaken: string;
  status: string;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export const ROLE_HOME: Record<string, string> = {
  Coordinador: '/admin',
  Rector: '/admin',
  Profesor: '/campus',
  Estudiante: '/campus',
  Tesorero: '/admin/treasury',
  Psicoorientadora: '/admin/counseling',
};
