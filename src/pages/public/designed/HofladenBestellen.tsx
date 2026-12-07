// Generated from the plan — the page „hofladen-bestellen“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { PAGE_BLOCKS } from '@/config/designs';
import { useHofladenBestellenPage } from '@/lib/journey/pages/HofladenBestellen';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { entry: DesignedEntry } as unknown as BlockDrawers;

export default function HofladenBestellen() {
  return <DesignedPage slug="hofladen-bestellen" blocks={PAGE_BLOCKS['hofladen-bestellen']} page={useHofladenBestellenPage()} draw={DRAW} />;
}
