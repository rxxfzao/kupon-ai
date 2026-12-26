import { fetchAllMatches } from '@/lib/espn';
import IddaaApp from '@/components/IddaaApp';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const data = await fetchAllMatches();

  return (
    <IddaaApp
      initialMatches={data.matches}
      initialSource={data.source}
      initialFetchedAt={data.fetchedAt}
    />
  );
}
