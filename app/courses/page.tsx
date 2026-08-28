import type { Metadata } from "next";

import { CoursesView } from "@/components/courses/courses-view";

export const metadata: Metadata = {
  title: "Khóa học",
};

export default function CoursesPage() {
  return <CoursesView />;
}
