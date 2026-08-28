import { CourseDetailView } from "@/components/courses/course-detail-view";

/**
 * The course lives in the browser, so the id is all the server can know; the
 * record itself is resolved after the store hydrates.
 */
export default async function CourseDetailPage({
  params,
}: PageProps<"/courses/[courseId]">) {
  const { courseId } = await params;

  return <CourseDetailView courseId={courseId} />;
}
