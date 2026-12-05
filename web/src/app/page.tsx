import { ExplorerClient } from "@/components/ExplorerClient";
import { getHomeInitialData } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default function HomePage() {
  // Send compact top-30 schools on initial SSR (~85% smaller HTML);
  // ExplorerClient lazily fetches the 250-school pool on demand for sliders, map, or filters.
  const { schools, totalOpenSchools, regions } = getHomeInitialData(30);

  return (
    <ExplorerClient
      initialSchools={schools}
      totalDbSchools={totalOpenSchools}
      regions={regions}
    />
  );
}
