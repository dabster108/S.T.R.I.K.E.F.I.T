import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import Landing from "./views/Landing.jsx";
import { OverviewSkeleton } from "./components/ui/OverviewSkeleton.jsx";
import DemoRibbon from "./demo/DemoRibbon.jsx";
import { isDemo } from "./demo/mode.js";
import PageChrome from "./components/layout/PageChrome.jsx";

// The dashboard (charts, live stream, every inner page) is its own chunk, so the
// public landing page never downloads it.
const DashboardApp = lazy(() => import("./DashboardApp.jsx"));
// /broadcast and /watch: the page with the live stream it listens to (LiveProvider), both in its own chunk.
const BroadcastView = lazy(() => import("./views/BroadcastRoute.jsx"));
const FeedbackView = lazy(() => import("./views/FeedbackView.jsx"));
const MonstersView = lazy(() => import("./views/MonstersView.jsx"));
const DemoView = lazy(() => import("./views/DemoView.jsx"));
const ChallengeView = lazy(() => import("./views/ChallengeView.jsx"));
const NotFoundView = lazy(() => import("./views/NotFoundView.jsx"));
const MethodView = lazy(() => import("./views/MethodView.jsx"));
const StudyView = lazy(() => import("./views/StudyView.jsx"));
const StoryPublicView = lazy(() => import("./views/StoryPublicView.jsx"));
// STRIKEFIT Wrapped: a player's week as a five-slide story. Its own chunk, so it costs nothing until someone opens it.
const WrappedView = lazy(() => import("./views/WrappedView.jsx"));
// /practice: swing-to-damage practice without a headset (phone motion, mouse / touch, demo swing). Its own chunk; sends nothing.
const PracticeView = lazy(() => import("./views/PracticeView.jsx"));

function DashboardFallback() {
  return (
    <div className="studio-shell relative min-h-screen bg-[var(--bg)] lg:pl-[var(--sidebar-w)]">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <OverviewSkeleton />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <PageChrome>
      {isDemo() && <DemoRibbon />}
      <AppRoutes />
    </PageChrome>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route
        path="/dashboard/*"
        element={
          <Suspense fallback={<DashboardFallback />}>
            <DashboardApp />
          </Suspense>
        }
      />
      <Route
        path="/broadcast"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            {/* the stats overlay on the video listens to the same live stream the dashboard uses */}
            <BroadcastView />
          </Suspense>
        }
      />
      <Route
        path="/feedback"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <FeedbackView />
          </Suspense>
        }
      />
      {/* /watch: the same public broadcast page under a friendlier name (cheers included) */}
      <Route
        path="/watch"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <BroadcastView />
          </Suspense>
        }
      />
      {/* "Challenge a friend": public, reads one stored session by id */}
      <Route
        path="/challenge/:sessionId"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <ChallengeView />
          </Suspense>
        }
      />
      {/* the story and the three guardians, public (the same page as /dashboard/story) */}
      <Route
        path="/story"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <StoryPublicView />
          </Suspense>
        }
      />
      <Route
        path="/wrapped/:player"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <WrappedView />
          </Suspense>
        }
      />
      {/* the playtest study: consent, participant code, before and after forms. Public, no login. */}
      <Route
        path="/study"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <StudyView />
          </Suspense>
        }
      />
      <Route
        path="/about/method"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <MethodView />
          </Suspense>
        }
      />
      <Route
        path="/practice"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <PracticeView />
          </Suspense>
        }
      />
      {/* Short public aliases → canonical dashboard / content routes */}
      <Route path="/guide" element={<Navigate to="/dashboard/guide" replace />} />
      <Route path="/faq" element={<Navigate to="/dashboard/guide#help" replace />} />
      <Route path="/data" element={<Navigate to="/dashboard" replace />} />
      <Route path="/play" element={<Navigate to="/dashboard" replace />} />
      <Route path="/why" element={<Navigate to="/" replace />} />
      <Route
        path="/monsters"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <MonstersView />
          </Suspense>
        }
      />
      <Route
        path="/demo"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <DemoView />
          </Suspense>
        }
      />
      {/* Old hash deep-link → real demo page */}
      <Route path="/monsters/demo" element={<Navigate to="/demo" replace />} />
      <Route
        path="*"
        element={
          <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
            <NotFoundView />
          </Suspense>
        }
      />
    </Routes>
  );
}
