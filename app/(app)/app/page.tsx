import { redirect } from "next/navigation";

import { DEFAULT_WORKSPACE } from "@/config/site";

export default function AppIndexPage() {
  redirect(`/app/${DEFAULT_WORKSPACE}`);
}
