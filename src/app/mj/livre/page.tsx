import { redirect } from "next/navigation";

// The book and the combat now open in the side panel of the MJ page
export default function Page() {
  redirect("/mj");
}
