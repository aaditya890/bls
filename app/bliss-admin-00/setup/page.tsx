import { redirect } from "next/navigation";
import { adminPath } from "../../admin/path";

export default function RetiredSetup() {
  redirect(adminPath);
}
