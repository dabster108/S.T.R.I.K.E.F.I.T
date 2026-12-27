import PublicPage from "../components/landing/PublicPage.jsx";
import StoryView from "./StoryView.jsx";

// strikefit.vercel.app/story: the same story page as /dashboard/story, public, inside the site's nav and footer.
export default function StoryPublicView() {
  return (
    <PublicPage title="The story">
      <StoryView standalone />
    </PublicPage>
  );
}
