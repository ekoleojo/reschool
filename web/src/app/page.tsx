import { ExplorerClient } from "@/components/ExplorerClient";
import { getRegions, searchSchools } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const { schools } = searchSchools({});
  const regions = getRegions();

  return <ExplorerClient initialSchools={schools} regions={regions} />;
}
