import { ExplorerClient } from "@/components/ExplorerClient";
import { getRegions, getTotalOpenSchools, searchSchools } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const totalOpenSchools = getTotalOpenSchools();
  // Cap initial SSR payload to 250 schools once scaled to 5,000+ England schools
  const { schools } = searchSchools({ limit: 250 });
  const regions = getRegions();

  return (
    <ExplorerClient
      initialSchools={schools}
      totalDbSchools={totalOpenSchools}
      regions={regions}
    />
  );
}
