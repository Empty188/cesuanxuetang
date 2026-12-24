import { createRouter, createWebHistory } from 'vue-router'
import { getSession } from '../auth/session'
import { portalPathForRole } from '../auth/portalRedirect'
import Home from '../pages/Home.vue'
import CourseList from '../pages/CourseList.vue'
import About from '../pages/About.vue'
import Login from '../pages/Login.vue'
import Register from '../pages/Register.vue'
import TeacherHome from '../pages/TeacherHome.vue'
import TeacherReviews from '../pages/teacher/TeacherReviews.vue'
import TeacherJoinSpace from '../pages/teacher/TeacherJoinSpace.vue'
import TeacherClassroomPrep from '../pages/teacher/TeacherClassroomPrep.vue'
import TeacherClassroomLive from '../pages/teacher/TeacherClassroomLive.vue'
import TeacherHomeworkHub from '../pages/teacher/TeacherHomeworkHub.vue'
import TeacherHomeworkActions from '../pages/teacher/TeacherHomeworkActions.vue'
import TeacherAssignWork from '../pages/teacher/TeacherAssignWork.vue'
import TeacherCheckWork from '../pages/teacher/TeacherCheckWork.vue'
import AdminHome from '../pages/AdminHome.vue'
import AdminRegisteredUsers from '../pages/AdminRegisteredUsers.vue'
import AdminAnalytics from '../pages/AdminAnalytics.vue'
import AdminTeacherReviews from '../pages/AdminTeacherReviews.vue'
import AdminStudentComments from '../pages/AdminStudentComments.vue'
import AdminModerationCenter from '../pages/AdminModerationCenter.vue'
import AdminCollaboration from '../pages/AdminCollaboration.vue'
import CourseLayout from '../pages/course/CourseLayout.vue'
import CourseVideoView from '../pages/course/CourseVideoView.vue'
import CourseSimulationView from '../pages/course/CourseSimulationView.vue'
import SimulationHub from '../components/simulation/SimulationHub.vue'
import SimulationDetailView from '../pages/course/SimulationDetailView.vue'
import CourseMaterialsView from '../pages/course/CourseMaterialsView.vue'
import CourseExerciseView from '../pages/course/CourseExerciseView.vue'
import CourseFeedbackView from '../pages/course/CourseFeedbackView.vue'
import StudentJoinClassroomTab from '../pages/course/StudentJoinClassroomTab.vue'
import StudentClassroomDashboard from '../pages/student/StudentClassroomDashboard.vue'
import StudentHomeworkSubmit from '../pages/student/StudentHomeworkSubmit.vue'
import TeacherProfileArchive from '../pages/teacher/workspace/TeacherProfileArchive.vue'
import TeacherStudentEvaluation from '../pages/teacher/workspace/TeacherStudentEvaluation.vue'
import TeacherMyMicrocourses from '../pages/teacher/workspace/TeacherMyMicrocourses.vue'
import TeacherCertificates from '../pages/teacher/workspace/TeacherCertificates.vue'
import TeacherCampusNotifications from '../pages/teacher/workspace/TeacherCampusNotifications.vue'
import TeacherCampusNotificationDetail from '../pages/teacher/workspace/TeacherCampusNotificationDetail.vue'
import TeacherStudentLeaveRequests from '../pages/teacher/workspace/TeacherStudentLeaveRequests.vue'
import TeacherStudentLeaveReview from '../pages/teacher/workspace/TeacherStudentLeaveReview.vue'
import TeacherPersonalCenter from '../pages/teacher/workspace/TeacherPersonalCenter.vue'

function requiredRoles(to) {
  const hit = [...to.matched].reverse().find((r) => Array.isArray(r.meta?.roles) && r.meta.roles.length)
  return hit?.meta?.roles ?? ['student']
}

const router = createRouter({
  history: createWebHistory(),
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth', top: 72 }
    }
    return { top: 0 }
  },
  routes: [
    {
      path: '/login',
      name: 'login',
      component: Login,
      meta: { public: true },
    },
    {
      path: '/register',
      name: 'register',
      component: Register,
      meta: { public: true },
    },
    { path: '/', name: 'home', component: Home, meta: { roles: ['student'] } },
    { path: '/courses', name: 'courses', component: CourseList, meta: { roles: ['student', 'teacher'] } },
    {
      path: '/student/classroom',
      name: 'student-classroom',
      component: StudentClassroomDashboard,
      meta: { roles: ['student'] },
    },
    {
      path: '/student/homework/submit',
      name: 'student-homework-submit',
      component: StudentHomeworkSubmit,
      meta: { roles: ['student'] },
    },
    {
      path: '/course/:id',
      name: 'course-layout',
      component: CourseLayout,
      meta: { roles: ['student', 'teacher'] },
      redirect: (to) => ({ path: `${to.path.replace(/\/$/, '')}/video` }),
      children: [
        { path: 'video', name: 'course-video', component: CourseVideoView },
        {
          path: 'simulation',
          component: CourseSimulationView,
          children: [
            { path: '', name: 'course-simulation', component: SimulationHub },
            {
              path: ':simSlug',
              name: 'course-simulation-detail',
              component: SimulationDetailView,
            },
          ],
        },
        {
          path: 'classroom-join',
          name: 'course-classroom-join',
          component: StudentJoinClassroomTab,
        },
        { path: 'materials', name: 'course-materials', component: CourseMaterialsView },
        { path: 'exercise', name: 'course-exercise', component: CourseExerciseView },
        { path: 'feedback', name: 'course-feedback', component: CourseFeedbackView },
      ],
    },
    { path: '/about', name: 'about', component: About, meta: { roles: ['student'] } },
    { path: '/teacher', name: 'teacher-home', component: TeacherHome, meta: { roles: ['teacher'] } },
    {
      path: '/teacher/workspace/profile',
      name: 'teacher-workspace-profile',
      component: TeacherProfileArchive,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/workspace/student-evaluation',
      name: 'teacher-workspace-student-evaluation',
      component: TeacherStudentEvaluation,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/workspace/my-microcourses',
      name: 'teacher-workspace-my-microcourses',
      component: TeacherMyMicrocourses,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/workspace/certificates',
      name: 'teacher-workspace-certificates',
      component: TeacherCertificates,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/workspace/notifications',
      name: 'teacher-workspace-notifications',
      component: TeacherCampusNotifications,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/workspace/notifications/:id',
      name: 'teacher-workspace-notification-detail',
      component: TeacherCampusNotificationDetail,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/workspace/student-leave',
      name: 'teacher-workspace-student-leave',
      component: TeacherStudentLeaveRequests,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/workspace/student-leave/review',
      name: 'teacher-workspace-student-leave-review',
      component: TeacherStudentLeaveReview,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/workspace/personal',
      name: 'teacher-workspace-personal',
      component: TeacherPersonalCenter,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/reviews',
      name: 'teacher-reviews',
      component: TeacherReviews,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/classroom',
      name: 'teacher-classroom',
      component: TeacherJoinSpace,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/classroom/prep',
      name: 'teacher-classroom-prep',
      component: TeacherClassroomPrep,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/classroom/live',
      name: 'teacher-classroom-live',
      component: TeacherClassroomLive,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/homework',
      name: 'teacher-homework',
      component: TeacherHomeworkHub,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/homework/actions',
      name: 'teacher-homework-actions',
      component: TeacherHomeworkActions,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/assign-work',
      name: 'teacher-assign-work',
      component: TeacherAssignWork,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/teacher/check-work',
      name: 'teacher-check-work',
      component: TeacherCheckWork,
      meta: { roles: ['teacher'] },
    },
    {
      path: '/admin/teacher-reviews',
      name: 'admin-teacher-reviews',
      component: AdminTeacherReviews,
      meta: { roles: ['admin'] },
    },
    {
      path: '/admin/student-comments',
      name: 'admin-student-comments',
      component: AdminStudentComments,
      meta: { roles: ['admin'] },
    },
    {
      path: '/admin/analytics',
      name: 'admin-analytics',
      component: AdminAnalytics,
      meta: { roles: ['admin'] },
    },
    {
      path: '/admin/analytics/feedback-stats',
      name: 'admin-analytics-feedback-stats',
      component: AdminAnalytics,
      meta: { roles: ['admin'] },
    },
    {
      path: '/admin/analytics/feedback-organize',
      name: 'admin-analytics-feedback-organize',
      component: AdminAnalytics,
      meta: { roles: ['admin'] },
    },
    {
      path: '/admin/analytics/views',
      name: 'admin-analytics-views',
      component: AdminAnalytics,
      meta: { roles: ['admin'] },
    },
    {
      path: '/admin/analytics/personas',
      name: 'admin-analytics-personas',
      component: AdminAnalytics,
      meta: { roles: ['admin'] },
    },
    {
      path: '/admin/registered-users',
      name: 'admin-registered-users',
      component: AdminRegisteredUsers,
      meta: { roles: ['admin'] },
    },
    {
      path: '/admin/moderation',
      name: 'admin-moderation',
      component: AdminModerationCenter,
      meta: { roles: ['admin'] },
    },
    {
      path: '/admin/collaboration',
      name: 'admin-collaboration',
      component: AdminCollaboration,
      meta: { roles: ['admin'] },
    },
    { path: '/admin', name: 'admin-home', component: AdminHome, meta: { roles: ['admin'] } },
  ],
})

router.beforeEach((to) => {
  if (to.meta.public) {
    const s = getSession()
    if (s && to.name === 'login') {
      return portalPathForRole(s.role)
    }
    if (s && to.name === 'register') {
      if (s.role === 'teacher' || s.role === 'admin') return true
      return portalPathForRole(s.role)
    }
    return true
  }
  const s = getSession()
  if (!s) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  const allowed = requiredRoles(to)
  if (allowed.length && !allowed.includes(s.role)) {
    return portalPathForRole(s.role)
  }
  return true
})

export default router
