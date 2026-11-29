import type { Nearby } from '../../../shared/types.ts';
import { CARD, CARD_TITLE, FOCUS, TEXT_BODY, TEXT_STRONG, TEXT_SUBTLE, TOUCH, UNDERLINED } from '../ui.ts';

interface Props {
  nearby: Nearby | null;
  onReport: () => void;
}

const REPORT_BUTTON = `${TOUCH} mt-1 -ml-2 px-2 text-sm font-semibold text-emerald-800 ${UNDERLINED} ${FOCUS}`;

function Summary({ nearby }: { nearby: Nearby | null }) {
  if (!nearby) return <p className={`text-sm ${TEXT_BODY}`}>Checking for reports nearby&hellip;</p>;

  return (
    <>
      <p className={`text-sm ${TEXT_STRONG}`}>{nearby.headline}</p>
      {nearby.breakdown.length > 0 && (
        <ul className={`mt-2 space-y-0.5 text-sm ${TEXT_BODY} list-disc pl-4`}>
          {nearby.breakdown.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </>
  );
}

export function NeighbourhoodCard({ nearby, onReport }: Props) {
  return (
    <section aria-labelledby="hood-title" className={CARD}>
      <h3 id="hood-title" className={CARD_TITLE}>
        Your neighbourhood
      </h3>
      <Summary nearby={nearby} />
      {nearby && <p className={`mt-2 text-xs ${TEXT_SUBTLE}`}>{nearby.note}</p>}
      <button type="button" onClick={onReport} className={REPORT_BUTTON}>
        See smoke or burning? Report it
      </button>
    </section>
  );
}
