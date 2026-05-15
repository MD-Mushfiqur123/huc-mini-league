import { notFound } from 'next/navigation';
import { getMatch, getMatchday, getRoster, getActiveSeason } from '@/lib/db';
import NavBar from '@/components/NavBar';
import Footer from '@/components/Footer';
import MatchOverview from '@/components/MatchOverview';

export const dynamic = 'force-dynamic';

export default async function MatchPage({ params }: { params: Promise<{ matchId: string }> }) {
  const { matchId } = await params;
  const match = getMatch(Number(matchId));
  if (!match) notFound();
  const matchday = getMatchday(match.matchday_id);
  if (!matchday) notFound();
  const roster = getRoster(match.id);
  const season = getActiveSeason();

  return (
    <>
      <NavBar season={season ? `MÙA ${season.number}` : ''} nextGame={null} />
      <main style={{ maxWidth: 1080, margin: '0 auto', padding: '28px 24px 56px' }}>
        <MatchOverview matchday={matchday} match={match} roster={roster} />
      </main>
      <Footer />
    </>
  );
}
